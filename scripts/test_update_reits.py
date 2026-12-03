import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from update_reits import update

STOCKS = [{'stockCode': '395400', 'company': 'SK리츠'}]


def snapshot(code='395400'):
    return {'schemaVersion': 2, 'stockCode': code, 'fetchedAt': '2026-12-03T00:00:00Z',
            'records': [{'기간': '2025.12'}]}


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        self.print_patch = patch('builtins.print')
        self.print_patch.start()
        self.temp = tempfile.TemporaryDirectory()
        self.output = Path(self.temp.name)

    def tearDown(self):
        self.print_patch.stop()
        self.temp.cleanup()

    def index(self):
        return json.loads((self.output / 'index.json').read_text())['stocks']

    def test_publish_success_and_availability(self):
        self.assertEqual(update(STOCKS, self.output, lambda code: snapshot(code)), 0)
        self.assertEqual(json.loads((self.output / '395400.json').read_text()), snapshot())
        self.assertTrue(self.index()[0]['available'])
        self.assertFalse(self.index()[0]['updateFailed'])
        self.assertEqual(self.index()[0]['fetchedAt'], snapshot()['fetchedAt'])

    def test_failure_keeps_old_data_and_marks_previous_snapshot(self):
        update(STOCKS, self.output, lambda code: snapshot(code))
        previous = (self.output / '395400.json').read_bytes()
        def fail(code):
            raise ValueError('Upstream error with secret URL')
        self.assertEqual(update(STOCKS, self.output, fail), 1)
        self.assertEqual((self.output / '395400.json').read_bytes(), previous)
        self.assertTrue(self.index()[0]['available'])
        self.assertTrue(self.index()[0]['updateFailed'])

    def test_first_failure_and_invalid_result_are_unavailable(self):
        self.assertEqual(update(STOCKS, self.output, lambda code: {}), 1)
        self.assertFalse(self.index()[0]['available'])
        self.assertIsNone(self.index()[0]['fetchedAt'])
        self.assertFalse((self.output / '395400.json').exists())

    def test_one_failed_stock_does_not_prevent_other_updates(self):
        stocks = STOCKS + [{'stockCode': '000001', 'company': 'Test fixture'}]
        def collect(code):
            if code == '395400':
                raise ValueError('Unavailable')
            return snapshot(code)
        self.assertEqual(update(stocks, self.output, collect), 1)
        self.assertFalse(self.index()[0]['available'])
        self.assertTrue(self.index()[1]['available'])

    def test_mismatched_stock_and_secret_never_published(self):
        self.assertEqual(update(STOCKS, self.output, lambda code: snapshot('000001')), 1)
        with patch.dict(os.environ, {'DART_API_KEY': 'test-secret-credential'}):
            data = {**snapshot(), 'warnings': ['test-secret-credential']}
            self.assertEqual(update(STOCKS, self.output, lambda code: data), 1)
        self.assertFalse((self.output / '395400.json').exists())
        self.assertNotIn('test-secret-credential', (self.output / 'index.json').read_text())

    def test_configured_code_cannot_escape_output_directory(self):
        with self.assertRaises(ValueError):
            update([{'stockCode': '../bad', 'company': 'Invalid'}], self.output)


if __name__ == '__main__':
    unittest.main()
