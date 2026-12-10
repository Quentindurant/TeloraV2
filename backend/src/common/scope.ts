import { NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';

// Cloisonnement : un compte partenaire ne voit que les clients de son
// partenaire. Hors perimetre, la reponse est 404 (introuvable) et jamais 403 :
// on ne revele meme pas qu'un client existe chez un autre partenaire.
export function assertInScope(user: AuthUser, client: { partnerId: string } | null) {
  if (!client) throw new NotFoundException();
  if (user.kind === 'PARTNER' && user.partnerId !== client.partnerId) throw new NotFoundException();
}

export function scopeWhere(user: AuthUser) {
  return user.kind === 'PARTNER' ? { partnerId: user.partnerId ?? '__aucun__' } : {};
}
