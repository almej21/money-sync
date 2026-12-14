import datetime
import json
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from zoneinfo import ZoneInfo
from openpyxl import Workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main
from workbook import COLUMNS, SHEETS


class Handler(BaseHTTPRequestHandler):
    calls = []
    def log_message(self, *args): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        Handler.calls.append((self.path, body, self.headers.get('Authorization')))
        if self.path == '/api/auth/login':
            data = {'token':'test-token'}
        elif self.path.endswith('/max-workbook'):
            data = {'imported':1,'updated':0,'ambiguous':0}
        else:
            data = {}
        encoded = json.dumps(data).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)


class ClientTest(unittest.TestCase):
    def test_download_parse_login_upload_and_logout(self):
        Handler.calls = []
        server = ThreadingHTTPServer(('127.0.0.1',0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        def download(endpoint,path):
            book = Workbook(); book.remove(book.active)
            current = datetime.datetime.now(ZoneInfo('Asia/Jerusalem')).strftime('%m/%Y')
            for name in SHEETS:
                sheet = book.create_sheet(name); sheet.cell(3,1,current); sheet.append(list(COLUMNS))
                if name == list(SHEETS)[0]:
                    sheet.append(['01-12-2026','Example','Food','1234','רגילה',10,'₪',10,'₪','03-01-2027',None,None])
            book.save(path)
        settings = {'MAX_CDP_ENDPOINT':'http://127.0.0.1:9222','MONEY_SYNC_URL':f'http://127.0.0.1:{server.server_port}',
                    'MONEY_SYNC_EMAIL':'test@example.com','MONEY_SYNC_PASSWORD':'test-password','MAX_CONNECTION_ID':'0'*24}
        with patch.object(main,'download_export',download), patch.object(main,'ensure_max_session',return_value=True):
            result = main.run_once(settings)
        self.assertEqual(result['imported'],1)
        self.assertEqual([x[0] for x in Handler.calls], ['/api/auth/login','/api/bank/credentials/'+'0'*24+'/max-workbook','/api/auth/logout'])
        self.assertEqual(Handler.calls[1][2], 'Bearer test-token')
        self.assertEqual(len(Handler.calls[1][1]['transactions']),1)

    def test_remote_plain_http_is_rejected(self):
        env = {'MAX_CDP_ENDPOINT':'http://127.0.0.1:9222','MONEY_SYNC_URL':'http://example.com',
               'MONEY_SYNC_EMAIL':'a','MONEY_SYNC_PASSWORD':'b','MAX_CONNECTION_ID':'0'*24}
        with patch.dict('os.environ',env,clear=True), self.assertRaisesRegex(ValueError,'HTTPS'):
            main.config()

if __name__ == '__main__': unittest.main()
