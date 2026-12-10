'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Building2, ChevronRight, Journal, Loader2, Phone, RefreshCw, RotateCcw, Users, X } from '@/components/icons';
import { api } from '@/lib/api';
import { Rail, useMe } from '@/components/Shell';

interface Client { id: string; name: string; city: string; mainNumber: string | null; partner: { id: string; name: string; color: string }; internalNote: string | null }
interface Poste { lineId: number; deviceId: string | null; ext: string; who: string; model: string; mac: string; ip: string | null; st: 'ok' | 'off' | 'fail' | 'none'; detail: string }
interface WUser { uuid: string; name: string; email: string | null; lines: string[] }
interface Log { id: string; at: string; actorName: string; action: string; target: string | null; ok: boolean }

const TABS = [
  { id: 'postes', l: 'Postes', I: Phone },
  { id: 'users', l: 'Utilisateurs', I: Users },
  { id: 'jr', l: 'Journal des actions', I: Journal },
] as const;

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useMe();
  const [c, setC] = useState<Client | null>(null);
  const [postes, setPostes] = useState<Poste[] | null>(null);
  const [users, setUsers] = useState<WUser[] | null>(null);
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('postes');
  const [sel, setSel] = useState<Poste | null>(null);
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  const loadPostes = useCallback(() => api<Poste[]>(`/clients/${id}/postes`).then(setPostes).catch((e) => setErr(e.message)), [id]);
  const loadLogs = useCallback(() => api<Log[]>(`/audit?clientId=${id}`).then(setLogs).catch(() => null), [id]);

  useEffect(() => {
    if (!me) return;
    api<Client>(`/clients/${id}`).then(setC).catch((e) => setErr(e.status === 404 ? 'Client introuvable.' : e.message));
    loadPostes(); loadLogs();
    api<WUser[]>(`/clients/${id}/utilisateurs`).then(setUsers).catch(() => null);
    const t = setInterval(loadPostes, 10000);
    return () => clearInterval(t);
  }, [me, id, loadPostes, loadLogs]);

  async function act(p: Poste, action: 'synchronize' | 'autoprov') {
    if (!p.deviceId) return;
    setBusy(action);
    try {
      await api(`/clients/${id}/postes/${p.deviceId}/${action}`, { method: 'POST', body: {} });
      setToast(action === 'synchronize' ? `Poste ${p.ext} resynchronisé` : `Poste ${p.ext} remis en autoprovision`);
      setTimeout(() => setToast(''), 2600);
      loadPostes(); loadLogs();
    } catch (e: any) { setToast(`Échec : ${e.message}`); setTimeout(() => setToast(''), 3500); }
    setBusy('');
  }

  if (!me) return null;
  const reg = postes?.filter((p) => p.st === 'ok').length ?? 0;
  const total = postes?.filter((p) => p.st !== 'none').length ?? 0;
  return (
    <div className="sh scr" style={c ? ({ ['--acc' as any]: undefined } as React.CSSProperties) : undefined}>
      <Rail me={me} partners={[]}>
        <Link href="/" className="mi" style={{ textDecoration: 'none' }}><ArrowLeft size={16} />Espace {c?.partner.name ?? ''}</Link>
        <p className="rg">Téléphonie</p>
        {TABS.map(({ id: t, l, I }) => <button key={t} className={`mi ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}><I size={16} />{l}</button>)}
      </Rail>
      <main className="main">
        <div className="hdr">
          <div className="path">GC Développement <ChevronRight size={12} /> {c?.partner.name} <ChevronRight size={12} /> {c?.city}</div>
          <div className="hrow"><h1>{c?.name ?? (err || '…')}</h1></div>
          <div className="kpis">
            <div><small>Postes enregistrés</small><b>{postes ? `${reg} / ${total}` : '…'}</b></div>
            <div><small>Numéro principal</small><b className="mono">{c?.mainNumber ?? '-'}</b></div>
            <div><small>Utilisateurs</small><b>{users?.length ?? '…'}</b></div>
          </div>
        </div>
        {c?.internalNote && <div className="banner" style={{ borderStyle: 'dashed', background: 'transparent', borderColor: 'var(--warn)' }}><b style={{ color: 'var(--warn)' }}>Note interne GC</b> {c.internalNote}</div>}
        <div className="body">
          {tab === 'postes' && (
            <>
              <div className="th3"><span className="nb"><Phone size={19} /></span><h2>Postes</h2></div>
              {!postes && <Loader2 className="spin" />}
              {postes && postes.length === 0 && <div className="empty">Aucune ligne sur ce client pour l’instant.</div>}
              {postes && postes.length > 0 && (
                <div className="tree3">
                  <div className="node t-call root"><span className="ni"><Building2 size={17} /></span><span className="nt"><span className="pk">Client</span><b>{c?.name}</b><small>{reg} sur {total} postes enregistrés</small></span></div>
                  <div className="brs"><div className="leaves stg">{postes.map((p) => (
                    <button key={p.lineId} className={`node leaf ${p.st} ${sel?.lineId === p.lineId ? 'sel' : ''}`} onClick={() => setSel(p)}>
                      <span className={`dot ${p.st === 'none' ? '' : p.st}`} /><span className="mono lx">{p.ext}</span>
                      <span className="nt"><b>{p.who}</b><small>{p.model || p.detail}</small></span>
                    </button>))}</div></div>
                </div>)}
            </>)}
          {tab === 'users' && (
            <>
              <div className="th3"><span className="nb"><Users size={19} /></span><h2>Utilisateurs</h2></div>
              <div className="stg" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{(users ?? []).map((u) => (
                <div key={u.uuid} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0 }}>
                  <span className="node t-user" style={{ minWidth: 260 }}><span className="av">{u.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span><span className="nt"><b>{u.name}</b><small>{u.email ?? 'Sans e-mail'}</small></span></span>
                  <span style={{ width: 36, height: 2, background: 'linear-gradient(90deg,var(--acc) 55%,transparent 0) 0 0/10px 2px', animation: 'flowx .8s linear infinite' }} />
                  <span className="node t-call"><span className="nt"><span className="pk">Ligne</span><b className="mono">{u.lines.join(', ') || 'Aucune'}</b></span></span>
                </div>))}</div>
            </>)}
          {tab === 'jr' && (
            <>
              <div className="th3"><span className="nb"><Journal size={19} /></span><h2>Journal des actions</h2></div>
              {logs && logs.length === 0 && <div className="empty">Aucune action sur ce client pour l’instant.</div>}
              <div className="tl stg">{(logs ?? []).map((l) => (
                <div className="tle" key={l.id}><span className={`av ${l.ok ? '' : 'ko'}`}>{l.actorName.charAt(0)}</span>
                  <div><b>{l.action}{l.target ? ` · ${l.target}` : ''}</b><small><span className="mono">{new Date(l.at).toLocaleString('fr-FR')}</span> · {l.actorName}{l.ok ? '' : ' · échec'}</small></div></div>))}</div>
            </>)}
        </div>
      </main>

      {sel && (<>
        <div className="scrim" onClick={() => setSel(null)} />
        <aside className="drawer" aria-label="Détail du poste">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><div><span className="mono" style={{ fontSize: 42, color: 'var(--acc)', lineHeight: 1 }}>{sel.ext}</span><h3 style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{sel.who}</h3>
            <span className="st"><span className={`dot ${sel.st}`} />{sel.detail}</span></div><button className="ico" onClick={() => setSel(null)} aria-label="Fermer"><X size={18} /></button></div>
          {sel.deviceId ? (<>
            <button className="btn pri" disabled={!!busy} onClick={() => act(sel, 'synchronize')}>{busy === 'synchronize' ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}Resynchroniser le poste</button>
            <button className="btn" disabled={!!busy} onClick={() => act(sel, 'autoprov')}>{busy === 'autoprov' ? <Loader2 size={16} className="spin" /> : <RotateCcw size={16} />}Remettre en autoprovision</button>
            <dl className="dl2"><dt>Modèle</dt><dd>{sel.model}</dd><dt>Adresse MAC</dt><dd className="mono">{sel.mac}</dd><dt>Adresse IP</dt><dd className="mono">{sel.ip ?? '-'}</dd><dt>Ligne</dt><dd className="mono">SIP {sel.ext}</dd></dl>
          </>) : <p className="mute">Aucun poste physique n’est associé à cette ligne.</p>}
          <p className="hint">Chaque action est inscrite au journal avec ton nom et l’heure.</p>
        </aside></>)}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
