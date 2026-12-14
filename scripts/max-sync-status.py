#!/usr/bin/env python3
"""Report only the MAX companion's health, without exposing log contents."""
import json
import subprocess

service = subprocess.run(['systemctl', 'show', 'money-sync-max.service', '-p', 'ActiveState', '--value'], capture_output=True, text=True, timeout=10)
logs = subprocess.run(['journalctl', '-u', 'money-sync-max.service', '--since', '48 hours ago', '-o', 'json', '--no-pager'], capture_output=True, text=True, timeout=20)
if service.returncode or logs.returncode:
    raise SystemExit(1)
failures = 0
for line in logs.stdout.splitlines():
    try:
        message = json.loads(line).get('MESSAGE', '')
    except json.JSONDecodeError:
        continue
    if 'INFO Import result:' in message:
        failures = 0
    elif 'ERROR Sync failed:' in message or 'ERROR Stopped:' in message:
        failures += 1
print(json.dumps({'service': service.stdout.strip(), 'failures': failures}))
