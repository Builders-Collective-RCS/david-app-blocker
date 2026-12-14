#!/usr/bin/env /usr/bin/python3
"""App Store Connect API client for the terminal (team key "cli-agent-admin", role Admin).

Usage:
  asc.py GET  /v1/apps/6826028640/appStoreVersions?limit=3
  asc.py POST /v1/appStoreVersions  '{"data": {...}}'
  asc.py PATCH /v1/appStoreVersionPhasedReleases/<id>  '{"data": {...}}'
  asc.py DELETE /v1/...
  asc.py token           # print a 10-minute JWT for curl

Reads .config/appstoreconnect.env (ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH), relative to the
expo-react-native folder. Runs with /usr/bin/python3 on purpose: it is the interpreter on this
machine that has the `cryptography` module. Prints the JSON response (or the error body) and exits
non-zero on HTTP errors.
"""
import base64, json, os, sys, time, urllib.request, urllib.error
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', 'mobile'))
BASE = 'https://api.appstoreconnect.apple.com'


def env():
    cfg = {}
    with open(os.path.join(ROOT, '.config', 'appstoreconnect.env')) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                cfg[k] = v
    return cfg


def token():
    cfg = env()
    key = serialization.load_pem_private_key(open(os.path.join(ROOT, cfg['ASC_KEY_PATH']), 'rb').read(), None)
    b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
    hdr = b64(json.dumps({'alg': 'ES256', 'kid': cfg['ASC_KEY_ID'], 'typ': 'JWT'}).encode())
    now = int(time.time())
    pl = b64(json.dumps({'iss': cfg['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 600, 'aud': 'appstoreconnect-v1'}).encode())
    r, s = decode_dss_signature(key.sign(f'{hdr}.{pl}'.encode(), ec.ECDSA(hashes.SHA256())))
    return f'{hdr}.{pl}.' + b64(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))


def request(method, path, body=None):
    data = body.encode() if isinstance(body, str) else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {'error': raw}


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == 'token':
        print(token())
        sys.exit(0)
    method, path = sys.argv[1].upper(), sys.argv[2]
    body = sys.argv[3] if len(sys.argv) > 3 else None
    status, out = request(method, path, body)
    print(json.dumps(out, indent=2))
    sys.exit(0 if status < 400 else 1)
