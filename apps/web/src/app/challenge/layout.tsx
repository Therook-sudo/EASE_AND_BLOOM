import { Bricolage_Grotesque, Instrument_Sans } from 'next/font/google';

// Fonts from the December Challenge design in Figma, loaded for this page only
const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  // Variable font: weight 800 and the 96pt optical size come from the page styles
  axes: ['opsz'],
  variable: '--font-challenge-heading',
  display: 'swap',
});
const instrument = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-challenge-body',
  display: 'swap',
});

export default function ChallengeLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${bricolage.variable} ${instrument.variable}`}>{children}</div>;
}
