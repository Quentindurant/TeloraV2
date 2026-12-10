#!/usr/bin/env python3
"""Donnees de demonstration de Telora, creees DANS Wazo (rien n'est simule).

A lancer en root sur le serveur, une seule fois (il est rejouable sans doublon) :
    sudo python3 deploy/seed_demo.py

- cree le compte de service `telora-backend` dans wazo-auth, avec une politique
  limitee a ce dont Telora a besoin, et ecrit ses identifiants dans
  /opt/telora/secrets/wazo-backend.env (lisible par root seulement) ;
- cree un tenant Wazo par client, son contexte interne, ses utilisateurs avec
  ligne SIP, et un poste Yealink par ligne ;
- ecrit /opt/telora/secrets/seed.sql : partenaires et clients pour la base Telora.
Aucun secret n'est affiche.
"""
import base64, http.client, json, os, secrets, socket, ssl, sys, uuid

CA = '/opt/telora/secrets/wazo-ca.crt'
WAZO_IP = os.environ.get('WAZO_IP', '10.77.0.10')
ROOT_ENV = '/root/telora-secrets/wazo.env'
OUT_ENV = '/opt/telora/secrets/wazo-backend.env'
OUT_SQL = '/opt/telora/secrets/seed.sql'
ctx = ssl.create_default_context(cafile=CA)

def env_file(p):
    d = {}
    for line in open(p):
        if '=' in line:
            k, v = line.strip().split('=', 1); d[k] = v
    return d

def call(method, path, body=None, token=None, tenant=None, basic=None, ok=(200, 201, 204)):
    sock = ctx.wrap_socket(socket.create_connection((WAZO_IP, 443), 20), server_hostname='localhost')
    c = http.client.HTTPSConnection('localhost', 443, context=ctx, timeout=20); c.sock = sock
    h = {'Accept': 'application/json', 'Host': 'localhost'}
    if body is not None: h['Content-Type'] = 'application/json'
    if token: h['X-Auth-Token'] = token
    if tenant: h['Wazo-Tenant'] = tenant
    if basic: h['Authorization'] = 'Basic ' + base64.b64encode(basic.encode()).decode()
    c.request(method, '/api' + path, body=json.dumps(body) if body is not None else None, headers=h)
    r = c.getresponse(); raw = r.read().decode()
    data = json.loads(raw) if raw else None
    if r.status not in ok:
        sys.exit(f'ERREUR {method} {path} -> {r.status} {raw[:400]}')
    return data

root = env_file(ROOT_ENV)
TOK = call('POST', '/auth/0.1/token', {'expiration': 3600}, basic='root:' + root['WAZO_ROOT_PASSWORD'])['data']['token']

# 1. Compte de service Telora, droits limites ------------------------------
ACL = ['auth.tenants.#', 'confd.#', 'provd.#', 'amid.action.PJSIPShowEndpoints.create', 'calld.#', 'call-logd.#']
pols = call('GET', '/auth/0.1/policies?search=telora-backend', token=TOK)['items']
pol = pols[0] if pols else call('POST', '/auth/0.1/policies', {'name': 'telora-backend', 'acl': ACL}, token=TOK)
users = call('GET', '/auth/0.1/users?search=telora-backend', token=TOK)['items']
if users and os.path.exists(OUT_ENV):
    print('Compte telora-backend : déjà présent')
else:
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

# 2. Partenaires et clients de demonstration --------------------------------
PARTNERS = [('VIP Telecom', 'vip-telecom', '#C8432F'), ('HighCom', 'highcom', '#5B45C9'), ('INHERENT', 'inherent', '#0E7F73'), ('ITAdept', 'itadept', '#A86300')]
CLIENTS = [
    ('Cabinet médical des Arcades', 'Angers', 'vip-telecom', '0241873012', 'Badge parking à demander à l’accueil', [('Accueil', ''), ('Dr', 'Lefèvre'), ('Dr', 'Morin'), ('Secrétariat', '')]),
    ('Boulangerie Martin', 'Cholet', 'vip-telecom', '0241621840', 'Ouvert dès 6 h, appeler avant 11 h', [('Boutique', ''), ('Fournil', '')]),
    ('EHPAD Les Tilleuls', 'Beaupréau', 'highcom', '0241635570', 'Bornes DECT au 1er étage', [('Accueil', ''), ('Infirmerie', ''), ('Cadre', 'de santé')]),
    ('Notaires Baudry et associés', 'Saumur', 'inherent', '0241512208', 'Interlocutrice : Mme Caillé', [('Accueil', ''), ('Me', 'Baudry'), ('Formalités', '')]),
    ('Garage Lemaire', 'Chemillé', 'itadept', '0241306491', 'Poste atelier en zone bruyante', [('Accueil', ''), ('Atelier', '')]),
]
MODELS = [('Yealink', 'T54W'), ('Yealink', 'T46U'), ('Yealink', 'T33G')]

