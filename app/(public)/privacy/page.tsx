import type { Metadata } from 'next';
import { LandingScreen, LegalLauncher } from '../../../src/screens/Screens';

export const metadata: Metadata = {
  title: 'Privacy Notice (DPDP Act 2023) | Shramkart',
  description:
    'Shramkart Digital Personal Data Protection Act (DPDP 2023) privacy notice, worker consent rights, data export, erasure, and grievance redressal.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyRoute() {
  return (
    <>
      <LandingScreen />
      <LegalLauncher tab="privacy" />
    </>
  );
}
