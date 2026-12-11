import { Symbol } from './Brand';
// Marque Telora (symbole monochrome), utilisée en petit dans l'interface.
export function Mark({ size = 22 }: { size?: number }) { return <Symbol size={size} mono />; }
