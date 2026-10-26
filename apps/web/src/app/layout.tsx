import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProviders } from '../components/providers/AppProviders';

export const metadata: Metadata = {
  title: "Ease & Bloom — Women's Wellness Sanctuary",
  description: "A mindful, safe community web app for women's mental and physical health.",
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Ease & Bloom',
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F5',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bloom-bg text-bloom-text dark:bg-bloom-dark dark:text-bloom-darkText antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
