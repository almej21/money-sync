"""Scheduled MAX-to-Money-Sync companion. Run with --once for one attempt."""
import argparse
import datetime as dt
import fcntl
import http.cookiejar
import json
import logging
import os
import random
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote, urlparse
from urllib.request import HTTPCookieProcessor, Request, build_opener
from zoneinfo import ZoneInfo

from browser import download_export
from startup_login import ensure_max_session
from workbook import read_workbook

BLOCK_SECONDS = 4 * 60 * 60
RETRY_SECONDS = 5 * 60
LOG = logging.getLogger('max_companion')


def config():
    required = ['MAX_CDP_ENDPOINT', 'MONEY_SYNC_URL', 'MONEY_SYNC_EMAIL', 'MONEY_SYNC_PASSWORD', 'MAX_CONNECTION_ID']
    missing = [key for key in required if not os.environ.get(key)]
    if missing:
        raise ValueError('Missing environment variables: ' + ', '.join(missing))
    values = {key: os.environ[key] for key in required}
    parsed = urlparse(values['MONEY_SYNC_URL'])
    if parsed.scheme != 'https' and not (parsed.scheme == 'http' and parsed.hostname in ('127.0.0.1', 'localhost', '::1')):
        raise ValueError('MONEY_SYNC_URL must use HTTPS unless connecting to localhost')
    cdp = urlparse(values['MAX_CDP_ENDPOINT'])
    if cdp.scheme not in ('http', 'ws') or cdp.hostname not in ('127.0.0.1', 'localhost', '::1'):
        raise ValueError('MAX_CDP_ENDPOINT must be a loopback debugging endpoint')
    if not all(c in '0123456789abcdefABCDEF' for c in values['MAX_CONNECTION_ID']) or len(values['MAX_CONNECTION_ID']) != 24:
        raise ValueError('MAX_CONNECTION_ID must be a MongoDB connection ID')
    values['MONEY_SYNC_URL'] = values['MONEY_SYNC_URL'].rstrip('/')
    values['STATE_DIR'] = os.environ.get('MAX_STATE_DIR', str(Path.home() / '.local' / 'state' / 'money-sync-max'))
    return values


def json_request(opener, url, data, token=None):
    headers = {'Content-Type': 'application/json', 'X-Requested-With': 'money-sync'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    request = Request(url, data=json.dumps(data, ensure_ascii=False).encode(), headers=headers, method='POST')
    try:
        with opener.open(request, timeout=60) as response:
            return json.load(response)
    except HTTPError as exc:
        # Do not print response bodies, credentials, cookies or workbook data.
        raise RuntimeError(f'Money Sync request failed with HTTP {exc.code}') from exc


def run_once(settings):
    if not ensure_max_session(settings['MAX_CDP_ENDPOINT']):
        raise RuntimeError('MAX session is not ready; sign in or complete any challenge')
    with tempfile.TemporaryDirectory(prefix='max-export-') as directory:
        path = Path(directory) / 'transactions.xlsx'
        download_export(settings['MAX_CDP_ENDPOINT'], path)
        data = read_workbook(path)
        periods = data['periods']
        if not periods['posted'] or periods['posted'] != periods['pending']:
            raise ValueError('The workbook transaction sheets have inconsistent billing periods')
        # MAX's selected billing cycle may be this or next month, depending on the card billing day.
        now = dt.datetime.now(ZoneInfo('Asia/Jerusalem'))
        current = f'{now.month:02d}/{now.year}'
        next_month = (now.replace(day=28) + dt.timedelta(days=4)).replace(day=1)
        if periods['posted'] not in (current, f'{next_month.month:02d}/{next_month.year}'):
            raise ValueError('MAX is not showing the current billing period; select it in the MAX tab')
        opener = build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))
        base = settings['MONEY_SYNC_URL']
        login = json_request(opener, base + '/api/auth/login', {'email':settings['MONEY_SYNC_EMAIL'], 'password':settings['MONEY_SYNC_PASSWORD']})
        try:
            result = json_request(opener, base + '/api/bank/credentials/' + quote(settings['MAX_CONNECTION_ID']) + '/max-workbook', {'transactions':data['transactions']}, login['token'])
        finally:
            try:
                json_request(opener, base + '/api/auth/logout', {})
            except Exception:
                LOG.warning('Could not revoke the temporary Money Sync session')
        LOG.info('Import result: total=%s added=%s updated=%s unchanged=%s ambiguous=%s', *(result.get(k, 0) for k in ('total','imported','updated','unchanged','ambiguous')))
        if result.get('ambiguous', 0):
            LOG.error('Some transactions could not be matched safely; inspect the export manually')
        return result


def save_state(path, state):
    temp = path.with_suffix('.tmp')
    with temp.open('w') as handle:
        os.chmod(temp, 0o600)
        json.dump(state, handle)
    os.replace(temp, path)


def run_schedule(settings):
    directory = Path(settings['STATE_DIR'])
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (directory / 'lock').open('w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise RuntimeError('MAX companion is already running') from exc
        path = directory / 'schedule.json'
        try:
            state = json.loads(path.read_text())
        except FileNotFoundError:
            state = {}
        while True:
            now = time.time()
            window = int(now // BLOCK_SECONDS)
            if state.get('window') != window:
                end = (window + 1) * BLOCK_SECONDS
                state = {'window': window, 'next': random.uniform(now, end), 'done': False}
                save_state(path, state)
            if state.get('done'):
                time.sleep(min(60, max(1, (window + 1) * BLOCK_SECONDS - now)))
                continue
            delay = state['next'] - now
            if delay > 0:
                time.sleep(min(60, delay))
                continue
            try:
                run_once(settings)
            except Exception as exc:
                LOG.error('Sync failed: %s; retrying in five minutes', exc)
                state['next'] = time.time() + RETRY_SECONDS
            else:
                state['done'] = True
            save_state(path, state)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true', help='Run a single sync immediately')
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
    try:
        settings = config()
        if args.once:
            run_once(settings)
        else:
            run_schedule(settings)
    except (Exception, KeyboardInterrupt) as exc:
        LOG.error('Stopped: %s', exc)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
