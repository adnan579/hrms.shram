// HRSHRAM SaaS Subscription Plans, Seat Metering, 15% Shramkart Bundle Discount & 18% GST Invoice Calculator

export type HrmsPlanTier =
  | 'FREE_MICRO'
  | 'STARTER'
  | 'GROWTH'
  | 'ENTERPRISE';

export type PlanDefinition = {
  tier: HrmsPlanTier;
  label: string;
  tagline: string;
  includedSeats: number;
  baseMonthlyPaise: number;
  extraSeatMonthlyPaise: number;
  features: string[];
};

export const HRMS_PLAN_CATALOG: Record<HrmsPlanTier, PlanDefinition> = {
  FREE_MICRO: {
    tier: 'FREE_MICRO',
    label: 'Free Micro (PLG Forever-Free)',
    tagline: 'Up to 10 employees — replaces Khatabook & PagarBook',
    includedSeats: 10,
    baseMonthlyPaise: 0,
    extraSeatMonthlyPaise: 3_900, // ₹39
    features: [
      'Up to 10 active workers forever free',
      'QR & GPS Selfie Gate Kiosk with offline punch cache',
      'Advances Ledger & Basic Monthly Wage Sheet',
      '1-Click Shramkart Hired Worker Import',
    ],
  },
  STARTER: {
    tier: 'STARTER',
    label: 'Starter Factory',
    tagline: '25 workers included + ₹39/extra worker/month',
    includedSeats: 25,
    baseMonthlyPaise: 99_900, // ₹999
    extraSeatMonthlyPaise: 3_900, // ₹39
    features: [
      '25 active workers included',
      '2026 Indian Labour Code Auto-Payroll (EPF ₹25k, ESIC ₹21k, State PT/LWF)',
      'Bilingual (EN/HI) PDF Payslips with Tamper-Evident QR Code',
      'Multi-Site Geofence & Shift Rotations',
    ],
  },
  GROWTH: {
    tier: 'GROWTH',
    label: 'Growth Industrial',
    tagline: '40 workers included + ₹45/extra worker/month',
    includedSeats: 40,
    baseMonthlyPaise: 199_900, // ₹1,999
    extraSeatMonthlyPaise: 4_500, // ₹45
    features: [
      '40 active workers included',
      'EPFO ECR v2, ESIC CSV, OSH Form VIII & Tally Prime XML Exports',
      'Biometric Push Gateway (eSSL, ZKTeco, Matrix)',
      'Contractor Ledger, Sub-Vendor Compliance Hold & Form XII Register',
    ],
  },
  ENTERPRISE: {
    tier: 'ENTERPRISE',
    label: 'Enterprise Multi-Plant',
    tagline: '150 workers included + ₹55/extra worker/month',
    includedSeats: 150,
    baseMonthlyPaise: 799_900, // ₹7,999
    extraSeatMonthlyPaise: 5_500, // ₹55
    features: [
      '150 active workers included across unlimited plants',
      'Cloud KMS Key Rotation & Immutable Hash-Chained Audit Vault',
      'ERP Outbound Webhooks & Custom Statutory Rule Versioning',
      'Dedicated DPDP 2023 Compliance & Maker-Checker 2FA Controls',
    ],
  },
};

export type SeatInvoiceComputation = {
  planTier: HrmsPlanTier;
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

/**
 * Computes monthly subscription charges in integer paise with:
 * - Included seat threshold + per-extra-seat overage
 * - 15% Shramkart Bundle Discount if employer purchased hiring credits on Shramkart in last 30 days
 * - 18% GST
 */
export function calculateMonthlySubscriptionInvoice(input: {
  planTier: HrmsPlanTier;
  peakActiveSeats: number;
  hasActiveShramkartHiringCredits?: boolean;
}): SeatInvoiceComputation {
  const plan =
    HRMS_PLAN_CATALOG[input.planTier] ?? HRMS_PLAN_CATALOG.FREE_MICRO;
  const peakActiveSeats = Math.max(0, Math.floor(input.peakActiveSeats));
  const billableOverages = Math.max(0, peakActiveSeats - plan.includedSeats);

  // If on FREE_MICRO and <= 10 seats, charge is 0
  const baseAmountPaise = plan.baseMonthlyPaise;
  const overageAmountPaise =
    plan.tier === 'FREE_MICRO' && peakActiveSeats <= plan.includedSeats
      ? 0
      : billableOverages * plan.extraSeatMonthlyPaise;

  const grossBeforeDiscountPaise = baseAmountPaise + overageAmountPaise;
  const shramkartBundleDiscountApplied = Boolean(
    input.hasActiveShramkartHiringCredits && grossBeforeDiscountPaise > 0,
  );
  // 15% Shramkart Bundle Discount
  const bundleDiscountPaise = shramkartBundleDiscountApplied
    ? Math.round(grossBeforeDiscountPaise * 0.15)
    : 0;
  const netTaxablePaise = Math.max(
    0,
    grossBeforeDiscountPaise - bundleDiscountPaise,
  );
  // 18% GST
  const gstPaise = Math.round(netTaxablePaise * 0.18);
  const totalPayablePaise = netTaxablePaise + gstPaise;

  return {
    planTier: plan.tier,
    includedSeats: plan.includedSeats,
    peakActiveSeats,
    billableOverages,
    baseAmountPaise,
    overageAmountPaise,
    grossBeforeDiscountPaise,
    shramkartBundleDiscountApplied,
    bundleDiscountPaise,
    netTaxablePaise,
    gstPaise,
    totalPayablePaise,
  };
}
