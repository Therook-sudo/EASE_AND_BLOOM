import type { Metadata } from 'next';

// The link carries a secret: never send it to other sites, and keep it out of search engines
export const metadata: Metadata = {
  title: 'Choose a new password · Ease & Bloom',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
