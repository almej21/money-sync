"""Recover an expired MAX session without reading saved credentials."""
import os
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

MARKER = Path.home() / '.local/state/money-sync-max/login-attempt-pending'
TRANSACTIONS = 'https://www.max.co.il/transaction-details/personal'


def ensure_max_session(endpoint='http://127.0.0.1:9222', timeout=90):
    deadline = time.monotonic() + timeout
    with sync_playwright() as playwright:
        while time.monotonic() < deadline:
            try:
                browser = playwright.chromium.connect_over_cdp(endpoint, timeout=5000)
                pages = [page for context in browser.contexts for page in context.pages
                         if urlsplit(page.url).hostname in ('max.co.il', 'www.max.co.il')]
                for page in pages:
                    url = urlsplit(page.url)
                    if url.scheme != 'https':
                        continue
                    if url.path.startswith('/transaction-details/'):
                        controls = page.get_by_text('ייצא לאקסל', exact=False)
                        if any(controls.nth(i).is_visible() for i in range(controls.count())):
                            MARKER.unlink(missing_ok=True)
                            print('MAX transaction page is ready', flush=True)
                            return True
                    elif url.path.rstrip('/') == '/registeredtimeout':
                        page.goto('https://www.max.co.il/login', wait_until='domcontentloaded', timeout=30000)
                    elif url.path.rstrip('/') == '/homepage/personal' and MARKER.exists():
                        page.goto(TRANSACTIONS, wait_until='domcontentloaded', timeout=30000)
                    elif url.path.rstrip('/') == '/login' and not MARKER.exists():
                        user, password = page.locator('#user-name'), page.locator('#password')
                        button = page.get_by_role('button', name='כניסה', exact=True)
                        if user.count() != 1 or password.count() != 1 or button.count() != 1:
                            continue
                        if not (user.is_visible() and password.is_visible() and button.is_visible() and button.is_enabled()):
                            continue
                        # Inspect only whether the fields are filled, never their contents.
                        if not (user.evaluate('(e) => !!e.value') and password.evaluate('(e) => !!e.value')):
                            continue
                        MARKER.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                        fd = os.open(MARKER, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                        with os.fdopen(fd, 'w') as marker:
                            marker.write('Login attempted; wait for a successful session before retrying.\n')
                        try:
                            button.click(timeout=10000)
                            print('Submitted saved MAX login', flush=True)
                        except Exception:
                            print('MAX login click failed; manual attention may be needed', flush=True)
            except Exception:
                # Browser startup and page navigation can temporarily fail.
                pass
            time.sleep(5)
    print('MAX session is not ready; manual sign-in may be needed', flush=True)
    return False


if __name__ == '__main__':
    ensure_max_session()
