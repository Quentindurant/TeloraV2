'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Search, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Rail, useMe, type Partner } from '@/components/Shell';

interface ClientRow { id: string; name: string; city: string; partner: { id: string; name: string; color: string }; total: number; reg: number; off: number; fail: number; wazoOk: boolean; mainNumber: string | null }

export default function Espace() {
  const me = useMe();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!me) return;
    api<Partner[]>('/partners').then(setPartners).catch(() => null);
    const load = () => api<ClientRow[]>('/clients').then(setClients).catch((e) => setErr(e.message));
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [me]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (clients ?? []).filter((c) => (!scope || c.partner.id === scope) && (!n || `${c.name} ${c.city} ${c.partner.name} ${c.mainNumber ?? ''}`.toLowerCase().includes(n)))
      .sort((a, b) => b.off * 2 + b.fail - (a.off * 2 + a.fail));
  }, [clients, scope, q]);

  if (!me) return null;
  const sp = partners.find((p) => p.id === scope);
  const alerts = (clients ?? []).filter((c) => c.off + c.fail > 0 && (!scope || c.partner.id === scope));
  return (
    <div className="sh scr">
      <Rail me={me} partners={partners} current={scope} onPick={setScope} />
      <main className="main" style={sp ? ({ ['--acc' as any]: sp.color } as React.CSSProperties) : undefined}>
        <div className="hdr"><div className="hrow"><div><h1>{sp?.name ?? 'GC Développement'}</h1><p className="mute">{clients ? `${list.length} clients · ${alerts.length} à traiter` : 'Chargement…'}</p></div>
          <label className="srch"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Client, ville, partenaire, numéro" aria-label="Rechercher" /></label></div></div>
        <div className="body">
          {err && <p className="err">{err}</p>}
          {!clients && !err && <Loader2 className="spin" />}
          {clients && list.length === 0 && <div className="empty">Aucun client ne correspond.</div>}
          <div className="stg">{list.map((c) => (
            <Link key={c.id} href={`/clients/${c.id}`} className="crow" style={{ color: 'inherit', textDecoration: 'none' }}>
              <span><b>{c.name}</b><small>{c.city} · {c.partner.name}</small></span>
              <span className="mono mute">{c.reg} / {c.total} postes</span>
              <span className="st"><span className={`dot ${!c.wazoOk ? 'fail' : c.off ? 'off' : c.fail ? 'fail' : 'ok'}`} />{!c.wazoOk ? 'Wazo injoignable' : c.off ? `${c.off} hors ligne` : c.fail ? `${c.fail} à provisionner` : 'Tout est enregistré'}</span>
              <ChevronRight size={16} className="mute" />
            </Link>))}</div>
        </div>
      </main>
    </div>
  );
}
