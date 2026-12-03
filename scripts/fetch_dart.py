"""Collect annual consolidated accounts. Never persist raw API responses or URLs."""
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'public/data/dart-financials.json'
COMPANIES = [('00126380', '삼성전자'), ('00164779', '현대자동차')]
YEARS = [2023, 2024, 2025]
ACCOUNTS = {'매출액': 'revenue', '영업이익': 'operatingProfit', '영업이익(손실)': 'operatingProfit'}


def amount(value):
    text = str(value or '').strip().replace(',', '')
    if text in ('', '-'):
        return None
    if text.startswith('(') and text.endswith(')'):
        text = '-' + text[1:-1]
    if not re.fullmatch(r'-?\d+', text):
        raise ValueError('Unexpected financial amount format')
    return int(text)


def normalize(payload, code, name, year):
    status = str(payload.get('status', 'unknown'))
    if status != '000':
        # Only the allowlisted status code is logged, never the response message.
        safe_status = status if re.fullmatch(r'\d{3}', status) else 'unknown'
        raise ValueError(f'DART status {safe_status} for {code}/{year}')
    result = dict(corpCode=code, company=name, year=year, revenue=None,
                  operatingProfit=None, receiptNo=None, currency='KRW', basis='CFS')
    seen = set()
    for row in payload.get('list', []):
        key = ACCOUNTS.get(row.get('account_nm'))
        if not key or row.get('fs_div') != 'CFS' or row.get('sj_div') != 'IS':
            continue
        if row.get('currency') != 'KRW':
            raise ValueError(f'Unsupported currency for {code}/{year}')
        if key in seen:
            raise ValueError(f'Ambiguous account for {code}/{year}')
        seen.add(key)
        receipt = row.get('rcept_no', '')
        if not re.fullmatch(r'\d{14}', receipt):
            raise ValueError(f'Invalid receipt for {code}/{year}')
        if result['receiptNo'] and receipt != result['receiptNo']:
            raise ValueError(f'Mixed filings for {code}/{year}')
        result[key] = amount(row.get('thstrm_amount'))
        result['receiptNo'] = receipt
    if not seen or not result['receiptNo']:
        raise ValueError(f'No supported consolidated income accounts for {code}/{year}')
    return result


def collect(key):
    records = []
    for code, name in COMPANIES:
        for year in YEARS:
            query = urllib.parse.urlencode(dict(crtfc_key=key, corp_code=code,
                                                bsns_year=year, reprt_code='11011'))
            try:
                with urllib.request.urlopen('https://opendart.fss.or.kr/api/fnlttSinglAcnt.json?' + query, timeout=40) as response:
                    payload = json.load(response)
            except Exception:
                raise ValueError(f'DART request failed for {code}/{year}; request details withheld') from None
            records.append(normalize(payload, code, name, year))
    return dict(schemaVersion=1, fetchedAt=datetime.now(timezone.utc).isoformat(),
                source='Financial Supervisory Service OpenDART', reportCode='11011', records=records)


def main():
    key = os.environ.get('DART_API_KEY', '').strip()
    if not re.fullmatch(r'[A-Za-z0-9]{40}', key):
        raise ValueError('DART_API_KEY must be a 40-character API key')
    data = collect(key)
    encoded = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    if key in encoded or 'crtfc_key' in encoded:
        raise ValueError('Secret detected in output; refusing to write')
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUTPUT.with_suffix('.tmp')
    temporary.write_text(encoded, encoding='utf-8')
    temporary.replace(OUTPUT)
    print(f'Collected {len(data["records"])} annual company records; public JSON saved.')


if __name__ == '__main__':
    try:
        main()
    except ValueError as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
