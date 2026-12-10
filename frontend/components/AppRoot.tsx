'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Pal = 'amber' | 'ruby' | 'lagoon';
interface Theme { night: boolean; pal: Pal; pview: boolean; setNight: (v: boolean) => void; setPal: (p: Pal) => void; setPview: (v: boolean) => void }
const Ctx = createContext<Theme | null>(null);
export const useTheme = () => useContext(Ctx)!;

function read<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }
function write(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } }

// Racine visuelle : reprend la classe `.app` de la maquette (thème, palette,
// vue partenaire). Les préférences restent dans le navigateur de chacun.
export function AppRoot({ children, extra = '' }: { children: React.ReactNode; extra?: string }) {
  const [night, setN] = useState(true);
  const [pal, setP] = useState<Pal>('amber');
  const [pview, setPview] = useState(false);
  useEffect(() => { setN(read('telora.night', true)); setP(read('telora.pal', 'amber')); }, []);
  const setNight = (v: boolean) => { setN(v); write('telora.night', v); };
  const setPal = (p: Pal) => { setP(p); write('telora.pal', p); };
  return (
    <Ctx.Provider value={{ night, pal, pview, setNight, setPal, setPview }}>
      <div className={`app pal-${pal} ${night ? 'night' : 'day'} ${pview ? 'pview' : ''} ${extra}`}>{children}</div>
    </Ctx.Provider>
  );
}

export function ThemeToggle() {
  const { night, setNight } = useTheme();
  return (
    <button className="ico tgl" onClick={() => setNight(!night)} aria-label="Basculer entre jour et nuit">
      <Sun size={18} className="sun" /><Moon size={18} className="moon" />
    </button>
  );
}

export function Toast({ text }: { text: string }) {
  return text ? <div className="toast ta" role="status">{text}</div> : null;
}
