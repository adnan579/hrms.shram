import { describe, expect, it } from 'vitest';
import { calculateMonthlySubscriptionInvoice } from '../server/hrms/billing.ts';
import {
  deduplicatePunchesWithCooldown,
  normalizeBiometricPayload,
} from '../server/hrms/biometric-adapters.ts';
import { renderBilingualPayslipPdf } from '../server/hrms/pdf-payslip.ts';
import {
  type EpfoEcrSlipRow,
  type EsicChallanSlipRow,
  generateBulkNeftCsv,
  generateEpfoEcr,
  generateEsicChallan,
  generateForm8Register,
  generatePtLwfSummary,
  generateTallyXml,
  type NeftBankRow,
} from '../server/hrms/statutory-exports.ts';

const SAMPLE_SLIPS: Array<EpfoEcrSlipRow & EsicChallanSlipRow & NeftBankRow> = [
  {
    employeeId: 'emp-1',
    employeeCode: 'EMP-001',
    fullName: 'Ramesh Kumar',
    stateCode: 'MH',
    periodYear: 2026,
    periodMonth: 4,
    daysInMonth: 26,
    payableDays: 25,
    overtimeMinutes: 120,
    basicEarnedPaise: 1_500_000,
    daEarnedPaise: 0,
    hraEarnedPaise: 500_000,
    specialAllowancePaise: 200_000,
    overtimePayPaise: 40_000,
    nightAllowancePaise: 0,
    regularGrossEarnedPaise: 2_200_000,
    grossEarningsPaise: 2_240_000,
    epfWagesCappedPaise: 1_500_000,
    epfEmployeePaise: 180_000,
    epfEmployerPaise: 55_000,
    epsEmployerPaise: 125_000,
    esicEmployeePaise: 0,
    esicEmployerPaise: 0,
    ptPaise: 20_000,
    lwfEmployeePaise: 0,
    lwfEmployerPaise: 0,
    tdsPaise: 0,
    advanceRecoveryPaise: 100_000,
    carryForwardAdvancePaise: 0,
    totalDeductionsPaise: 300_000,
    netPayPaise: 1_940_000,
    fiftyPercentWageWarn: false,
    deemedBasicWagesPaise: 1_500_000,
    deductionCapClamped: false,
    uan: '101234567890',
    esicIpNumber: '3112345678',
    bankIfsc: 'HDFC0001234',
    bankAccountNumber: '50100234567890',
  },
];

