'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, LogOut } from 'lucide-react';
import { api } from '@/lib/api';
import { Mark } from './Mark';

export interface Me { id: string; name: string; kind: 'GC' | 'PARTNER'; mfaPassed: boolean }
export interface Partner { id: string; name: string; color: string; _count: { clients: number } }

export function useMe() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    api<Me>('/auth/me').then((m) => (m.mfaPassed ? setMe(m) : router.replace('/securite?mode=code'))).catch(() => router.replace('/login'));
  }, [router]);
  return me;
}

export function Rail({ me, partners, current, onPick, children }: { me: Me; partners: Partner[]; current?: string | null; onPick?: (id: string | null) => void; children?: React.ReactNode }) {
  const router = useRouter();
  async function logout() { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => null); router.replace('/login'); }
  return (
    <nav className="rail" aria-label="Navigation">
      <Link href="/" className="wm" style={{ color: 'inherit', textDecoration: 'none' }}><Mark />Telora</Link>
      {children ?? (
        <>
          <p className="rg">Espace</p>
          {me.kind === 'GC' && <button className={`mi ${!current ? 'on' : ''}`} onClick={() => onPick?.(null)}><span className="mg" style={{ background: '#1E1E1E' }}>GC</span>GC Développement</button>}
          {partners.map((p) => (
            <button key={p.id} className={`mi ${current === p.id ? 'on' : ''}`} onClick={() => onPick?.(p.id)}>
              <span className="mg" style={{ background: p.color }}>{p.name.charAt(0)}</span>{p.name}<span className="n">{p._count.clients}</span>
            </button>
          ))}
        </>
      )}
      <span style={{ flex: 1 }} />
      <p className="rg">{me.name}</p>
      <button className="mi" onClick={logout}><LogOut size={16} />Se déconnecter</button>
    </nav>
  );
}

export const Ico = { Building2 };
