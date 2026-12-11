'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export interface Me { id: string; name: string; kind: 'GC' | 'PARTNER'; mfaPassed: boolean }
export interface Partner { id: string; name: string; color: string; synapseId?: string | null; _count: { clients: number } }

export function useMe() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    api<Me>('/auth/me').then((m) => (m.mfaPassed ? setMe(m) : router.replace('/login?step=code'))).catch(() => router.replace('/login'));
  }, [router]);
  return me;
}

export function useLogout() {
  const router = useRouter();
  return async () => { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => null); router.replace('/login'); };
}

export const initials = (n: string) => n.split(/\s+/).filter((x) => x && !['Dr', 'Me'].includes(x)).map((x) => x.charAt(0)).join('').slice(0, 2).toUpperCase() || '?';
const HUES = 8;
export const hueOf = (n: string) => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 997; return `h${h % HUES}`; };
