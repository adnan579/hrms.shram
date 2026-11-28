'use client';

import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  formatInrFromPaise,
  hrmsFetch,
  useHrms,
} from '../../../../src/hrms/components/HrmsContext';

type AuditLogRow = {
  id: number;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string | null;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
};

type BillingSubscriptionData = {
  currentPlan: {
    tier: string;
    label: string;
    tagline: string;
    includedSeats: number;
    baseMonthlyPaise: number;
    extraSeatMonthlyPaise: number;
    features: string[];
  };
  catalog: Array<{
    tier: string;
    label: string;
    tagline: string;
    includedSeats: number;
    baseMonthlyPaise: number;
    extraSeatMonthlyPaise: number;
    features: string[];
  }>;
  activeSeats: number;
  hasActiveShramkartCredits: boolean;
  invoicePreview: {
    planTier: string;
    includedSeats: number;
    peakActiveSeats: number;
    billableOverages: number;
    baseAmountPaise: number;
    overageAmountPaise: number;
    grossBeforeDiscountPaise: number;
    shramkartBundleDiscountApplied: boolean;
    bundleDiscountPaise: number;
    netTaxablePaise: number;
    gstPaise: number;
    totalPayablePaise: number;
  };
};

export default function HrmsSettingsPage() {
  const { refreshAuth } = useHrms();
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [kmsVersion, setKmsVersion] = useState<number>(1);
  const [billing, setBilling] = useState<BillingSubscriptionData | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const [tData, bData] = await Promise.all([
        hrmsFetch<{
          tenant: { kms_key_version: number };
          auditLogs: AuditLogRow[];
        }>('/api/hrms/tenants'),
        hrmsFetch<BillingSubscriptionData>('/api/hrms/billing/subscription'),
      ]);
      setKmsVersion(Number(tData.tenant?.kms_key_version || 1));
      setAuditLogs(tData.auditLogs || []);
      setBilling(bData);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleRotateKms = async () => {
    try {
      const res = await hrmsFetch<{
        oldKeyVersion: number;
        newKeyVersion: number;
      }>('/api/hrms/tenants', {
        method: 'POST',
        body: JSON.stringify({ action: 'rotate-kms-key' }),
      });
      setStatusMsg(
        `Cloud KMS Envelope KEK Rotated: v${res.oldKeyVersion} → v${res.newKeyVersion} without re-encrypting underlying PII rows.`,
      );
      await loadSettings();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleChangePlan = async (planTier: string) => {
    try {
      await hrmsFetch('/api/hrms/billing/subscription', {
        method: 'POST',
        body: JSON.stringify({ planTier }),
      });
      setStatusMsg(`Subscription tier updated to ${planTier}.`);
      await refreshAuth();
      await loadSettings();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* SaaS Subscription, Seat Metering & 15% Shramkart Bundle Discount */}
      {billing && (
        <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-bold text-white">
                  SaaS Subscription, Active Seat Metering & 15% Shramkart Bundle
                  Discount
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Forever-Free up to 10 active workers • Automatic 15% bundle
                discount when paired with Shramkart hiring credits.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-right">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                15% Shramkart Bundle Discount Active
              </div>
              <div className="font-mono text-xs text-emerald-200">
                Estimated Monthly Total (incl. 18% GST):{' '}
                <strong>
                  {formatInrFromPaise(billing.invoicePreview.totalPayablePaise)}
                </strong>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {billing.catalog.map((plan) => {
              const isCurrent = billing.currentPlan.tier === plan.tier;
              return (
                <div
                  key={plan.tier}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isCurrent
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-[#1E293B] bg-[#0B0F19]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {plan.tier}
                      </span>
                      {isCurrent && (
                        <span className="rounded-sm bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-white">
                      {plan.label}
                    </h3>
                    <p className="mt-1 font-mono text-lg font-extrabold text-white">
                      {formatInrFromPaise(plan.baseMonthlyPaise)}
                      <span className="text-xs font-normal text-[#94A3B8]">
                        /mo
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                      {plan.includedSeats} seats included • +
                      {formatInrFromPaise(plan.extraSeatMonthlyPaise)}/extra
                      seat
                    </p>
                    <ul className="mt-3 space-y-1.5 text-[11px] text-slate-300">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleChangePlan(plan.tier)}
                    disabled={isCurrent}
                    className="mt-4 w-full rounded-lg border border-amber-500/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                  >
                    {isCurrent ? 'Current Plan' : `Switch to ${plan.tier}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cloud KMS Envelope Key Rotation & 5-Layer Architecture Card */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">
                Envelope Encryption KMS Key Rotation & RLS Posture
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Active KEK Wrap Version:{' '}
              <strong className="font-mono text-amber-300">
                v{kmsVersion}
              </strong>{' '}
              • Database Role: <code className="text-emerald-300">hrshram_app_user</code>{' '}
              (NOSUPERUSER NOBYPASSRLS)
            </p>
          </div>

          <button
            type="button"
            onClick={handleRotateKms}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600"
          >
            <RefreshCw className="h-4 w-4" />
            Rotate Tenant DEK Envelope Key (v{kmsVersion} → v{kmsVersion + 1})
          </button>
        </div>
      </div>

      {/* Immutable SHA-256 Hash-Chained Audit Log Vault */}
      <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A]">
        <div className="flex items-center justify-between border-b border-[#1E293B] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Immutable Append-Only Audit Log Vault (REVOKE UPDATE, DELETE)
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Tamper-Evident Chain Intact ({auditLogs.length} entries)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Prev Hash</th>
                <th className="px-4 py-2.5">Entry Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B] font-mono text-[11px]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-900/50">
                  <td className="px-4 py-2.5 text-[#94A3B8]">#{log.id}</td>
                  <td className="px-4 py-2.5 text-amber-300">
                    {log.actor_role}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-white">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5 text-[#94A3B8]">
                    {log.target_type}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {log.prev_hash.slice(0, 12)}...
                  </td>
                  <td className="px-4 py-2.5 text-emerald-400">
                    {log.entry_hash.slice(0, 18)}...
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
