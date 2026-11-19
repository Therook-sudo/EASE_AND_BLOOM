import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProviders } from '../components/providers/AppProviders';

export const metadata: Metadata = {
  title: "Ease & Bloom: Women's Wellness Community",
  description: "A mindful, safe community web app for women's mental and physical health.",
  manifest: '/manifest.json',
  metadataBase: new URL('https://app.easeandbloom.org'),
  openGraph: {
    title: "Ease & Bloom: Women's Wellness Community",
    description: "A mindful, safe community web app for women's mental and physical health.",
    url: 'https://app.easeandbloom.org',
    siteName: 'Ease & Bloom',
    images: [
      {
        url: '/icons/icon-512x512.png',
        width: 512,
        height: 512,
        alt: 'Ease & Bloom Community',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: "Ease & Bloom: Women's Wellness Community",
    description: "A mindful, safe community web app for women's mental and physical health.",
    images: ['/icons/icon-512x512.png'],
  },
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
  viewportFit: 'cover',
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
