'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Mark } from '@/components/Mark';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);
  const [caps, setCaps] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const r = await api<{ next: 'setup' | 'code' }>('/auth/login', { method: 'POST', body: { email, password: pwd } });
      router.push(`/securite?mode=${r.next}`);
    } catch (e: any) {
      setErr(e.status === 429 ? 'Trop de tentatives, réessaie dans une minute.' : e.message);
      setShake((n) => n + 1); setBusy(false);
    }
  }

  return (
    <div className="lg scr">
      <div className="brandp">
        <div className="mono2">GC</div>
        <div><h1>Espace<br />GC Développement</h1><p>La téléphonie de tous les clients des partenaires.</p></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: .85, position: 'relative' }}><Mark size={16} />Telora</div>
      </div>
      <div className="lr">
        <h2>Connexion</h2>
        <form key={shake} className={shake ? 'shake' : ''} onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label className="fl">Adresse e-mail<input className="in" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="fl">Mot de passe
            <span style={{ position: 'relative', display: 'block' }}>
              <input className="in" style={{ paddingRight: 46 }} type={show ? 'text' : 'password'} autoComplete="current-password" required value={pwd}
                onChange={(e) => setPwd(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} />
              <button type="button" className="ico" style={{ position: 'absolute', right: 5, top: 5 }} onClick={() => setShow(!show)} aria-label="Afficher ou masquer le mot de passe">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
          </label>
          {caps && <p className="hint" style={{ color: 'var(--warn)' }}>Verr. Maj est activé.</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <button className="go" type="submit" disabled={busy}>{busy ? <><Loader2 size={18} className="spin" />Vérification</> : 'Se connecter'}</button>
        </form>
        <p className="hint">Après le mot de passe, un code à 6 chiffres de ton application d’authentification est demandé.</p>
      </div>
    </div>
  );
}
