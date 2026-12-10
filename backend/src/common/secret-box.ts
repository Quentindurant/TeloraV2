import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// Chiffrement des secrets stockes en base (secret TOTP). La cle vit dans
// l'environnement, jamais en base : une fuite de la base seule ne suffit pas.
function key(): Buffer {
  const raw = process.env.TELORA_SECRET_KEY ?? '';
  const k = Buffer.from(raw, 'base64');
  if (k.length !== 32) throw new Error('TELORA_SECRET_KEY doit faire 32 octets en base64');
  return k;
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}

export function open(sealed: string): string {
  const [iv, tag, enc] = sealed.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
