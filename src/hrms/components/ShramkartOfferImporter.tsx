'use client';

import {
  ArrowRight,
  Award,
  CheckCircle2,
  DownloadCloud,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatInrFromPaise, hrmsFetch } from './HrmsContext';

type ImportableOffer = {
  offerId: string;
  workerId: string;
  workerName: string;
  workerPhone: string;
  trade: string;
  ncvtCertified: boolean;
  monthlyGrossRupees: number;
  status: string;
};

export function ShramkartOfferImporter({
  onImported,
}: {
  onImported?: () => void;
}) {
  const [offers, setOffers] = useState<ImportableOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadOffers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await hrmsFetch<{ offers: ImportableOffer[] }>(
        '/api/hrms/employees/import-offer',
      );
      setOffers(data.offers || []);
    } catch {
      setOffers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const handleImport = async (offer: ImportableOffer) => {
    try {
      setImportingId(offer.offerId);
      setMessage(null);
      const res = await hrmsFetch<{
        ok: boolean;
        employee: {
          employeeCode: string;
          fullName: string;
          grossMonthlyPaise: number;
        };
      }>('/api/hrms/employees/import-offer', {
        method: 'POST',
        body: JSON.stringify(offer),
      });
      setMessage(
        `Imported ${res.employee.fullName} as ${res.employee.employeeCode} (${formatInrFromPaise(res.employee.grossMonthlyPaise)}/mo with 55% Basic Wage compliance).`,
      );
      onImported?.();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <DownloadCloud className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">
              1-Click Shramkart Accepted Offer Bridge
            </h3>
            <span className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
              Zero Re-Entry
            </span>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Convert hired ITI/NCVT workers from Shramkart Marketplace directly
            into active HRSHRAM employees with 2026 Code on Wages 55% Basic
            salary structure.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            handleImport({
              offerId: `shramkart-instant-${Date.now()}`,
              workerId: 'w-instant',
              workerName: 'ganesh dattatray more'.replace(/\b\w/g, (c) =>
                c.toUpperCase(),
              ),
              workerPhone: '9823088123',
              trade: 'NCVT Fitter & CNC Setter',
              ncvtCertified: true,
              monthlyGrossRupees: 20500,
              status: 'Accepted',
            })
          }
          disabled={Boolean(importingId)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Instant Import Sample Hired Candidate
        </button>
      </div>

      {message && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {loading ? (
        <p className="mt-4 text-xs text-[#94A3B8]">
          Scanning Shramkart accepted digital offers...
        </p>
      ) : offers.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {offers.slice(0, 6).map((offer) => (
            <div
              key={offer.offerId}
              className="flex flex-col justify-between rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-xs text-white">
                    {offer.workerName}
                  </span>
                  {offer.ncvtCertified && (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                      <Award className="h-3 w-3" />
                      NCVT
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#94A3B8]">{offer.trade}</p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Offered Gross:</span>
                  <span className="font-mono font-semibold tabular-nums text-amber-300">
                    ₹{offer.monthlyGrossRupees.toLocaleString('en-IN')}/mo
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleImport(offer)}
                disabled={importingId === offer.offerId}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {importingId === offer.offerId
                  ? 'Importing to Payroll...'
                  : '1-Click Import to HRSHRAM'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
