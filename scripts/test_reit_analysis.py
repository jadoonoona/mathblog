import io
import math
import unittest
import zipfile
from reit_analysis import calc_metrics, market_metrics, parse_xbrl, analyze


class ReitMetricsTests(unittest.TestCase):
    def test_semiannual_annualization_and_approximate_ffo(self):
        values = dict(Assets=100, Liabilities=60, Equity=40, Revenue=10,
                      OperatingIncomeLoss=3, ProfitLoss=2, FinanceCosts=2,
                      DepreciationExpense=1, DividendsPaid=-1,
                      Borrowings=30, ShortTermBorrowings=10, LongTermBorrowings=20)
        row = calc_metrics('2025.06', values, 6)
        self.assertEqual(row['ROE(연환산,%)'], 10)
        self.assertEqual(row['ROA(연환산,%)'], 4)
        self.assertEqual(row['FFO(근사)'], 3)
        self.assertEqual(row['차입금(근사)'], 30)
        self.assertEqual(row['차입금 계정'], 'Borrowings')
        self.assertEqual(row['이자보상배율(배)'], 1.5)

    def test_missing_and_nonpositive_denominators(self):
        row = calc_metrics('2025.06', dict(Equity=-1, Assets=0, ProfitLoss=2), 6)
        self.assertIsNone(row['ROE(연환산,%)'])
        self.assertIsNone(row['ROA(연환산,%)'])
        self.assertIsNone(row['FFO(근사)'])
        self.assertIsNone(row['배당금지급'])

    def test_market_drawdown_and_rolling_window(self):
        result = market_metrics([('2025-01-01', 100), ('2025-01-02', 120), ('2025-01-03', 90)])
        self.assertAlmostEqual(result['kpi']['기간 수익률(주가)'], -10)
        self.assertAlmostEqual(result['kpi']['최대낙폭(MDD)'], -25)
        self.assertIsNone(result['points'][-1]['rollingVolatility'])
        long = market_metrics([(str(i), 100 + i) for i in range(62)])
        self.assertIsNone(long['points'][59]['rollingVolatility'])
        self.assertTrue(math.isfinite(long['points'][60]['rollingVolatility']))

    def test_input_validation_precedes_network(self):
        for code in ['123', '../secret', '395400&crtfc_key=bad']:
            with self.assertRaises(ValueError):
                analyze(code)

    def test_xbrl_keeps_period_and_statement_scope(self):
        xml = '''<xbrl xmlns="http://www.xbrl.org/2003/instance" xmlns:i="urn:test" xmlns:d="urn:dimensions">
        <unit id="won"><measure>i:KRW</measure></unit>
        <context id="current"><entity><segment><d:explicitMember dimension="i:ScopeAxis">i:ConsolidatedMember</d:explicitMember></segment></entity><period><startDate>2025-01-01</startDate><endDate>2025-06-30</endDate></period></context>
        <context id="instant"><entity><segment><d:explicitMember dimension="i:ScopeAxis">i:ConsolidatedMember</d:explicitMember></segment></entity><period><instant>2025-06-30</instant></period></context>
        <context id="separate"><period><startDate>2025-01-01</startDate><endDate>2025-06-30</endDate></period></context>
        <i:ProfitLoss contextRef="current" unitRef="won">2</i:ProfitLoss>
        <i:Revenue contextRef="current" unitRef="won">10</i:Revenue>
        <i:ProfitLoss contextRef="separate" unitRef="won">99</i:ProfitLoss>
        <i:Assets contextRef="instant" unitRef="won">100</i:Assets>
        </xbrl>'''
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w') as archive:
            archive.writestr('report.xbrl', xml)
        values, months, basis = parse_xbrl(buffer.getvalue(), '2025.06')
        self.assertEqual(values, dict(ProfitLoss=2, Revenue=10, Assets=100))
        self.assertEqual(months, 6)
        self.assertEqual(basis, 'CFS')


if __name__ == '__main__':
    unittest.main()
