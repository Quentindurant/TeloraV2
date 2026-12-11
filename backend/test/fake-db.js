// Base Telora en mémoire (comptes, sessions, partenaires) pour les tests et la CI.
function fakeDb() {
  const users = [{ id: 'u-gc', email: 'quentin@gc.fr', name: 'Quentin', kind: 'GC', partnerId: null, active: true, totpEnabled: true, inviteHash: null, inviteExpiresAt: null, createdAt: new Date(), lastLoginAt: null }];
  const sessions = [{ id: 's1', userId: 'u-gc', revokedAt: null }];
  const partners = [{ id: 'p1', name: 'VIP Telecom', color: '#35c' }];
  const match = (row, where) => Object.entries(where).every(([k, v]) => (v && typeof v === 'object' && !(v instanceof Date) ? true : row[k] === v));
  let n = 0;
  const db = {
    users, sessions,
    user: {
      findUnique: async ({ where }) => users.find((u) => match(u, where)) ?? null,
      findMany: async () => users.map((u) => ({ ...u, partner: partners.find((p) => p.id === u.partnerId) ?? null })),
      create: async ({ data }) => { const u = { id: `u${++n}`, active: true, totpEnabled: false, createdAt: new Date(), lastLoginAt: null, ...data }; users.push(u); return u; },
      update: async ({ where, data }) => Object.assign(users.find((u) => u.id === where.id), data),
      updateMany: async ({ where, data }) => { const r = users.filter((u) => match(u, where)); r.forEach((u) => Object.assign(u, data)); return { count: r.length }; },
    },
    session: {
      updateMany: async ({ where, data }) => { const r = sessions.filter((s) => s.userId === where.userId && s.revokedAt === null); r.forEach((s) => Object.assign(s, data)); return { count: r.length }; },
      create: async ({ data }) => { sessions.push({ id: `s${sessions.length + 1}`, revokedAt: null, ...data }); },
    },
    partner: { findUnique: async ({ where }) => partners.find((p) => p.id === where.id) ?? null },
    $transaction: async (ops) => Promise.all(ops),
  };
  return db;
}
module.exports = { fakeDb };
