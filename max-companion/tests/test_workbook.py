import sys
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from workbook import COLUMNS, SHEETS, read_workbook


class WorkbookTest(unittest.TestCase):
    def make_file(self, directory):
        book = Workbook()
        book.remove(book.active)
        labels = list(COLUMNS)
        for title in SHEETS:
            sheet = book.create_sheet(title)
            sheet.cell(3, 1, '01/2027')
            sheet.append(labels)
            row = ['01-12-2026', 'Example', 'Food', '1234', 'רגילה', 10,
                   '₪', 10, '₪', '03-01-2027', None, None]
            if title == list(SHEETS)[1]:
                row[5] = None
                row[9] = None
            sheet.append(row)
            sheet.append(['סך הכל'])
            sheet.append(['10₪'])
        path = Path(directory) / 'export.xlsx'
        book.save(path)
        return path

    def test_reads_posted_and_pending_and_skips_totals(self):
        with tempfile.TemporaryDirectory() as directory:
            data = read_workbook(self.make_file(directory))
        self.assertEqual(len(data['transactions']), 2)
        posted, pending = data['transactions']
        self.assertEqual((posted['date'], posted['charge_date'], posted['charged_amount']),
                         ('2026-12-01', '2027-01-03', '10'))
        self.assertEqual((pending['status'], pending['charge_date'], pending['charged_amount']),
                         ('pending', None, None))
        self.assertEqual(data['periods']['posted'], '01/2027')

    def test_identical_transactions_are_not_collapsed(self):
        from openpyxl import load_workbook
        with tempfile.TemporaryDirectory() as directory:
            path = self.make_file(directory)
            book = load_workbook(path)
            sheet = book[list(SHEETS)[0]]
            sheet.insert_rows(6)
            for column in range(1, len(COLUMNS) + 1):
                sheet.cell(6, column, sheet.cell(5, column).value)
            book.save(path)
            data = read_workbook(path)
        self.assertEqual(sum(row['status'] == 'posted' for row in data['transactions']), 2)

    def test_rejects_missing_sheet(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'bad.xlsx'
            Workbook().save(path)
            with self.assertRaisesRegex(ValueError, 'missing a transaction sheet'):
                read_workbook(path)


if __name__ == '__main__':
    unittest.main()
