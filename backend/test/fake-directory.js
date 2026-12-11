// Base (partenaires, clients) et Wazo (tenants, contextes) en mémoire pour
// tester le vrai DirectoryService : tests unitaires et parcours e2e de la CI.
const { BadGatewayException } = require('@nestjs/common');

function fakeDirectory({ partners = [], clients = [], failContext = false } = {}) {
  const calls = [], tenants = new Set();
  let n = 0;
  const eq = (row, where) => Object.entries(where).every(([k, v]) => row[k] === v);
  const uniq = (rows, row, keys) => {
    for (const k of keys) if (row[k] != null && rows.some((r) => r.id !== row.id && r[k] === row[k])) throw Object.assign(new Error('unique'), { code: 'P2002' });
  };
  const table = (rows, keys) => ({
    findUnique: async ({ where }) => rows.find((r) => eq(r, where)) ?? null,
    findFirst: async ({ where }) => rows.find((r) => eq(r, where)) ?? null,
    create: async ({ data }) => { const r = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, ...data }; uniq(rows, r, keys); rows.push(r); return r; },
    update: async ({ where, data }) => { const r = rows.find((x) => x.id === where.id); uniq(rows, { ...r, ...data }, keys); Object.assign(r, data); return r; },
  });
  const db = { partner: table(partners, ['name', 'slug', 'synapseId']), client: table(clients, ['synapseId', 'wazoTenantUuid']) };
  const wazo = {
    post: async (path, body, tenant) => {
      calls.push(['POST', path, tenant ?? null, body]);
      if (path === '/auth/0.1/tenants') { const uuid = `tenant-${tenants.size + 1}`; tenants.add(uuid); return { uuid }; }
      if (path === '/confd/1.1/contexts') {
        if (failContext) throw new BadGatewayException('Wazo a refusé la demande (400 sur POST /confd/1.1/contexts)');
        return { id: 1, name: `ctx-${body.type}-${tenant}` };
      }
      throw new Error('route inattendue ' + path);
    },
    del: async (path) => { calls.push(['DELETE', path]); tenants.delete(path.split('/').pop()); },
  };
  return { db, wazo, partners, clients, calls, tenants };
}
module.exports = { fakeDirectory };
