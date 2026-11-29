import type { Metadata } from 'next';
import { LandingScreen } from '../../src/screens/Screens';

export const metadata: Metadata = {
  title: 'Shramkart — Direct Hands for Indian Industry',
  description:
    'Direct Hands for Indian Industry. Zero Middlemen. 100% Fair Pay. Two-way blue and grey-collar workforce marketplace connecting manufacturing units with verified ITI technicians.',
  alternates: {
    canonical: '/',
  },
};

export default function HomePage() {
  return <LandingScreen />;
}
