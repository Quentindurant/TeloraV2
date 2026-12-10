'use client';
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ArrowLeft, BarChart3, BookOpen, Building2, ChevronRight, Clock, Eye, ExternalLink, Fax, Filter, GitFork, Hand, Hash,
  Headphones, KeyRound, Loader2, Lock, MapPin, Music, Palette, ParkingSquare, Phone, Play, RefreshCw, RotateCcw, Route, ScanLine, ScrollText,
  Signal, Star, UserCheck, Users, Users2, Video, Voicemail, Volume2, X, XCircle, ListOrdered, Grid3x3, LayoutGrid,
} from '@/components/icons';
import { api } from '@/lib/api';
import { AppRoot, ThemeToggle, Toast, useTheme } from '@/components/AppRoot';
import { hueOf, initials, useMe } from '@/components/Shell';

interface Client { id: string; name: string; city: string; mainNumber: string | null; partner: { id: string; name: string; color: string }; internalNote: string | null }
interface Poste { lineId: number; deviceId: string | null; ext: string; who: string; model: string; mac: string; ip: string | null; st: 'ok' | 'off' | 'fail' | 'none'; detail: string }
interface WUser { uuid: string; name: string; email: string | null; lines: string[] }
interface Log { id: string; at: string; actorName: string; action: string; target: string | null; ok: boolean }

type Ic = React.ComponentType<{ size?: number }>;
// Le menu complet de la version B. `ready` : branche sur Wazo dans cette version.
const GROUPS: [string, [string, string, Ic, boolean][]][] = [
  ['Téléphonie', [['postes', 'Postes', Phone, true], ['prov', 'Autoprovision', ScanLine, false], ['users', 'Utilisateurs', Users, true], ['pres', 'Présence', UserCheck, false], ['lines', 'Lignes', Signal, false], ['nums', 'Numéros entrants', Hash, false], ['out', 'Sorties et trunks', Route, false], ['keys', 'Touches de fonction', LayoutGrid, false]]],
  ['Acheminement', [['plan', 'Plan d’appel', GitFork, false], ['svi', 'SVI', Grid3x3, false], ['grp', 'Groupes', Users2, false], ['files', 'Files d’attente', ListOrdered, false], ['hor', 'Horaires', Clock, false], ['filt', 'Filtrage patron', Filter, false], ['pick', 'Interception', Hand, false], ['sb', 'Standard', Headphones, false]]],
  ['Services', [['vm', 'Messageries', Voicemail, false], ['conf', 'Conférences', Video, false], ['park', 'Parking', ParkingSquare, false], ['page', 'Interphone', Volume2, false], ['dir', 'Annuaire', BookOpen, false], ['snd', 'Musique et sons', Music, false], ['fax', 'Fax', Fax, false]]],
  ['Supervision', [['live', 'Appels en direct', Eye, false], ['rec', 'Enregistrements', Play, false], ['stats', 'Rapports', BarChart3, false], ['alerts', 'Alertes', AlertTriangle, false]]],
  ['Sécurité et suivi', [['perm', 'Droits d’appel', Lock, false], ['block', 'Liste noire', XCircle, false], ['cdr', 'Journal d’appels', Phone, false], ['backup', 'Versions et sauvegardes', RefreshCw, false], ['codes', 'Codes de service', Star, false], ['jr', 'Journal des actions', ScrollText, true]]],
];
const TAB = Object.fromEntries(GROUPS.flatMap(([, it]) => it.map(([id, l, I, ready]) => [id, { l, I, ready }])));

