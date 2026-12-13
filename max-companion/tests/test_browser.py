import datetime
import shutil
import sys
import unittest
from pathlib import Path
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from browser import HEBREW_MONTHS, select_current_period


class MonthSelectionTest(unittest.TestCase):
    def test_stale_period_is_changed_to_current(self):
        executable = shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
        if not executable:
            self.skipTest('Chromium is not installed')
        now = datetime.datetime.now(ZoneInfo('Asia/Jerusalem'))
        current = f'{HEBREW_MONTHS[now.month-1]} {now.year}'
        html = '''<div class="combo dates"><div class="combo-text dates" onclick="document.querySelector('.month-wrapper').style.display='block'">ינואר 2020</div>
        <ul class="month-wrapper" style="display:none"><li class="month" onclick="document.querySelector('.combo-text.dates').innerText=this.innerText">''' + current + '''</li></ul></div>'''
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=executable, headless=True, args=['--no-sandbox'])
            try:
                page = browser.new_page(); page.set_content(html)
                select_current_period(page)
                self.assertEqual(page.locator('.combo-text.dates').inner_text(), current)
            finally:
                browser.close()

if __name__ == '__main__': unittest.main()