existing = {t['name']: t for t in call('GET', '/auth/0.1/tenants?limit=500', token=TOK)['items']}
sql = []
for name, slug, color in PARTNERS:
    sql.append(f"INSERT INTO \"Partner\" (id,name,slug,color) VALUES ('{uuid.uuid5(uuid.NAMESPACE_DNS, slug)}','{name}','{slug}','{color}') ON CONFLICT (slug) DO NOTHING;")

for ci, (cname, city, pslug, num, note, people) in enumerate(CLIENTS):
    t = existing.get(cname) or call('POST', '/auth/0.1/tenants', {'name': cname, 'slug': f'cli{ci+1:03d}'}, token=TOK)
    T = t['uuid']
    ctxs = call('GET', '/confd/1.1/contexts', token=TOK, tenant=T)['items']
    ctx_i = next((c for c in ctxs if c['type'] == 'internal'), None) or call('POST', '/confd/1.1/contexts', {'label': 'Interne', 'type': 'internal', 'user_ranges': [{'start': '100', 'end': '199'}]}, token=TOK, tenant=T)
    tpl = next((x for x in call('GET', '/confd/1.1/endpoints/sip/templates', token=TOK, tenant=T)['items'] if x['label'] == 'global'), None)
    have = {e['exten'] for e in call('GET', '/confd/1.1/extensions?recurse=false', token=TOK, tenant=T)['items']}
    for ui, (fn, ln) in enumerate(people):
        exten = str(101 + ui)
        if exten in have:
            continue
        user = call('POST', '/confd/1.1/users', {'firstname': fn, 'lastname': ln}, token=TOK, tenant=T)
        sip = {'auth_section_options': [['username', secrets.token_hex(6)], ['password', secrets.token_urlsafe(18)]]}
        if tpl: sip['templates'] = [{'uuid': tpl['uuid']}]
        endpoint = call('POST', '/confd/1.1/endpoints/sip', sip, token=TOK, tenant=T)
        line = call('POST', '/confd/1.1/lines', {'context': ctx_i['name']}, token=TOK, tenant=T)
        call('PUT', f"/confd/1.1/lines/{line['id']}/endpoints/sip/{endpoint['uuid']}", token=TOK, tenant=T)
        ext = call('POST', '/confd/1.1/extensions', {'exten': exten, 'context': ctx_i['name']}, token=TOK, tenant=T)
        call('PUT', f"/confd/1.1/lines/{line['id']}/extensions/{ext['id']}", token=TOK, tenant=T)
        call('PUT', f"/confd/1.1/users/{user['uuid']}/lines/{line['id']}", token=TOK, tenant=T)
        vendor, model = MODELS[(ui + ci) % 3]
        mac = '80:5e:c0:%02x:%02x:%02x' % (ci + 0x10, ui + 0x20, (ci * 7 + ui * 13) % 256)
        dev = call('POST', '/confd/1.1/devices', {'mac': mac, 'vendor': vendor, 'model': model}, token=TOK, tenant=T)
        call('PUT', f"/confd/1.1/lines/{line['id']}/devices/{dev['id']}", token=TOK, tenant=T)
    pid = uuid.uuid5(uuid.NAMESPACE_DNS, pslug)
    cid = uuid.uuid5(uuid.NAMESPACE_URL, T)
    n = num.replace("'", '')
    sql.append(f"INSERT INTO \"Client\" (id,name,city,\"partnerId\",\"wazoTenantUuid\",\"wazoContext\",\"mainNumber\",\"internalNote\") VALUES ('{cid}','{cname.replace(chr(39), chr(39)*2)}','{city}','{pid}','{T}','{ctx_i['name']}','{n[:2]} {n[2:4]} {n[4:6]} {n[6:8]} {n[8:]}','{note.replace(chr(39), chr(39)*2)}') ON CONFLICT (\"wazoTenantUuid\") DO NOTHING;")
    print('Client prêt :', cname, '(tenant', T[:8] + '…)')

with open(OUT_SQL, 'w') as f:
    f.write('\n'.join(sql) + '\n')
print('SQL des partenaires et clients :', OUT_SQL)
