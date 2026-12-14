"""Submit saved MAX credentials once per boot when the login form is ready."""
import os
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

BOOT_ID = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
MARKER = Path.home() / '.local/state/money-sync-max/login-attempt-boot'
DEADLINE = 90


def main():
    if MARKER.exists() and MARKER.read_text().strip() == BOOT_ID:
        print('MAX login already attempted this boot')
        return
    deadline = time.monotonic() + DEADLINE
    with sync_playwright() as playwright:
        while time.monotonic() < deadline:
            try:
                browser = playwright.chromium.connect_over_cdp('http://127.0.0.1:9222', timeout=3000)
                pages = [page for context in browser.contexts for page in context.pages
                         if urlsplit(page.url).hostname in ('max.co.il', 'www.max.co.il')]
                for page in pages:
                    url = urlsplit(page.url)
                    if url.scheme != 'https':
                        continue
                    if url.path.startswith('/transaction-details/'):
                        controls = page.get_by_text('ייצא לאקסל', exact=False)
                        if any(controls.nth(i).is_visible() for i in range(controls.count())):
                            print('MAX transaction page is ready')
                            return
                        continue
                    if url.path.rstrip('/') != '/login':
                        continue
                    user, password = page.locator('#user-name'), page.locator('#password')
                    button = page.get_by_role('button', name='כניסה', exact=True)
                    if user.count() != 1 or password.count() != 1 or button.count() != 1:
                        continue
                    if not (user.is_visible() and password.is_visible() and button.is_visible() and button.is_enabled()):
                        continue
                    # Check only whether Chromium filled the fields; never read or log their contents.
                    if not (user.evaluate('(e) => !!e.value') and password.evaluate('(e) => !!e.value')):
                        continue
                    MARKER.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                    fd = os.open(MARKER, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                    with os.fdopen(fd, 'w') as marker:
                        marker.write(BOOT_ID)
                    try:
                        button.click(timeout=10000)
                        print('Submitted the saved MAX login once for this boot')
                    except Exception:
                        print('MAX login click failed; it will not be retried this boot')
                    return
            except Exception:
                # Chromium may not have started yet; the companion will report sync failures.
                pass
            time.sleep(5)
    print('MAX login form was not ready; no credentials submitted')


if __name__ == '__main__':
    main()
