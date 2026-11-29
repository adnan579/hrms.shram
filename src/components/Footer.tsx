import React from 'react';
import { CONTACT } from '../config/contact';
import { UserRole, Language } from '../types';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { makeT } from '../data/translations';

interface Props {
  currentLang: Language;
  onSelectRole: (role: UserRole) => void;
  onOpenCalculator: () => void;
  onOpenReport: () => void;
  onOpenNcvtSearch: () => void;
  onOpenLegalModal: (tab?: 'privacy' | 'terms') => void;
  onOpenAuthModal: (
    tab: 'worker' | 'employer',
    mode: 'login' | 'register'
  ) => void;
}

export const Footer: React.FC<Props> = ({
  currentLang,
  onSelectRole,
  onOpenCalculator,
  onOpenReport,
  onOpenNcvtSearch,
  onOpenLegalModal,
  onOpenAuthModal,
}) => {
  const t = makeT(currentLang);
  const supportEmail = CONTACT.email || 'grievance@shramkart.com';
  const supportHelpline = CONTACT.helpline || '+91-1800-120-7472';
  const supportTelHref = `tel:${supportHelpline.replace(/[^+\d]/g, '')}`;

  return (
    <footer className="bg-slate-950 text-slate-400 text-xs border-t border-slate-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3 md:col-span-2">
            <BrandLogo tone="dark" showTagline />
            <p className="text-slate-400 text-xs leading-relaxed max-w-md">
              Direct Hands for Indian Industry. Connecting skilled ITI technicians, machine operators, and factory helpers directly with verified manufacturing plants across India.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-slate-300 font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>100% Free for Workers · Direct Factory Payroll</span>
              </span>
            </div>
          </div>

          {/* Platform Navigation */}
          <div className="space-y-2">
            <h2 className="text-slate-200 font-bold uppercase tracking-wider text-[11px]">
              For Workers & Employers
            </h2>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectRole('about');
                  }}
                  className="hover:text-white transition-colors text-left"
                >
                  {t('navAbout')}
                </a>
              </li>
              <li>
                <a
                  href="/jobs"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectRole('worker');
                  }}
                  className="hover:text-white transition-colors text-left"
                >
                  Browse Jobs Feed
                </a>
              </li>
              <li>
                <a
                  href="/employers"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectRole('employer');
                  }}
                  className="hover:text-white transition-colors text-left"
                >
                  For Employers & Factories
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('worker', 'register')}
                  className="hover:text-white transition-colors text-left"
                >
                  Register as Worker
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('employer', 'register')}
                  className="hover:text-white transition-colors text-left"
                >
                  Register as Employer
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenCalculator}
                  className="hover:text-white transition-colors text-left"
                >
                  Take-Home Salary Calculator
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenNcvtSearch}
                  className="hover:text-white transition-colors text-left"
                >
                  Workers with checked ITI certificates
                </button>
              </li>
            </ul>
          </div>

          {/* Legal & Support */}
          <div id="contact" className="space-y-2">
            <h2 className="text-slate-200 font-bold uppercase tracking-wider text-[11px]">
              Legal, Contact & Worker Support
            </h2>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegalModal('privacy');
                  }}
                  className="text-slate-300 hover:text-white font-semibold transition-colors text-left"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegalModal('terms');
                  }}
                  className="text-slate-300 hover:text-white font-semibold transition-colors text-left"
                >
                  Terms & Conditions of Use
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-slate-300 hover:text-white font-semibold transition-colors text-left"
                >
                  Contact & Grievance Officer
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenReport}
                  className="text-red-400 hover:text-red-300 font-semibold transition-colors text-left"
                >
                  Report Unfair Fee Demand
                </button>
              </li>
              <li>
                <span className="text-slate-400">
                  Grievance Email:{' '}
                  <a
                    href={`mailto:${supportEmail}`}
                    className="text-slate-300 hover:text-white underline underline-offset-2"
                  >
                    {supportEmail}
                  </a>
                </span>
              </li>
              <li>
                <span className="text-slate-400 tabular-nums">
                  Helpline:{' '}
                  <a
                    href={supportTelHref}
                    className="text-slate-300 hover:text-white underline underline-offset-2"
                  >
                    {supportHelpline}
                  </a>
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-400 text-[11px]">
          <div>
            © {new Date().getFullYear()} Shramkart India. All rights reserved.
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/about"
              className="hover:text-slate-300 transition-colors"
            >
              About
            </a>
            <span>·</span>
            <a
              href="/privacy"
              className="hover:text-slate-300 transition-colors"
            >
              Privacy Policy
            </a>
            <span>·</span>
            <a
              href="/terms"
              className="hover:text-slate-300 transition-colors"
            >
              Terms & Conditions
            </a>
            <span>·</span>
            <a
              href={`mailto:${supportEmail}`}
              className="hover:text-slate-300 transition-colors"
            >
              Contact
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
