import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from server.reit_api import app as api


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.db_patch = patch.object(api, 'DB', Path(self.directory.name) / 'test.sqlite3')
        self.db_patch.start()
        self.env_patch = patch.dict(os.environ, {'DART_API_KEY': 's' * 40})
        self.env_patch.start()
        api.initialize()
        # Deliberately skip lifespan worker: upstream execution is controlled per test.
        self.client = TestClient(api.app)

    def tearDown(self):
        self.env_patch.stop()
        self.db_patch.stop()
        self.directory.cleanup()

    def submit(self):
        return self.client.post('/analysis', json={'stockCode': '395400'})

    def test_validation_and_missing_key(self):
        for body in ({'stockCode': '123'}, {'stockCode': '１２３４５６'},
                     {'stockCode': '395400', 'corpCode': '123'},
                     {'stockCode': '395400', 'key': 'injected'}):
            self.assertEqual(self.client.post('/analysis', json=body).status_code, 422)
        with patch.dict(os.environ, {'DART_API_KEY': ''}):
            self.assertEqual(self.submit().status_code, 503)

    def test_deduplication_cache_and_expiry(self):
        job = self.submit().json()
        self.assertEqual(self.submit().json()['id'], job['id'])
        payload = {'stockCode': '395400'}
        with api.connect() as db:
            db.execute("UPDATE jobs SET state='completed', result=? WHERE id=?", (json.dumps(payload), job['id']))
        self.assertEqual(self.submit().json()['id'], job['id'])
        self.assertEqual(self.client.get('/analysis/' + job['id']).json()['data'], payload)
        with api.connect() as db:
            db.execute('UPDATE jobs SET updated=?', (time.time() - api.CACHE_SECONDS - 1,))
        self.assertNotEqual(self.submit().json()['id'], job['id'])

    def test_rate_and_global_queue_limits(self):
        for _ in range(10):
            self.assertEqual(self.submit().status_code, 202)
        self.assertEqual(self.submit().status_code, 429)
        with api.connect() as db:
            db.execute('DELETE FROM requests')
            for i in range(20):
                db.execute("INSERT INTO jobs VALUES (?, ?, '', 'queued', ?, ?, NULL)",
                           (str(i), str(i), time.time(), time.time()))
        self.assertEqual(self.client.post('/analysis', json={'stockCode': '005930'}).status_code, 503)

    def test_timeout_and_secret_never_returned(self):
        job = self.submit().json()
        with api.connect() as db:
            row = db.execute('SELECT * FROM jobs WHERE id=?', (job['id'],)).fetchone()
        for outcome in (subprocess.TimeoutExpired('command', 300),
                        subprocess.CompletedProcess([], 0, json.dumps({'secret': 's' * 40}))):
            with patch.object(api.subprocess, 'run', **({'side_effect': outcome} if isinstance(outcome, Exception) else {'return_value': outcome})):
                api.execute(row)
            result = self.client.get('/analysis/' + job['id'])
            self.assertEqual(result.json()['state'], 'failed')
            self.assertNotIn('s' * 40, result.text)
            self.assertNotIn('data', result.json())

    def test_restart_marks_running_jobs_failed(self):
        job = self.submit().json()
        with api.connect() as db:
            db.execute("UPDATE jobs SET state='running'")
        api.initialize()
        self.assertEqual(self.client.get('/analysis/' + job['id']).json()['state'], 'failed')
        self.assertEqual(self.client.get('/analysis/invalid').status_code, 404)

    def test_background_worker_completes_submitted_job(self):
        payload = {'schemaVersion': 2, 'stockCode': '395400', 'warnings': []}
        with patch.object(api.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, json.dumps(payload))):
            with TestClient(api.app) as client:
                job = client.post('/analysis', json={'stockCode': '395400'}).json()
                deadline = time.monotonic() + 3
                while time.monotonic() < deadline:
                    result = client.get('/analysis/' + job['id']).json()
                    if result['state'] == 'completed':
                        break
                    time.sleep(0.05)
                self.assertEqual(result['state'], 'completed')
                self.assertEqual(result['data'], payload)

    def test_cors_only_allows_configured_origins(self):
        response = self.client.options('/analysis', headers={
            'Origin': 'http://localhost:4321', 'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type'})
        self.assertEqual(response.headers['access-control-allow-origin'], 'http://localhost:4321')
        response = self.client.get('/health', headers={'Origin': 'https://untrusted.example'})
        self.assertNotIn('access-control-allow-origin', response.headers)


if __name__ == '__main__':
    unittest.main()