function ClientView({ id }: { id: string }) {
  const me = useMe();
  const { pal, setPal, pview, setPview } = useTheme();
  const [c, setC] = useState<Client | null>(null);
  const [postes, setPostes] = useState<Poste[] | null>(null);
  const [users, setUsers] = useState<WUser[] | null>(null);
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [tab, setTab] = useState('postes');
  const [sel, setSel] = useState<Poste | null>(null);
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  const loadPostes = useCallback(() => api<Poste[]>(`/clients/${id}/postes`).then((p) => { setPostes(p); setSel((s) => (s ? p.find((x) => x.lineId === s.lineId) ?? null : null)); }).catch((e) => setErr(e.message)), [id]);
  const loadLogs = useCallback(() => api<Log[]>(`/audit?clientId=${id}`).then(setLogs).catch(() => null), [id]);

  useEffect(() => {
    if (!me) return;
    api<Client>(`/clients/${id}`).then(setC).catch((e) => setErr(e.status === 404 ? 'Client introuvable.' : e.message));
    loadPostes(); loadLogs();
    api<WUser[]>(`/clients/${id}/utilisateurs`).then(setUsers).catch(() => null);
    const t = setInterval(loadPostes, 10000);
    return () => clearInterval(t);
  }, [me, id, loadPostes, loadLogs]);

  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2800); };
  async function act(p: Poste, action: 'synchronize' | 'autoprov') {
    if (!p.deviceId) return;
    setBusy(action);
    try {
      await api(`/clients/${id}/postes/${p.deviceId}/${action}`, { method: 'POST', body: {} });
      say(action === 'synchronize' ? `Poste ${p.ext} resynchronisé` : `Poste ${p.ext} remis en autoprovision`);
      loadPostes(); loadLogs();
    } catch (e: any) { say(`Échec : ${e.message}`); loadLogs(); }
    setBusy('');
  }

  const reg = postes?.filter((p) => p.st === 'ok').length ?? 0;
  const total = postes?.filter((p) => p.st !== 'none').length ?? 0;
  const pct = total ? Math.round((reg / total) * 100) : 0;
  const stCls = postes?.some((p) => p.st === 'off') ? 'bad' : postes?.some((p) => p.st === 'fail') ? 'warn' : 'ok';
  const blf = useMemo(() => (postes ?? []).filter((p) => sel && p.lineId !== sel.lineId && p.st !== 'none').slice(0, 6), [postes, sel]);
  if (!me) return null;
  const T = TAB[tab];

  return (
    <div className={`cl scr cp-${c?.partner.id ?? ''}`} style={pview && c ? ({ ['--acc' as any]: c.partner.color } as React.CSSProperties) : undefined}>
      <nav className="rail" aria-label="Menu Wazo du client">
        <Link href="/" className="back"><ArrowLeft size={15} />Espace {c?.partner.name ?? ''}</Link>
        <div className="cid"><span className="mg2" style={{ background: c?.partner.color }}>{c?.partner.name.charAt(0) ?? '·'}</span><span><b>{c?.name ?? '…'}</b><small>{c?.city}</small></span></div>
        {GROUPS.map(([g, items]) => (
          <div key={g} style={{ display: 'contents' }}>
            <p className="rg">{g}</p>
            {items.map(([tid, l, I, ready]) => <button key={tid} className={`mi ${tab === tid ? 'on' : ''} ${ready ? '' : 'soon'}`} onClick={() => setTab(tid)}><I size={16} /><span>{l}</span></button>)}
          </div>))}
        <div className="palr"><span><Palette size={14} />Thème</span>
          <button className={`pa1 ${pal === 'amber' ? 'on' : ''}`} onClick={() => setPal('amber')} aria-label="Thème Ambre" />
          <button className={`pa2 ${pal === 'ruby' ? 'on' : ''}`} onClick={() => setPal('ruby')} aria-label="Thème Rubis" />
          <button className={`pa3 ${pal === 'lagoon' ? 'on' : ''}`} onClick={() => setPal('lagoon')} aria-label="Thème Lagon" />
        </div>
      </nav>

      <div className="cm">
        <div className="chd">
          <div>
            <div className="path">GC Développement <ChevronRight size={12} /> {c?.partner.name} <ChevronRight size={12} /> {c?.city}</div>
            <h1>{c?.name ?? (err || '…')}</h1>
            <div className="kpis">
              <div className={`ringk ${stCls}`}><svg width="44" height="44" viewBox="0 0 42 42" aria-hidden="true"><circle className="bg" cx="21" cy="21" r="17" fill="none" strokeWidth="5" /><circle className="fg" cx="21" cy="21" r="17" fill="none" strokeWidth="5" pathLength={100} strokeDasharray={`${pct} 100`} /></svg>
                <div style={{ display: 'flex', flexDirection: 'column' }}><small>Postes enregistrés</small><b>{postes ? `${reg} / ${total}` : '…'}</b></div></div>
              <div className="kp2 t-call"><small>Numéro principal</small><b className="mono">{c?.mainNumber ?? '-'}</b></div>
              <div className="kp2 t-user"><small>Utilisateurs</small><b>{users?.length ?? '…'}</b></div>
            </div>
          </div>
          <div className="cacts">
            <button className="btn internal" onClick={() => say('Liaison Synapse : prochain lot')}><ExternalLink size={16} />Synapse</button>
            <button className="pvt2" onClick={() => setPview(!pview)}><Eye size={15} />Vue partenaire</button>
            <ThemeToggle />
          </div>
        </div>
        {c?.internalNote && <div className="notei"><Lock size={16} /><b>Note interne GC</b>{c.internalNote}</div>}

        <div className="cb2">
          <div className="tab2" key={tab}>
            <div className="th3"><span className="ni big"><T.I size={19} /></span><h2>{T.l}</h2></div>

            {!T.ready && (
              <div className="node t-ext" style={{ maxWidth: 560 }}><span className="ni"><Clock size={17} /></span><span className="nt"><b>Écran pas encore branché sur Wazo</b><small>Il arrive dans un prochain lot. Les écrans branchés aujourd’hui : Postes, Utilisateurs, Journal des actions.</small></span></div>)}

            {tab === 'postes' && (<>
              {!postes && !err && <p className="loading"><span className="spin" style={{ display: 'inline-grid' }}><Loader2 size={16} /></span>Lecture de Wazo…</p>}
              {err && <p className="err">{err}</p>}
              {postes && postes.length === 0 && <p className="mute">Aucune ligne sur ce client pour l’instant.</p>}
              {postes && postes.length > 0 && (
                <div className="tree3">
                  <div className="node t-call root"><span className="ni"><Building2 size={17} /></span><span className="nt"><span className="pk">Client</span><b>{c?.name}</b><small>{reg} sur {total} postes enregistrés</small></span></div>
                  <div className="brs stg">
                    <div className="br3">
                      <div className="node t-route site"><span className="ni"><MapPin size={17} /></span><span className="nt"><span className="pk">Site</span><b>Site principal</b><small>{reg} / {total} enregistrés</small></span></div>
                      <div className="leaves">{postes.map((p) => (
                        <button key={p.lineId} className={`node leaf r-${p.st} ${sel?.lineId === p.lineId ? 'sel' : ''}`} onClick={() => setSel(p)}>
                          <span className={`dot ${p.st === 'none' ? '' : p.st}`} /><span className="mono lx">{p.ext}</span>
                          <span className="lw"><b>{p.who}</b><small>{p.model || p.detail}</small></span>
                          {(p.st === 'off' || p.st === 'fail') && <span className="flag"><AlertTriangle size={14} /></span>}
                        </button>))}</div>
                    </div>
                  </div>
                </div>)}
            </>)}

            {tab === 'users' && (
              <div className="pairs stg">{(users ?? []).map((u) => (
                <div className="hrow" key={u.uuid}>
                  <span className="node t-user uN"><span className={`av ${hueOf(u.name)}`}>{initials(u.name)}</span><span className="nt"><b>{u.name}</b><small>{u.email ?? 'Sans e-mail'}</small></span></span>
                  <span className="hw" />
                  <button className="node t-call pN" onClick={() => { const p = postes?.find((x) => u.lines.includes(x.ext)); if (p) { setTab('postes'); setSel(p); } }}>
                    <span className={`dot ${postes?.find((x) => u.lines.includes(x.ext))?.st ?? ''}`} /><span className="mono">{u.lines.join(', ') || 'Aucune ligne'}</span>
                    <small>{postes?.find((x) => u.lines.includes(x.ext))?.model}</small></button>
                </div>))}</div>)}

            {tab === 'jr' && (<>
              {logs && logs.length === 0 && <p className="mute">Aucune action sur ce client pour l’instant.</p>}
              <div className="tl stg">{(logs ?? []).map((l) => (
                <div className="tle" key={l.id}><span className={`av ${l.ok ? hueOf(l.actorName) : 'h0'}`}>{initials(l.actorName)}</span>
                  <div><b>{l.action}{l.target ? ` · ${l.target}` : ''}{l.ok ? '' : ' (échec)'}</b><small><span className="mono">{new Date(l.at).toLocaleString('fr-FR')}</span> · {l.actorName}</small></div></div>))}</div>
            </>)}
          </div>
        </div>
      </div>

      {sel && (<>
        <div className="scrim" onClick={() => setSel(null)} />
        <aside className="drawer" aria-label="Détail du poste">
          <div className="dwh"><div><span className="big">{sel.ext}</span><h3>{sel.who}</h3><span className="st" style={{ marginTop: 6 }}><span className={`dot ${sel.st}`} />{sel.detail}</span></div>
            <button className="ico" onClick={() => setSel(null)} aria-label="Fermer"><X size={18} /></button></div>
          {sel.deviceId ? (<>
            <button className="bigbtn" disabled={!!busy} onClick={() => act(sel, 'synchronize')}>{busy === 'synchronize' ? <span className="spin" style={{ display: 'inline-grid' }}><Loader2 size={17} /></span> : <RefreshCw size={17} />}Resynchroniser le poste</button>
            <button className="btn" disabled={!!busy} onClick={() => act(sel, 'autoprov')}>{busy === 'autoprov' ? <span className="spin" style={{ display: 'inline-grid' }}><Loader2 size={16} /></span> : <RotateCcw size={16} />}Remettre en autoprovision</button>
            <dl className="dl2"><dt>Modèle</dt><dd>{sel.model}</dd><dt>Adresse MAC</dt><dd className="mono">{sel.mac}</dd><dt>Adresse IP</dt><dd className="mono">{sel.ip ?? '-'}</dd><dt>Ligne</dt><dd className="mono">SIP {sel.ext}</dd></dl>
            {blf.length > 0 && <div><p className="mute" style={{ fontSize: 12.5, marginBottom: 8 }}>Touches de supervision (jamais vers le poste lui-même)</p>
              <div className="blfk stg">{blf.map((k) => <span className="bk" key={k.lineId}><span className={`av ${hueOf(k.who)}`}>{initials(k.who)}</span>{k.who}<span className={`dot ${k.st}`} /></span>)}</div></div>}
          </>) : <p className="mute">Aucun poste physique n’est associé à cette ligne.</p>}
          <p className="mute" style={{ fontSize: 12.5 }}>Chaque action est inscrite au journal avec ton nom et l’heure.</p>
        </aside></>)}
      <Toast text={toast} />
    </div>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AppRoot extra="sc-all br-gc"><ClientView id={id} /></AppRoot>;
}
