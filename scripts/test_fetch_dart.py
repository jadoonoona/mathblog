import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('fetch_dart', Path(__file__).with_name('fetch_dart.py'))
dart = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dart)


class FinancialNormalizationTests(unittest.TestCase):
    def row(self, name, value, **extra):
        return dict(account_nm=name, thstrm_amount=value, fs_div='CFS', sj_div='IS',
                    currency='KRW', rcept_no='20260301000001', **extra)

    def test_consolidated_only_and_negative_profit(self):
        revenue = self.row('매출액', '1,200,000')
        standalone = dict(revenue, fs_div='OFS', thstrm_amount='99')
        result = dart.normalize(dict(status='000', list=[standalone, revenue, self.row('영업이익', '-20,000')]), '00126380', '삼성전자', 2025)
        self.assertEqual(result['revenue'], 1200000)
        self.assertEqual(result['operatingProfit'], -20000)
        self.assertNotIn('crtfc_key', result)

    def test_missing_not_zero(self):
        result = dart.normalize(dict(status='000', list=[self.row('매출액', '-')]), '00126380', '삼성전자', 2025)
        self.assertIsNone(result['revenue'])
        self.assertIsNone(result['operatingProfit'])
        self.assertEqual(dart.amount('0'), 0)
        self.assertEqual(dart.amount('(1,000)'), -1000)

    def test_errors_do_not_echo_response_message(self):
        with self.assertRaisesRegex(ValueError, '^DART status 010') as error:
            dart.normalize(dict(status='010', message='SECRET_VALUE'), '00126380', '삼성전자', 2025)
        self.assertNotIn('SECRET_VALUE', str(error.exception))

    def test_duplicate_accounts_rejected(self):
        row = self.row('매출액', '100')
        with self.assertRaisesRegex(ValueError, 'Ambiguous'):
            dart.normalize(dict(status='000', list=[row, row]), '00126380', '삼성전자', 2025)


if __name__ == '__main__':
    unittest.main()
