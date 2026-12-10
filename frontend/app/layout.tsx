import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Telora', description: 'Téléphonie Wazo opérée par GC Développement', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700;800&family=Fragment+Mono&display=swap" />
      </head>
      <body className="night">{children}</body>
    </html>
  );
}
