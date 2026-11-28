import type { MonthlySlipOutput, StateCode } from './payroll-engine.ts';

export type EpfoEcrSlipRow = MonthlySlipOutput & {
  uan?: string | null;
  ncpDays?: number;
};

export type EsicChallanSlipRow = MonthlySlipOutput & {
  esicIpNumber?: string | null;
  lastWorkingDay?: string | null;
};

export type NeftBankRow = MonthlySlipOutput & {
  bankAccountNumber?: string;
  bankIfsc?: string;
};

function paiseToWholeRupees(paise: number): number {
  return Math.round(paise / 100);
}

function paiseToDecimalRupees(paise: number): string {
  return (paise / 100).toFixed(2);
}

function sanitizeCsvCell(raw: string): string {
  const cleaned = raw.replace(/[,;\r\n]+/g, ' ').trim();
  if (/^[=+\-@\t]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

/**
 * 1. EPFO ECR v2 Text Generator (`#~#` delimited format per EPFO Unified Portal spec)
 * Columns (11 fields):
 * UAN#~#Member Name#~#Gross Wages#~#EPF Wages#~#EPS Wages#~#EDLI Wages#~#EPF Contrib Remitted#~#EPS Contrib Remitted#~#EPF EPS Diff Remitted#~#NCP Days#~#Refund of Advances
 */
export function generateEpfoEcr(slips: EpfoEcrSlipRow[]): string {
  const lines: string[] = [];
  for (const slip of slips) {
    if (slip.epfEmployeePaise <= 0 && slip.epfWagesCappedPaise <= 0) {
      continue;
    }
    const uan = (slip.uan || '100000000000').replace(/[^0-9]/g, '').slice(0, 12);
    const name = slip.fullName.replace(/#/g, ' ').trim();
    const grossRupees = paiseToWholeRupees(slip.grossEarningsPaise);
    const epfWagesRupees = paiseToWholeRupees(slip.epfWagesCappedPaise);
    const epsWagesRupees = epfWagesRupees;
    const edliWagesRupees = epfWagesRupees;
    const eeEpfRupees = paiseToWholeRupees(slip.epfEmployeePaise);
    const erEpsRupees = paiseToWholeRupees(slip.epsEmployerPaise);
    const erEpfDiffRupees = paiseToWholeRupees(slip.epfEmployerPaise);
    const ncpDays =
      slip.ncpDays !== undefined
        ? slip.ncpDays
        : Math.max(0, Math.round(slip.daysInMonth - slip.payableDays));
    const refundOfAdvances = 0;

    lines.push(
      [
        uan,
        name,
        grossRupees,
        epfWagesRupees,
        epsWagesRupees,
        edliWagesRupees,
        eeEpfRupees,
        erEpsRupees,
        erEpfDiffRupees,
        ncpDays,
        refundOfAdvances,
      ].join('#~#'),
    );
  }
  return lines.join('\n');
}

/**
 * 2. ESIC Monthly Contribution Return CSV
 * Columns: IP Number, IP Name, No of Days for which wages paid, Total Monthly Wages, Reason Code for Zero workings days, Last Working Day
 */
export function generateEsicChallan(slips: EsicChallanSlipRow[]): string {
  const header =
    'IP Number,IP Name,No of Days,Total Monthly Wages,Employee Contribution (0.75%),Employer Contribution (3.25%),Reason Code,Last Working Day';
  const rows: string[] = [header];
  for (const slip of slips) {
    if (slip.esicEmployeePaise <= 0 && slip.esicEmployerPaise <= 0) {
      continue;
    }
    const ipNo = sanitizeCsvCell(slip.esicIpNumber || '3100000000');
    const name = sanitizeCsvCell(slip.fullName);
    const paidDays = Math.round(slip.payableDays);
    const grossRupees = paiseToWholeRupees(slip.grossEarningsPaise);
    const eeRupees = paiseToWholeRupees(slip.esicEmployeePaise);
    const erRupees = paiseToWholeRupees(slip.esicEmployerPaise);
    const reasonCode = paidDays === 0 ? '1' : '0';
    const lwd = sanitizeCsvCell(slip.lastWorkingDay || '');
    rows.push(
      `${ipNo},${name},${paidDays},${grossRupees},${eeRupees},${erRupees},${reasonCode},${lwd}`,
    );
  }
  return rows.join('\n');
}

/**
 * 3. State-wise Professional Tax (PT) & Labour Welfare Fund (LWF) Return Summary CSV
 */
export function generatePtLwfSummary(
  slips: MonthlySlipOutput[],
  stateCode?: StateCode,
): string {
  const filtered = stateCode
    ? slips.filter(
        (s) => s.stateCode.toUpperCase() === stateCode.toUpperCase(),
      )
    : slips;
  const header =
    'Employee Code,Employee Name,State,Gross Wages (INR),PT Deducted (INR),LWF Employee (INR),LWF Employer (INR)';
  const rows: string[] = [header];
  for (const s of filtered) {
    rows.push(
      [
        sanitizeCsvCell(s.employeeCode),
        sanitizeCsvCell(s.fullName),
        s.stateCode.toUpperCase(),
        paiseToDecimalRupees(s.grossEarningsPaise),
        paiseToDecimalRupees(s.ptPaise),
        paiseToDecimalRupees(s.lwfEmployeePaise),
        paiseToDecimalRupees(s.lwfEmployerPaise),
      ].join(','),
    );
  }
  return rows.join('\n');
}

/**
 * 4. OSH Code 2020 Form VIII Overtime Register & Wage Register CSV
 */
export function generateForm8Register(slips: MonthlySlipOutput[]): string {
  const header =
    'Sr No,Employee Code,Employee Name,State,Period,Payable Days,Basic+DA Earned (INR),Ordinary Hourly Rate (INR),Overtime Hours,Overtime Rate (2x INR/hr),Overtime Earnings (INR),Gross Wages (INR),Total Deductions (INR),Net Wages Paid (INR)';
  const rows: string[] = [header];
  slips.forEach((s, idx) => {
    const basicPlusDaPaise = s.basicEarnedPaise + s.daEarnedPaise;
    const ordinaryHourlyRupees = basicPlusDaPaise / 100 / (26 * 8);
    const otHours = (s.overtimeMinutes / 60).toFixed(2);
    const otHourlyRupees = (ordinaryHourlyRupees * 2).toFixed(2);
    rows.push(
      [
        idx + 1,
        sanitizeCsvCell(s.employeeCode),
        sanitizeCsvCell(s.fullName),
        s.stateCode,
        `${s.periodYear}-${String(s.periodMonth).padStart(2, '0')}`,
        s.payableDays,
        paiseToDecimalRupees(basicPlusDaPaise),
        ordinaryHourlyRupees.toFixed(2),
        otHours,
        otHourlyRupees,
        paiseToDecimalRupees(s.overtimePayPaise),
        paiseToDecimalRupees(s.grossEarningsPaise),
        paiseToDecimalRupees(s.totalDeductionsPaise),
        paiseToDecimalRupees(s.netPayPaise),
      ].join(','),
    );
  });
  return rows.join('\n');
}

/**
 * 5. Tally Prime XML Payroll Journal Voucher Generator
 * Produces a balanced Dr/Cr `<ENVELOPE>` XML journal voucher.
 * In Tally XML:
 * - Debit entries have `ISDEEMEDPOSITIVE = Yes` and negative AMOUNT (`-1234.00`)
 * - Credit entries have `ISDEEMEDPOSITIVE = No` and positive AMOUNT (`1234.00`)
 * Total Debits === Total Credits in paise.
 */
export function generateTallyXml(
  run: { periodYear: number; periodMonth: number; id?: string },
  slips: MonthlySlipOutput[],
  companyName = 'HRSHRAM Industrial Pvt Ltd',
): string {
  let totalBasicDaPaise = 0;
  let totalHraSpecialPaise = 0;
  let totalOvertimeNightPaise = 0;
  let totalEmployerEpfEpsPaise = 0;
  let totalEmployerEsicPaise = 0;
  let totalEmployerLwfPaise = 0;

  let totalEpfPayablePaise = 0;
  let totalEsicPayablePaise = 0;
  let totalPtPayablePaise = 0;
  let totalLwfPayablePaise = 0;
  let totalTdsPayablePaise = 0;
  let totalAdvanceRecoveryPaise = 0;
  let totalNetSalaryPayablePaise = 0;

  for (const s of slips) {
    totalBasicDaPaise += s.basicEarnedPaise + s.daEarnedPaise;
    totalHraSpecialPaise += s.hraEarnedPaise + s.specialAllowancePaise;
    totalOvertimeNightPaise += s.overtimePayPaise + s.nightAllowancePaise;

    const erEpfEps = s.epfEmployerPaise + s.epsEmployerPaise;
    totalEmployerEpfEpsPaise += erEpfEps;
    totalEmployerEsicPaise += s.esicEmployerPaise;
    totalEmployerLwfPaise += s.lwfEmployerPaise;

    totalEpfPayablePaise += s.epfEmployeePaise + erEpfEps;
    totalEsicPayablePaise += s.esicEmployeePaise + s.esicEmployerPaise;
    totalPtPayablePaise += s.ptPaise;
    totalLwfPayablePaise += s.lwfEmployeePaise + s.lwfEmployerPaise;
    totalTdsPayablePaise += s.tdsPaise;
    totalAdvanceRecoveryPaise += s.advanceRecoveryPaise;
    totalNetSalaryPayablePaise += s.netPayPaise;
  }

  const periodStr = `${run.periodYear}${String(run.periodMonth).padStart(2, '0')}28`;

  const debits: Array<{ ledger: string; paise: number }> = [
    { ledger: 'Basic & DA Wages Expense', paise: totalBasicDaPaise },
    { ledger: 'HRA & Allowances Expense', paise: totalHraSpecialPaise },
    {
      ledger: 'Overtime & Shift Allowance Expense',
      paise: totalOvertimeNightPaise,
    },
    {
      ledger: 'Employer EPF & EPS Contribution',
      paise: totalEmployerEpfEpsPaise,
    },
    { ledger: 'Employer ESIC Contribution', paise: totalEmployerEsicPaise },
    { ledger: 'Employer LWF Contribution', paise: totalEmployerLwfPaise },
  ].filter((d) => d.paise > 0);

  const credits: Array<{ ledger: string; paise: number }> = [
    { ledger: 'EPF & EPS Payable', paise: totalEpfPayablePaise },
    { ledger: 'ESIC Payable', paise: totalEsicPayablePaise },
    { ledger: 'Professional Tax Payable', paise: totalPtPayablePaise },
    { ledger: 'LWF Payable', paise: totalLwfPayablePaise },
    { ledger: 'TDS on Salary Payable', paise: totalTdsPayablePaise },
    { ledger: 'Staff Advance Recovery', paise: totalAdvanceRecoveryPaise },
    { ledger: 'Salary & Wages Payable', paise: totalNetSalaryPayablePaise },
  ].filter((c) => c.paise > 0);

  const debitEntriesXml = debits
    .map(
      (d) => `          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${escapeXml(d.ledger)}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${paiseToDecimalRupees(d.paise)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>`,
    )
    .join('\n');

  const creditEntriesXml = credits
    .map(
      (c) => `          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${escapeXml(c.ledger)}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${paiseToDecimalRupees(c.paise)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Journal" ACTION="Create">
            <DATE>${periodStr}</DATE>
            <VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>
            <NARRATION>HRSHRAM Payroll Provision for ${run.periodYear}-${String(run.periodMonth).padStart(2, '0')}</NARRATION>
${debitEntriesXml}
${creditEntriesXml}
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * 6. Bulk NEFT / IMPS Bank Payout CSV (HDFC / ICICI Corporate CMS format)
 */
export function generateBulkNeftCsv(
  slips: NeftBankRow[],
  bankFormat: 'HDFC' | 'ICICI' | 'GENERIC' = 'GENERIC',
): string {
  const header =
    bankFormat === 'HDFC'
      ? 'Transaction_Type,Beneficiary_Code,Beneficiary_Account_Number,Instrument_Amount,Beneficiary_Name,IFSC_Code,Narration'
      : 'Employee_Code,Beneficiary_Name,Account_Number,IFSC_Code,Amount_INR,Payment_Mode,Narration';
  const rows: string[] = [header];
  for (const s of slips) {
    if (s.netPayPaise <= 0) continue;
    const acct = sanitizeCsvCell(s.bankAccountNumber || 'XXXX0000');
    const ifsc = sanitizeCsvCell(s.bankIfsc || 'HDFC0000001');
    const amount = paiseToDecimalRupees(s.netPayPaise);
    const empCode = sanitizeCsvCell(s.employeeCode);
    const fullName = sanitizeCsvCell(s.fullName);
    const narration = `SAL-${s.periodYear}${String(s.periodMonth).padStart(2, '0')}-${empCode}`;
    if (bankFormat === 'HDFC') {
      rows.push(
        `N,${empCode},${acct},${amount},${fullName},${ifsc},${narration}`,
      );
    } else {
      rows.push(
        `${empCode},${fullName},${acct},${ifsc},${amount},NEFT,${narration}`,
      );
    }
  }
  return rows.join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
