"""Single-process API with a persistent queue, cache, and bounded analysis subprocesses."""
import asyncio
from contextlib import asynccontextmanager, closing
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[2]
DB = Path(os.environ.get('REIT_DB_PATH', '/tmp/reit-api.sqlite3'))
CACHE_SECONDS = 6 * 3600
TIMEOUT = 300


def connect():
    connection = sqlite3.connect(DB, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def initialize():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db, db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY, stock TEXT, corp TEXT, state TEXT,
            created REAL, updated REAL, result TEXT);
        CREATE INDEX IF NOT EXISTS job_lookup ON jobs(stock, corp, state, updated);
        CREATE TABLE IF NOT EXISTS requests (client TEXT, created REAL);
        CREATE INDEX IF NOT EXISTS request_lookup ON requests(client, created);
        ''')
        db.execute("UPDATE jobs SET state='failed', updated=? WHERE state='running'", (time.time(),))


def execute(job):
    # No credentials in arguments or logs. Timeout kills the entire analysis process.
    program = '''import json,sys
from scripts.reit_analysis import analyze
result = analyze(sys.argv[1], sys.argv[2])
print(json.dumps(result, ensure_ascii=False, allow_nan=False))
'''
    state, result = 'failed', None
    try:
        process = subprocess.run(
            [sys.executable, '-c', program, job['stock'], job['corp']],
            cwd=ROOT, capture_output=True, text=True, timeout=TIMEOUT, check=True,
        )
        data = json.loads(process.stdout)
        result = json.dumps(data, ensure_ascii=False, allow_nan=False)
        secret = os.environ.get('DART_API_KEY', '')
        if secret and secret in result:
            raise ValueError('Secret in result')
        state = 'completed'
    except Exception:
        # Upstream exceptions can contain authenticated URLs; never return/log them.
        result = None
    with closing(connect()) as db, db:
        db.execute('UPDATE jobs SET state=?, result=?, updated=? WHERE id=?',
                   (state, result, time.time(), job['id']))


async def worker():
    while True:
        with closing(connect()) as db, db:
            job = db.execute("SELECT * FROM jobs WHERE state='queued' ORDER BY created LIMIT 1").fetchone()
            if job:
                db.execute("UPDATE jobs SET state='running', updated=? WHERE id=?", (time.time(), job['id']))
        if job:
            await asyncio.to_thread(execute, job)
        else:
            await asyncio.sleep(0.5)


@asynccontextmanager
async def lifespan(app):
    initialize()
    task = asyncio.create_task(worker())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.environ.get(
        'REIT_ALLOWED_ORIGINS', 'http://localhost:4321,http://127.0.0.1:4321').split(',') if origin.strip()],
    allow_methods=['GET', 'POST'], allow_headers=['Content-Type'],
)


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    stockCode: str = Field(pattern=r'^[0-9]{6}$')
    corpCode: str = Field(default='', pattern=r'^([0-9]{8})?$')


@app.get('/health')
def health():
    return {'status': 'ok', 'configured': bool(os.environ.get('DART_API_KEY'))}


@app.post('/analysis', status_code=202)
def submit(body: AnalysisRequest, request: Request):
    if not os.environ.get('DART_API_KEY'):
        raise HTTPException(503, '분석 서버의 DART 인증키가 아직 설정되지 않았습니다.')
    now = time.time()
    client = request.client.host if request.client else 'unknown'
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('DELETE FROM requests WHERE created < ?', (now - 60,))
        db.execute("DELETE FROM jobs WHERE state IN ('completed','failed') AND updated < ?", (now - 86400,))
        count = db.execute('SELECT count(*) FROM requests WHERE client=?', (client,)).fetchone()[0]
        if count >= 10:
            raise HTTPException(429, '요청이 많습니다. 1분 뒤 다시 시도하세요.', headers={'Retry-After': '60'})
        db.execute('INSERT INTO requests VALUES (?, ?)', (client, now))
        existing = db.execute('''SELECT id, state FROM jobs WHERE stock=? AND corp=? AND
            (state IN ('queued','running') OR (state='completed' AND updated>?))
            ORDER BY updated DESC LIMIT 1''', (body.stockCode, body.corpCode, now - CACHE_SECONDS)).fetchone()
        if existing:
            return dict(existing)
        pending = db.execute("SELECT count(*) FROM jobs WHERE state IN ('queued','running')").fetchone()[0]
        if pending >= 20:
            raise HTTPException(503, '분석 대기 요청이 많습니다. 잠시 후 다시 시도하세요.', headers={'Retry-After': '60'})
        job_id = uuid4().hex
        db.execute('INSERT INTO jobs VALUES (?, ?, ?, ?, ?, ?, NULL)',
                   (job_id, body.stockCode, body.corpCode, 'queued', now, now))
    return {'id': job_id, 'state': 'queued'}


@app.get('/analysis/{job_id}')
def status(job_id: str):
    if len(job_id) != 32 or any(c not in '0123456789abcdef' for c in job_id):
        raise HTTPException(404, '분석 요청을 찾지 못했습니다.')
    with closing(connect()) as db:
        job = db.execute('SELECT * FROM jobs WHERE id=?', (job_id,)).fetchone()
    if not job:
        raise HTTPException(404, '분석 요청이 만료되었습니다. 다시 실행하세요.')
    response = {'id': job_id, 'state': job['state']}
    if job['state'] == 'completed':
        response['data'] = json.loads(job['result'])
    elif job['state'] == 'failed':
        response['message'] = '분석하지 못했습니다. 종목코드·공시 제공 여부를 확인하고 잠시 후 다시 시도하세요.'
    return response
