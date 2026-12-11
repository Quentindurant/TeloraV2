#!/usr/bin/env python3
"""Supprime les donnees de demonstration de l'ancien seed_demo.py, a usage unique.

    sudo python3 deploy/purge_demo.py          # montre ce qui serait supprime, ne touche a rien
    sudo python3 deploy/purge_demo.py --oui    # supprime pour de bon (irreversible)

Ne vise QUE les 5 clients de demo, reperes par leur nom exact, et les 4
partenaires de demo. Un client cree a la main n'est jamais touche. Un
partenaire de demo qui a encore des clients ou des comptes est garde.
Pour chaque client : tout son contenu Wazo, puis son tenant, puis sa fiche
Telora (brouillon, versions et fermetures partent avec). L'historique reste :
la base refuse toute suppression dans le journal, c'est voulu.
A retirer du depot une fois lance.
"""
import base64, http.client, json, os, socket, ssl, subprocess, sys

APP = '/opt/telora/app'
CA = '/opt/telora/secrets/wazo-ca.crt'
WAZO_IP = os.environ.get('WAZO_IP', '10.77.0.10')
ROOT_ENV = '/root/telora-secrets/wazo.env'
GO = '--oui' in sys.argv

DEMO_CLIENTS = ['Cabinet médical des Arcades', 'Boulangerie Martin', 'EHPAD Les Tilleuls', 'Notaires Baudry et associés', 'Garage Lemaire']
DEMO_PARTNERS = ['vip-telecom', 'highcom', 'inherent', 'itadept']
# Ordre : ce qui pointe vers d'autres objets d'abord, les contextes en dernier.
CONFD = ['incalls', 'outcalls', 'ivr', 'groups', 'queues', 'callfilters', 'switchboards', 'conferences',
         'parkinglots', 'pagings', 'callpickups', 'schedules', 'voicemails', 'users', 'devices', 'lines',
         'extensions', 'endpoints/sip', 'moh', 'contexts']
ctx = ssl.create_default_context(cafile=CA)


def env_file(p):
    d = {}
    for line in open(p):
        if '=' in line and not line.startswith('#'):
            k, v = line.strip().split('=', 1); d[k] = v
    return d


def call(method, path, token=None, tenant=None, basic=None, body=None):
    sock = ctx.wrap_socket(socket.create_connection((WAZO_IP, 443), 20), server_hostname='localhost')
    c = http.client.HTTPSConnection('localhost', 443, context=ctx, timeout=30); c.sock = sock
    h = {'Accept': 'application/json', 'Host': 'localhost'}
    if body is not None: h['Content-Type'] = 'application/json'
    if token: h['X-Auth-Token'] = token
    if tenant: h['Wazo-Tenant'] = tenant
    if basic: h['Authorization'] = 'Basic ' + base64.b64encode(basic.encode()).decode()
    c.request(method, '/api' + path, body=json.dumps(body) if body is not None else None, headers=h)
    r = c.getresponse(); raw = r.read().decode()
    try: data = json.loads(raw) if raw else None
    except ValueError: data = raw
    return r.status, data


def sql(q):
    e = env_file(f'{APP}/.env')
    r = subprocess.run(['docker', 'compose', 'exec', '-T', 'db', 'psql', '-U', e['POSTGRES_USER'], '-d', e['POSTGRES_DB'],
                        '-v', 'ON_ERROR_STOP=1', '-qAt', '-F', '|', '-c', q], cwd=APP, capture_output=True, text=True)
    if r.returncode: sys.exit('ERREUR base : ' + r.stderr.strip())
    return [l.split('|') for l in r.stdout.splitlines() if l]


def lit(s): return "'" + s.replace("'", "''") + "'"


def purge_tenant(tok, T):
    """Vide le tenant dans wazo-confd puis le supprime dans wazo-auth. Renvoie True si le tenant n'existe plus."""
    for res in CONFD:
        st, data = call('GET', f'/confd/1.1/{res}?recurse=false', tok, T)
        if st == 404: continue
        if st != 200: print(f'    ! lecture {res} : {st}'); continue
        for it in (data or {}).get('items', []):
            key = it.get('uuid') or it.get('id')
            if key is None: continue
            extra = '?recursive=true' if res == 'users' else ''
            st2, d2 = call('DELETE', f'/confd/1.1/{res}/{key}{extra}', tok, T)
            print(f'    {"-" if st2 in (204, 404) else "!"} {res} {key}' + ('' if st2 in (204, 404) else f' : {st2} {str(d2)[:160]}'))
    st, data = call('DELETE', f'/auth/0.1/tenants/{T}', tok)
    if st in (204, 404): return True
    print(f'    ! tenant non supprimé : {st} {str(data)[:200]}')
    return False


os.chdir(APP)
clients = sql('SELECT id, name, "wazoTenantUuid" FROM "Client" WHERE name IN (' + ','.join(map(lit, DEMO_CLIENTS)) + ') ORDER BY name')
users = sql('SELECT u.email, p.slug FROM "User" u JOIN "Partner" p ON p.id = u."partnerId" WHERE p.slug IN (' + ','.join(map(lit, DEMO_PARTNERS)) + ')')
print(f'{len(clients)} client(s) de démo trouvé(s) :')
for cid, name, T in clients: print(f'  - {name} (tenant {T[:8]}…)')
if users:
    print('Comptes rattachés aux partenaires de démo (leur partenaire sera gardé) :')
    for email, slug in users: print(f'  - {email} ({slug})')
if not GO:
    print('\nRien n\'a été supprimé. Relance avec --oui pour supprimer pour de bon.')
    sys.exit(0)

root = env_file(ROOT_ENV)
st, data = call('POST', '/auth/0.1/token', basic='root:' + root['WAZO_ROOT_PASSWORD'], body={'expiration': 1800})
if st != 200: sys.exit(f'ERREUR jeton Wazo : {st}')
tok = data['data']['token']

gone = []
for cid, name, T in clients:
    print(f'\n{name}')
    if purge_tenant(tok, T): gone.append(cid)
    else: print('    fiche Telora gardée tant que le tenant existe')
if gone:
    sql('DELETE FROM "Client" WHERE id IN (' + ','.join(map(lit, gone)) + ')')
    print(f'\n{len(gone)} fiche(s) client supprimée(s) dans Telora')
removed = sql('DELETE FROM "Partner" p WHERE slug IN (' + ','.join(map(lit, DEMO_PARTNERS)) + ') '
              'AND NOT EXISTS (SELECT 1 FROM "Client" c WHERE c."partnerId" = p.id) '
              'AND NOT EXISTS (SELECT 1 FROM "User" u WHERE u."partnerId" = p.id) RETURNING name')
print('Partenaires supprimés : ' + (', '.join(r[0] for r in removed) or 'aucun'))
left = sql('SELECT name FROM "Partner" WHERE slug IN (' + ','.join(map(lit, DEMO_PARTNERS)) + ')')
if left: print('Partenaires de démo gardés (clients ou comptes encore rattachés) : ' + ', '.join(r[0] for r in left))
