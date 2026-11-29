import type { Metadata } from 'next';
import { LandingScreen, LegalLauncher } from '../../../src/screens/Screens';

export const metadata: Metadata = {
  title: 'Terms of Use | Shramkart',
  description:
    'Shramkart Terms & Conditions of Use for workers and GSTIN-verified manufacturing employers.',
  alternates: {
    canonical: '/terms',
  },
};

export default function TermsRoute() {
  return (
    <>
      <LandingScreen />
      <LegalLauncher tab="terms" />
    </>
  );
}
