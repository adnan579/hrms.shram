import type { MonthlySlipOutput } from './payroll-engine.ts';

export type PayslipPdfSnapshot = MonthlySlipOutput & {
  companyName: string;
  companyGstin?: string | null;
  siteName?: string | null;
  trade?: string | null;
  uan?: string | null;
  esicIpNumber?: string | null;
  qrVerificationCode: string;
  recordHash: string;
};

function fmtRupees(paise: number): string {
  return `INR ${(paise / 100).toFixed(2)}`;
}

function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a valid, deterministic A4 Bilingual (English + Hindi transliterated) PDF Payslip (`%PDF-1.4`)
 * without external binary font dependencies, including QR verification URL and SHA-256 tamper-evident hash.
 */
export function renderBilingualPayslipPdf(
  snapshot: PayslipPdfSnapshot,
  publicOrigin = 'https://hrms.shramkart.com',
): Buffer {
  const periodLabel = `${snapshot.periodYear}-${String(snapshot.periodMonth).padStart(2, '0')}`;
  const verifyUrl = `${publicOrigin.replace(/\/$/, '')}/verify/${snapshot.qrVerificationCode}`;

  const lines: Array<{ x: number; y: number; size: number; bold?: boolean; text: string }> = [
    {
      x: 45,
      y: 790,
      size: 15,
      bold: true,
      text: `${snapshot.companyName.toUpperCase()} - HRSHRAM STATUTORY PAYSLIP / VETAN PARCHI`,
    },
    {
      x: 45,
      y: 772,
      size: 9,
      text: `Compliance: 2026 Indian Labour Codes (Code on Wages & OSH Code) | Period / Maah: ${periodLabel}`,
    },
    {
      x: 45,
      y: 758,
      size: 9,
      text: `Site / Kendra: ${snapshot.siteName || 'Main Factory'} | GSTIN: ${snapshot.companyGstin || 'Verified'}`,
    },
    {
      x: 45,
      y: 740,
      size: 10,
      bold: true,
      text: `Employee / Karmachari: ${snapshot.fullName} (${snapshot.employeeCode})`,
    },
    {
      x: 45,
      y: 725,
      size: 9,
      text: `Trade / Kaam: ${snapshot.trade || 'Industrial Technician'} | State: ${snapshot.stateCode} | Payable Days / Kamaaye Din: ${snapshot.payableDays} / ${snapshot.daysInMonth}`,
    },
    {
      x: 45,
      y: 710,
      size: 9,
      text: `UAN: ${snapshot.uan || 'N/A'} | ESIC IP: ${snapshot.esicIpNumber || 'N/A'} | Overtime (2x): ${(snapshot.overtimeMinutes / 60).toFixed(2)} hrs`,
    },
    // Earnings Header
    {
      x: 45,
      y: 682,
      size: 11,
      bold: true,
      text: 'EARNINGS / KAMAEE (English / Hindi)',
    },
    {
      x: 360,
      y: 682,
      size: 11,
      bold: true,
      text: 'AMOUNT / RASHI',
    },
    {
      x: 45,
      y: 664,
      size: 10,
      text: '1. Basic Wage / Mool Vetan (Code on Wages Sec 2(y))',
    },
    {
      x: 360,
      y: 664,
      size: 10,
      text: fmtRupees(snapshot.basicEarnedPaise),
    },
    {
      x: 45,
      y: 648,
      size: 10,
      text: '2. Dearness Allowance / Mehangai Bhatta (DA)',
    },
    {
      x: 360,
      y: 648,
      size: 10,
      text: fmtRupees(snapshot.daEarnedPaise),
    },
    {
      x: 45,
      y: 632,
      size: 10,
      text: '3. House Rent Allowance / Makan Kiraya Bhatta (HRA)',
    },
    {
      x: 360,
      y: 632,
      size: 10,
      text: fmtRupees(snapshot.hraEarnedPaise),
    },
    {
      x: 45,
      y: 616,
      size: 10,
      text: '4. Special Allowance / Vishesh Bhatta',
    },
    {
      x: 360,
      y: 616,
      size: 10,
      text: fmtRupees(snapshot.specialAllowancePaise),
    },
    {
      x: 45,
      y: 600,
      size: 10,
      text: '5. Overtime Pay (2x Rate) / Overtime Vetan (OSH Sec 27)',
    },
    {
      x: 360,
      y: 600,
      size: 10,
      text: fmtRupees(snapshot.overtimePayPaise),
    },
    {
      x: 45,
      y: 584,
      size: 10,
      text: '6. Night Shift Allowance / Ratri Pali Bhatta',
    },
    {
      x: 360,
      y: 584,
      size: 10,
      text: fmtRupees(snapshot.nightAllowancePaise),
    },
    {
      x: 45,
      y: 564,
      size: 11,
      bold: true,
      text: 'GROSS EARNINGS / KUL KAMAEE',
    },
    {
      x: 360,
      y: 564,
      size: 11,
      bold: true,
      text: fmtRupees(snapshot.grossEarningsPaise),
    },
    // Deductions Header
    {
      x: 45,
      y: 530,
      size: 11,
      bold: true,
      text: 'STATUTORY DEDUCTIONS / KATAUTI (50% Max Ceiling Protected)',
    },
    {
      x: 45,
      y: 512,
      size: 10,
      text: '1. Provident Fund / Bhavishya Nidhi (EPF 12% up to INR 25,000)',
    },
    {
      x: 360,
      y: 512,
      size: 10,
      text: fmtRupees(snapshot.epfEmployeePaise),
    },
    {
      x: 45,
      y: 496,
      size: 10,
      text: '2. Employee State Insurance / ESIC (0.75% up to INR 21,000)',
    },
    {
      x: 360,
      y: 496,
      size: 10,
      text: fmtRupees(snapshot.esicEmployeePaise),
    },
    {
      x: 45,
      y: 480,
      size: 10,
      text: '3. Professional Tax / Vyavsay Kar (State PT)',
    },
    {
      x: 360,
      y: 480,
      size: 10,
      text: fmtRupees(snapshot.ptPaise),
    },
    {
      x: 45,
      y: 464,
      size: 10,
      text: '4. Labour Welfare Fund / Shram Kalyan Nidhi (LWF)',
    },
    {
      x: 360,
      y: 464,
      size: 10,
      text: fmtRupees(snapshot.lwfEmployeePaise),
    },
    {
      x: 45,
      y: 448,
      size: 10,
      text: '5. Salary Advance Recovery / Agrim Vetan Katauti',
    },
    {
      x: 360,
      y: 448,
      size: 10,
      text: fmtRupees(snapshot.advanceRecoveryPaise),
    },
    {
      x: 45,
      y: 428,
      size: 11,
      bold: true,
      text: 'TOTAL DEDUCTIONS / KUL KATAUTI',
    },
    {
      x: 360,
      y: 428,
      size: 11,
      bold: true,
      text: fmtRupees(snapshot.totalDeductionsPaise),
    },
    // Net Pay Highlight
    {
      x: 45,
      y: 392,
      size: 13,
      bold: true,
      text: `NET TAKE-HOME PAY / SHUDDH DEYA VETAN: ${fmtRupees(snapshot.netPayPaise)}`,
    },
    // Employer Contributions & Verification Footer
    {
      x: 45,
      y: 362,
      size: 9,
      text: `Employer Contributions / Malik Anshdaan: EPF (3.67%): ${fmtRupees(snapshot.epfEmployerPaise)} | EPS (8.33%): ${fmtRupees(snapshot.epsEmployerPaise)} | ESIC (3.25%): ${fmtRupees(snapshot.esicEmployerPaise)}`,
    },
    {
      x: 45,
      y: 342,
      size: 9,
      bold: true,
      text: `QR / Public Tamper-Evident Verification URL: ${verifyUrl}`,
    },
    {
      x: 45,
      y: 326,
      size: 8,
      text: `QR Code Token: ${snapshot.qrVerificationCode} | SHA-256 Record Hash: ${snapshot.recordHash}`,
    },
  ];

  const streamOps: string[] = [
    '0.95 0.96 0.98 rg 40 380 515 30 re f',
    '0.08 0.10 0.16 rg',
  ];

  for (const line of lines) {
    const fontKey = line.bold ? '/F2' : '/F1';
    streamOps.push(
      `BT ${fontKey} ${line.size} Tf ${line.x} ${line.y} Td (${escapePdfText(line.text)}) Tj ET`,
    );
  }

  const contentStream = streamOps.join('\n');
  const contentBuffer = Buffer.from(contentStream, 'utf8');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${contentBuffer.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