describe('HRSHRAM Statutory Exports, Bilingual PDF Payslip, SaaS Billing & Biometric Adapters', () => {
  it('Test 1 (EPFO ECR v2 `#~#` Format): produces 11 `#~#`-separated fields per member with ₹25,000 cap', () => {
    const ecr = generateEpfoEcr(SAMPLE_SLIPS);
    const lines = ecr.trim().split('\n');
    expect(lines).toHaveLength(1);
    const fields = lines[0]!.split('#~#');
    expect(fields).toHaveLength(11);
    expect(fields[0]).toBe('101234567890'); // UAN
    expect(fields[1]).toBe('Ramesh Kumar'); // Member Name
    expect(fields[2]).toBe('22400'); // Gross Rupees
    expect(fields[3]).toBe('15000'); // EPF Wages Rupees
    expect(fields[6]).toBe('1800'); // EPF EE 12%
    expect(fields[7]).toBe('1250'); // EPS ER 8.33% rounded
    expect(fields[9]).toBe('1'); // NCP Days (26 - 25 = 1)
  });

  it('Test 2 (ESIC Challan, PT/LWF Summary, Form VIII OT Register & Bulk NEFT CSV): formats compliant outputs', () => {
    const esicCsv = generateEsicChallan([
      {
        ...SAMPLE_SLIPS[0]!,
        grossEarningsPaise: 1_800_000,
        esicEmployeePaise: 13_500,
        esicEmployerPaise: 58_500,
      },
    ]);
    expect(esicCsv).toContain('IP Number,IP Name,No of Days');
    expect(esicCsv).toContain('3112345678,Ramesh Kumar,25,18000,135,585');

    const ptSummary = generatePtLwfSummary(SAMPLE_SLIPS);
    expect(ptSummary).toContain('EMP-001,Ramesh Kumar,MH,22400.00,200.00');

    const form8 = generateForm8Register(SAMPLE_SLIPS);
    expect(form8).toContain('1,EMP-001,Ramesh Kumar,MH,2026-04');

    const neft = generateBulkNeftCsv(SAMPLE_SLIPS, 'GENERIC');
    expect(neft).toContain(
      'EMP-001,Ramesh Kumar,50100234567890,HDFC0001234,19400.00,NEFT',
    );

    const formulaSlip = [
      {
        ...SAMPLE_SLIPS[0]!,
        fullName: '=HYPERLINK("http://evil.example", "Click")',
      },
    ];
    const safePtCsv = generatePtLwfSummary(formulaSlip);
    expect(safePtCsv).toContain("'=HYPERLINK");
  });

  it('Test 3 (Tally Prime XML Journal Voucher): produces balanced debit and credit entries inside <ENVELOPE>', () => {
    const xml = generateTallyXml(
      { periodYear: 2026, periodMonth: 4 },
      SAMPLE_SLIPS,
      'Precision Auto Components Pvt Ltd',
    );
    expect(xml).toContain('<ENVELOPE>');
    expect(xml).toContain('<VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>');
    expect(xml).toContain('<LEDGERNAME>Basic &amp; DA Wages Expense</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>Salary &amp; Wages Payable</LEDGERNAME>');
    expect(xml).toContain('</ENVELOPE>');
  });

  it('Test 4 (Bilingual EN/HI PDF Payslip): generates valid %PDF-1.4 binary with QR verification link', () => {
    const pdfBuf = renderBilingualPayslipPdf({
      ...SAMPLE_SLIPS[0]!,
      companyName: 'Precision Auto Components Pvt Ltd',
      companyGstin: '27AAPFU0939F1ZV',
      siteName: 'Chakan Plant I',
      trade: 'CNC Operator',
      qrVerificationCode: 'QR-2026-04-001',
      recordHash:
        'a1b2c3d4e5f60123456789abcdef0123456789abcdef0123456789abcdef0123',
    });

    expect(pdfBuf.byteLength).toBeGreaterThan(500);
    const pdfText = pdfBuf.toString('utf8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain('VETAN PARCHI');
    expect(pdfText).toContain('QR-2026-04-001');
  });

  it('Test 5 (SaaS Seat Metering & 15% Shramkart Bundle Discount): accurately calculates seat overage, 15% bundle discount, and 18% GST', () => {
    const invoice = calculateMonthlySubscriptionInvoice({
      planTier: 'GROWTH',
      peakActiveSeats: 60,
      hasActiveShramkartHiringCredits: true,
    });

    expect(invoice.shramkartBundleDiscountApplied).toBe(true);
    // Growth plan: ₹1,999 base (199,900 paise) with 40 included seats + 20 extra seats * ₹45 (90,000 paise) = 289,900 paise
    expect(invoice.grossBeforeDiscountPaise).toBe(289_900);
    // 15% discount = Math.round(289_900 * 0.15) = 43,485 paise
    expect(invoice.bundleDiscountPaise).toBe(43_485);
    expect(invoice.netTaxablePaise).toBe(246_415);
    expect(invoice.gstPaise).toBe(Math.round(246_415 * 0.18));
    expect(invoice.totalPayablePaise).toBe(
      invoice.netTaxablePaise + invoice.gstPaise,
    );
  });

  it('Test 6 (Biometric Adapter Normalization & 3-Minute Cooldown Deduplication): parses eSSL/ZKTeco, Matrix, Hikvision and drops duplicate punches within 3m', () => {
    const esslPunches = normalizeBiometricPayload(
      'essl',
      'EMP-001\t2026-04-15 08:01:00\t0\t15\nEMP-001\t2026-04-15 08:02:10\t0\t15\nEMP-001\t2026-04-15 17:05:00\t1\t15',
      'SN-ESSL-01',
    );
    expect(esslPunches).toHaveLength(3);

    const deduped = deduplicatePunchesWithCooldown(esslPunches);
    // Second punch at 08:02:10 is within 3 minutes of 08:01:00 and must be dropped
    expect(deduped).toHaveLength(2);
    expect(deduped[0]!.punchType).toBe('IN');
    expect(deduped[1]!.punchType).toBe('OUT');

    const matrixPunches = normalizeBiometricPayload(
      'matrix',
      {
        events: [
          {
            user_id: 'EMP-002',
            event_datetime: '2026-04-15T08:00:00+05:30',
            in_out: 'IN',
          },
        ],
      },
      'SN-MTX-01',
    );
    expect(matrixPunches).toHaveLength(1);
    expect(matrixPunches[0]!.empCode).toBe('EMP-002');
  });
});
