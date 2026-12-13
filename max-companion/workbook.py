"""Read the transaction sheets in a MAX Excel export.

This module deliberately does not infer a unique transaction identifier: MAX's
export does not supply one, and otherwise identical purchases can both be real.
"""
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

from openpyxl import load_workbook

SHEETS = {"עסקאות במועד החיוב": "posted", "עסקאות שאושרו וטרם נקלטו": "pending"}
COLUMNS = {
    "תאריך עסקה": "date", "שם בית העסק": "description", "קטגוריה": "category",
    "4 ספרות אחרונות של כרטיס האשראי": "account_id", "סוג עסקה": "transaction_type",
    "סכום חיוב": "charged_amount", "מטבע חיוב": "charged_currency",
    "סכום עסקה מקורי": "original_amount", "מטבע עסקה מקורי": "original_currency",
    "תאריך חיוב": "charge_date", "הערות": "notes", "תיוגים": "tags",
}
REQUIRED = {"date", "description", "account_id", "original_amount"}


def _date(value):
    if value is None or value == "":
        return None
    if isinstance(value, (date, datetime)):
        return value.date().isoformat() if isinstance(value, datetime) else value.isoformat()
    for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(str(value).strip(), fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError("Invalid date in MAX workbook")


def _amount(value):
    if value is None or value == "":
        return None
    try:
        result = Decimal(str(value).strip().replace(",", ""))
        if not result.is_finite():
            raise InvalidOperation
        return str(result)
    except InvalidOperation as exc:
        raise ValueError("Invalid amount in MAX workbook") from exc


def read_workbook(path):
    """Return validated transaction rows and the export period for each sheet."""
    workbook = load_workbook(Path(path), read_only=True, data_only=True)
    try:
        result = []
        periods = {}
        for title, status in SHEETS.items():
            if title not in workbook.sheetnames:
                raise ValueError("MAX workbook is missing a transaction sheet")
            sheet = workbook[title]
            periods[status] = str(sheet.cell(3, 1).value or "").strip()
            headings = {str(cell.value or "").strip(): cell.column - 1 for cell in sheet[4]}
            columns = {field: headings[label] for label, field in COLUMNS.items() if label in headings}
            if not REQUIRED.issubset(columns):
                raise ValueError("MAX workbook is missing required columns")
            for row in sheet.iter_rows(min_row=5, values_only=True):
                def get(key):
                    idx = columns.get(key)
                    return row[idx] if idx is not None and idx < len(row) else None
                if all(value is None or value == "" for value in row):
                    continue
                if str(get("date") or "").strip() == "סך הכל":
                    break
                if not get("date") or not get("description"):
                    raise ValueError("Unexpected row in MAX transaction sheet")
                item = {key: get(key) for key in columns}
                account = get("account_id")
                if isinstance(account, (int, float)) and int(account) == account:
                    account = str(int(account)).zfill(4)
                item.update(status=status, date=_date(get("date")), charge_date=_date(get("charge_date")),
                            charged_amount=_amount(get("charged_amount")), original_amount=_amount(get("original_amount")),
                            account_id=str(account or "").strip(), description=str(get("description")).strip())
                if not item["account_id"] or item["original_amount"] is None:
                    raise ValueError("Transaction is missing its card or original amount")
                result.append(item)
        return {"periods": periods, "transactions": result}
    finally:
        workbook.close()
