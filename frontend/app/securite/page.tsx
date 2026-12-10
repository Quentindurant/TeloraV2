'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';

function Inner() {
  const router = useRouter();
  const mode = useSearchParams().get('mode') === 'setup' ? 'setup' : 'code';
  const [qr, setQr] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'setup') api('/auth/totp/setup', { method: 'POST', body: {} }).then(setQr).catch((e) => setErr(e.message));
  }, [mode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('/auth/totp/verify', { method: 'POST', body: { code } }); router.push('/'); }
    catch (e: any) { setErr(e.status === 401 && e.message === 'Unauthorized' ? 'Session expirée, reconnecte-toi.' : e.message); setBusy(false); setCode(''); }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <form className="scr" onSubmit={submit} style={{ width: 'min(420px,100%)', background: 'var(--sf)', border: '1px solid var(--line)', borderRadius: 18, padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="nb"><ShieldCheck size={20} /></div>
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>{mode === 'setup' ? 'Active la double authentification' : 'Code de sécurité'}</h2>
        {mode === 'setup' && (qr
          ? <><p className="hint">Scanne ce QR code avec Google Authenticator, Microsoft Authenticator ou 2FAS, puis saisis le code affiché.</p><img className="qr" src={qr.qr} alt="QR code de double authentification" width={220} height={220} /><p className="hint">Saisie manuelle : <span className="mono">{qr.secret}</span></p></>
          : !err && <Loader2 className="spin" />)}
        {mode === 'code' && <p className="hint">Ouvre ton application d’authentification et saisis le code à 6 chiffres.</p>}
        <input className="in code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="Code à 6 chiffres" />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="go" disabled={busy || code.length !== 6}>{busy ? <Loader2 size={18} className="spin" /> : 'Valider'}</button>
      </form>
    </div>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
