import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/layout/AppProviders';
import { APP_NAME, APP_TAGLINE, APP_HERO_SUBHEADING } from '@/lib/constants';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: `${APP_NAME} — ${APP_TAGLINE}`,
    template: `%s · ${APP_NAME}`,
  },
  description: APP_HERO_SUBHEADING,
  keywords: [
    'financial terminal',
    'market intelligence',
    'portfolio tracker',
    'stock screener',
    'market data',
    'trading simulator',
    'financial analysis',
  ],
  authors: [{ name: 'FinSphere Pro' }],
  openGraph: {
    type: 'website',
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description: APP_HERO_SUBHEADING,
    siteName: APP_NAME,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description: APP_HERO_SUBHEADING,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#060709' },
    { media: '(prefers-color-scheme: light)', color: '#eef0f4' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

/**
 * Applied before first paint so the terminal never flashes the wrong theme.
 * Reads the persisted zustand slice directly — cheap and synchronous.
 */
const THEME_BOOTSTRAP = `
(function(){try{
  var raw = localStorage.getItem('finsphere.ui');
  var theme = 'dark';
  if (raw) { var parsed = JSON.parse(raw); theme = (parsed && parsed.state && parsed.state.theme) || 'dark'; }
  var root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  if (theme === 'light') root.classList.add('light');
}catch(e){}})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[999] focus:rounded focus:bg-[var(--accent)] focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-black"
        >
          Skip to main content
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
