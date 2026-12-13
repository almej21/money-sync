"""Download an export from an already authenticated MAX tab over CDP."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


HEBREW_MONTHS = ("ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר")


def select_current_period(page):
    """Keep the current/next billing month; move an outdated selection forward."""
    now = datetime.now(ZoneInfo("Asia/Jerusalem"))
    next_month = (now.replace(day=28) + timedelta(days=4)).replace(day=1)
    current_text = f"{HEBREW_MONTHS[now.month - 1]} {now.year}"
    next_text = f"{HEBREW_MONTHS[next_month.month - 1]} {next_month.year}"
    control = page.locator(".combo.dates .combo-text.dates")
    if control.count() != 1:
        raise MaxBrowserError("Could not find the MAX billing-period selector")
    selected = " ".join(control.inner_text().split())
    if selected in (current_text, next_text):
        return
    control.click(timeout=10000)
    option = page.locator(".combo.dates .month-wrapper .month").get_by_text(current_text, exact=True)
    if option.count() != 1:
        raise MaxBrowserError("Could not select the current MAX billing month")
    option.click(timeout=10000)
    page.wait_for_function("([selector, expected]) => document.querySelector(selector)?.innerText.trim() === expected", arg=[".combo.dates .combo-text.dates", current_text], timeout=10000)
    page.wait_for_load_state("networkidle", timeout=30000)


class MaxBrowserError(RuntimeError):
    pass


def download_export(endpoint, destination):
    """Click MAX's Excel export control; leave the user's browser and tab open."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.connect_over_cdp(endpoint, timeout=10000)
        try:
            pages = [page for context in browser.contexts for page in context.pages
                     if (urlparse(page.url).hostname or '').lower() in {'max.co.il', 'www.max.co.il'}
                     and urlparse(page.url).path.startswith('/transaction-details/')]
            if not pages:
                raise MaxBrowserError('No open MAX tab. Sign in and open the transaction details page.')
            matching = []
            for page in pages:
                control = page.get_by_text('ייצא לאקסל', exact=False)
                for index in range(control.count()):
                    candidate = control.nth(index)
                    if candidate.is_visible():
                        matching.append((page, candidate))
            if len(matching) != 1:
                raise MaxBrowserError('Expected one visible ייצא לאקסל control on an open MAX tab.')
            page, control = matching[0]
            select_current_period(page)
            with page.expect_download(timeout=60000) as event:
                control.click(timeout=10000)
            download = event.value
            if not download.suggested_filename.lower().endswith('.xlsx'):
                raise MaxBrowserError('MAX returned a download that is not an XLSX file.')
            download.save_as(str(destination))
        finally:
            # Disconnect Playwright only; do not close the browser or its tabs.
            pass
