#!/usr/bin/env python3
"""Compte de service Telora dans Wazo. Aucune donnee de demonstration.

A lancer en root sur le serveur, avant deploy/install.sh (rejouable sans doublon) :
    sudo python3 deploy/wazo_service_account.py

- cree le compte `telora-backend` dans wazo-auth, avec une politique limitee a
  ce dont Telora a besoin ;
- ecrit ses identifiants dans /opt/telora/secrets/wazo-backend.env (lisible par
  root seulement), fichier que lit install.sh.
Aucun secret n'est affiche.
"""
import base64, http.client, json, os, secrets, socket, ssl, sys

CA = '/opt/telora/secrets/wazo-ca.crt'
WAZO_IP = os.environ.get('WAZO_IP', '10.77.0.10')
ROOT_ENV = '/root/telora-secrets/wazo.env'
OUT_ENV = '/opt/telora/secrets/wazo-backend.env'
ACL = ['auth.tenants.#', 'confd.#', 'provd.#', 'amid.action.PJSIPShowEndpoints.create', 'calld.#', 'call-logd.#']
ctx = ssl.create_default_context(cafile=CA)


def env_file(p):
    d = {}
    for line in open(p):
        if '=' in line:
            k, v = line.strip().split('=', 1); d[k] = v
    return d


def call(method, path, body=None, token=None, basic=None, ok=(200, 201, 204)):
    sock = ctx.wrap_socket(socket.create_connection((WAZO_IP, 443), 20), server_hostname='localhost')
    c = http.client.HTTPSConnection('localhost', 443, context=ctx, timeout=20); c.sock = sock
    h = {'Accept': 'application/json', 'Host': 'localhost'}
    if body is not None: h['Content-Type'] = 'application/json'
    if token: h['X-Auth-Token'] = token
    if basic: h['Authorization'] = 'Basic ' + base64.b64encode(basic.encode()).decode()
    c.request(method, '/api' + path, body=json.dumps(body) if body is not None else None, headers=h)
    r = c.getresponse(); raw = r.read().decode()
    if r.status not in ok:
        sys.exit(f'ERREUR {method} {path} -> {r.status} {raw[:400]}')
    return json.loads(raw) if raw else None


root = env_file(ROOT_ENV)
TOK = call('POST', '/auth/0.1/token', {'expiration': 600}, basic='root:' + root['WAZO_ROOT_PASSWORD'])['data']['token']

pols = call('GET', '/auth/0.1/policies?search=telora-backend', token=TOK)['items']
pol = pols[0] if pols else call('POST', '/auth/0.1/policies', {'name': 'telora-backend', 'acl': ACL}, token=TOK)
users = call('GET', '/auth/0.1/users?search=telora-backend', token=TOK)['items']
if users and os.path.exists(OUT_ENV):
    print('Compte telora-backend : déjà présent')
    sys.exit(0)

pwd = secrets.token_urlsafe(32)
if users:
    call('PUT', f"/auth/0.1/users/{users[0]['uuid']}/password", {'old_password': '', 'new_password': pwd}, token=TOK, ok=(204, 400))
    u = users[0]
else:
    u = call('POST', '/auth/0.1/users', {'username': 'telora-backend', 'password': pwd, 'purpose': 'external_api'}, token=TOK)
call('PUT', f"/auth/0.1/users/{u['uuid']}/policies/{pol['uuid']}", token=TOK)
old = os.umask(0o077)
with open(OUT_ENV, 'w') as f:
    f.write(f'WAZO_USER=telora-backend\nWAZO_PASSWORD={pwd}\n')
os.umask(old)
print('Compte telora-backend : créé (identifiants dans', OUT_ENV + ')')
