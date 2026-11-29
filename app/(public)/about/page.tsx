import type { Metadata } from 'next';
import { AboutScreen } from '../../../src/screens/Screens';

export const metadata: Metadata = {
  title: 'About Shramkart — Direct Hands for Indian Industry',
  description:
    'Learn how Shramkart connects GSTIN-verified Indian factories directly with skilled ITI technicians and workers with zero middlemen and 100% fair pay.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutRoute() {
  return <AboutScreen />;
}
