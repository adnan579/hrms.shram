import { describe, expect, it } from 'vitest';
import {
  applyOshOvertimeRounding,
  calculateOvertimePaise,
  computeMonthlySlip,
  DEFAULT_2026_STATUTORY_RULES,
  evaluateQuarterlyOvertimeCap,
  evaluateWageFloor50Pct,
} from '../server/hrms/payroll-engine.ts';

describe('HRSHRAM 2026 Indian Labour Code Payroll Engine (Pure Integer Paise)', () => {
  it('Test 1 (50% Basic Wage Rule — Code on Wages 2019): flags warning and adds allowance excess above 50% back into deemed basic wages', () => {
    // Basic = ₹7,000 (700,000 paise), Allowances = ₹13,000 (1,300,000 paise), Gross = ₹20,000 (2,000,000 paise)
    const floorCheck = evaluateWageFloor50Pct({
      basicPaise: 700_000,
      daPaise: 0,
      hraPaise: 800_000,
      specialAllowancePaise: 500_000,
    });
    expect(floorCheck.fiftyPercentWageWarn).toBe(true);
    expect(floorCheck.deemedBasicAdditionPaise).toBe(300_000); // ₹3,000 excess over ₹10,000 (50% of ₹20,000)
    expect(floorCheck.minRequiredBasicPlusDaPaise).toBe(1_000_000); // ₹10,000 deemed basic wage

    const slip = computeMonthlySlip(
      {
        employeeId: 'emp-50pct',
        employeeCode: 'EMP-50',
        fullName: 'Sunita Jadhav',
        stateCode: 'MH',
        periodYear: 2026,
        periodMonth: 4,
        daysInMonth: 26,
        payableDays: 26,
        basicMonthlyPaise: 700_000,
        daMonthlyPaise: 0,
        hraMonthlyPaise: 800_000,
        specialAllowanceMonthlyPaise: 500_000,
        pfApplicable: true,
        esicApplicable: true,
        ptApplicable: true,
      },
      DEFAULT_2026_STATUTORY_RULES,
    );

    expect(slip.fiftyPercentWageWarn).toBe(true);
    expect(slip.deemedBasicWagesPaise).toBe(1_000_000);
    // EPF 12% must be computed on deemedBasicWagesPaise (₹10,000 -> ₹1,200 = 120,000 paise)
    expect(slip.epfEmployeePaise).toBe(120_000);
  });

  it('Test 2 (OSH Code 2020 2x Overtime & Fraction Rounding): rounds 15-30m to 30m, >30m to 60m, and pays 2x regular hourly rate', () => {
    expect(applyOshOvertimeRounding(12)).toBe(0);
    expect(applyOshOvertimeRounding(20)).toBe(30);
    expect(applyOshOvertimeRounding(45)).toBe(60);
    expect(applyOshOvertimeRounding(78)).toBe(90); // 1h 18m -> 1h 30m

    // Regular wage = ₹20,800 / month over 26 days * 8 hours = ₹100 / hour (10,000 paise / hr)
    // 2x OT rate = ₹200 / hour (20,000 paise / hr)
    // Raw punches: [12m (0m), 20m (30m), 45m (60m)] => total 90 rounded OT minutes = 1.5 hours => ₹300 (30,000 paise)
    const totalRoundedMins =
      applyOshOvertimeRounding(12) +
      applyOshOvertimeRounding(20) +
      applyOshOvertimeRounding(45);
    expect(totalRoundedMins).toBe(90);
    const otPayPaise = calculateOvertimePaise(2_080_000, 0, totalRoundedMins);
    expect(otPayPaise).toBe(30_000);

    // Quarterly cap check (125 hours = 7,500 minutes default for MH)
    const capOk = evaluateQuarterlyOvertimeCap(7200, 'MH');
    expect(capOk.exceeded100Pct).toBe(false);
    expect(capOk.warning80Pct).toBe(true);
    const capExceeded = evaluateQuarterlyOvertimeCap(7580, 'MH');
    expect(capExceeded.exceeded100Pct).toBe(true);
  });

  it('Test 3 (50% Statutory Deduction Cap — Code on Wages Sec 18): clamps advance recovery so total deductions never exceed 50% of gross earnings', () => {
    // Gross = ₹18,000 (1,800,000 paise) -> Max total deductions = ₹9,000 (900,000 paise)
    // Requested advance recovery = ₹12,000 (1,200,000 paise)
    const slip = computeMonthlySlip(
      {
        employeeId: 'emp-cap',
        employeeCode: 'EMP-CAP',
        fullName: 'Rameshwar Yadav',
        stateCode: 'MH',
        periodYear: 2026,
        periodMonth: 4,
        daysInMonth: 26,
        payableDays: 26,
        basicMonthlyPaise: 1_200_000,
        daMonthlyPaise: 0,
        hraMonthlyPaise: 600_000,
        specialAllowanceMonthlyPaise: 0,
        pfApplicable: true,
        esicApplicable: true,
        ptApplicable: true,
        requestedAdvanceRecoveryPaise: 1_200_000,
      },
      DEFAULT_2026_STATUTORY_RULES,
    );

    expect(slip.grossEarningsPaise).toBe(1_800_000);
    expect(slip.totalDeductionsPaise).toBeLessThanOrEqual(900_000);
    expect(slip.totalDeductionsPaise).toBe(900_000);
    expect(slip.deductionCapClamped).toBe(true);
    expect(slip.advanceRecoveryPaise + slip.carryForwardAdvancePaise).toBe(
      1_200_000,
    );
    expect(slip.carryForwardAdvancePaise).toBeGreaterThan(0);
    expect(slip.netPayPaise).toBe(900_000);
  });

  it('Test 4 (EPF ₹25,000 Wage Ceiling & ESIC ₹21,000 Cutoff): caps EPF at ₹25,000 and disables ESIC above ₹21,000 gross', () => {
    // High earner: Basic = ₹30,000 (3,000,000 paise), HRA = ₹10,000 (1,000,000 paise), Gross = ₹40,000
    const highSlip = computeMonthlySlip(
      {
        employeeId: 'emp-high',
        employeeCode: 'EMP-HIGH',
        fullName: 'Rajesh Patil',
        stateCode: 'GJ',
        periodYear: 2026,
        periodMonth: 4,
        daysInMonth: 26,
        payableDays: 26,
        basicMonthlyPaise: 3_000_000,
        daMonthlyPaise: 0,
        hraMonthlyPaise: 1_000_000,
        specialAllowanceMonthlyPaise: 0,
        pfApplicable: true,
        esicApplicable: true,
        ptApplicable: true,
      },
      DEFAULT_2026_STATUTORY_RULES,
    );

    // EPF capped at ₹25,000 (2,500,000 paise) * 12% = ₹3,000 (300,000 paise)
    expect(highSlip.epfEmployeePaise).toBe(300_000);
    // EPS 8.33% of ₹25,000 rounded to nearest rupee = ₹2,083 (208,300 paise); EPF Employer diff = ₹917 (91,700 paise)
    expect(highSlip.epsEmployerPaise).toBe(208_300);
    expect(highSlip.epfEmployerPaise).toBe(91_700);
    // Gross ₹40,000 > ₹21,000 ESIC cutoff => ESIC = 0
    expect(highSlip.esicEmployeePaise).toBe(0);
    expect(highSlip.esicEmployerPaise).toBe(0);

    // Covered ESIC earner: Basic = ₹12,000, HRA = ₹6,000, Gross = ₹18,000 (<= ₹21,000)
    const esicSlip = computeMonthlySlip(
      {
        employeeId: 'emp-esic',
        employeeCode: 'EMP-ESIC',
        fullName: 'Vikramjit Chauhan',
        stateCode: 'GJ',
        periodYear: 2026,
        periodMonth: 4,
        daysInMonth: 26,
        payableDays: 26,
        basicMonthlyPaise: 1_200_000,
        daMonthlyPaise: 0,
        hraMonthlyPaise: 600_000,
        specialAllowanceMonthlyPaise: 0,
        pfApplicable: true,
        esicApplicable: true,
        ptApplicable: true,
      },
      DEFAULT_2026_STATUTORY_RULES,
    );

    // ESIC Employee = 0.75% of ₹18,000 = ₹135 (13,500 paise)
    // ESIC Employer = 3.25% of ₹18,000 = ₹585 (58,500 paise)
    expect(esicSlip.esicEmployeePaise).toBe(13_500);
    expect(esicSlip.esicEmployerPaise).toBe(58_500);
  });
});
