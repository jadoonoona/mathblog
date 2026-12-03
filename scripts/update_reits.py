"""Publish precomputed REIT snapshots; preserve the previous snapshot on failure."""
import json
import os
from pathlib import Path
import re
from datetime import datetime, timezone

from reit_analysis import analyze

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'src/data/reit-stocks.json'
OUTPUT = ROOT / 'public/data/reits'


def write_json(path, value):
    encoded = json.dumps(value, ensure_ascii=False, allow_nan=False, indent=2) + '\n'
    secret = os.environ.get('DART_API_KEY', '').strip()
    if secret and secret in encoded:
        raise ValueError('Refusing to publish secret')
    temporary = path.with_suffix('.tmp')
    temporary.write_text(encoded, encoding='utf-8')
    temporary.replace(path)


def update(stocks, output=OUTPUT, collector=analyze):
    output.mkdir(parents=True, exist_ok=True)
    entries = []
    failures = 0
    for stock in stocks:
        code = stock['stockCode']
        if not re.fullmatch(r'[0-9]{6}', code):
            raise ValueError('Invalid configured stock code')
        path = output / f'{code}.json'
        failed = False
        try:
            data = collector(code)
            if (data.get('schemaVersion') != 2 or data.get('stockCode') != code
                    or not data.get('records') or not data.get('fetchedAt')):
                raise ValueError('Invalid analysis result')
            write_json(path, data)
        except Exception:
            # Never log raw upstream errors: they may contain authenticated URLs.
            failures += 1
            failed = True
            print(f'::warning::REIT {code}: update failed; retaining previous snapshot if available.')
        try:
            previous = json.loads(path.read_text(encoding='utf-8'))
            available = (previous.get('schemaVersion') == 2 and previous.get('stockCode') == code
                         and bool(previous.get('records')) and bool(previous.get('fetchedAt')))
        except (OSError, ValueError, AttributeError):
            previous, available = {}, False
        entries.append({**stock, 'available': available,
                        'fetchedAt': previous.get('fetchedAt') if available else None,
                        'updateFailed': failed})
    write_json(output / 'index.json', {
        'schemaVersion': 1, 'updatedAt': datetime.now(timezone.utc).isoformat(), 'stocks': entries,
    })
    return failures


if __name__ == '__main__':
    stocks = json.loads(CONFIG.read_text(encoding='utf-8'))
    failures = update(stocks)
    print(f'REIT snapshots: {len(stocks) - failures} updated, {failures} failed.')
