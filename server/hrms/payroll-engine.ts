// Pure deterministic 2026 Indian Labour Code Payroll Engine (Zero DB side-effects, integer paise)

export type StateCode =
  | 'MH'
  | 'GJ'
  | 'KA'
  | 'TN'
  | 'UP'
  | 'HR'
  | 'DL'
  | 'WB'
  | 'RJ'
  | 'MP'
  | string;

export type PtLwfSlab = {
  stateCode: StateCode;
  minGrossPaise: number;
  maxGrossPaise: number | null;
  ptMonthlyPaise: number;
  ptFebruaryPaise: number | null;
  lwfEmployeePaise: number;
  lwfEmployerPaise: number;
  lwfMonths: number[];
};

export type StatutoryRuleSet = {
  ruleVersion: string;
  epfWageCeilingPaise: number; // default 2_500_000 (₹25,000)
  epfEmployeeBps: number; // default 1200 (12.00%)
  epfEmployerEpfBps: number; // default 367 (3.67%)
  epfEmployerEpsBps: number; // default 833 (8.33%)
  esicWageCeilingPaise: number; // default 2_100_000 (₹21,000)
  esicEmployeeBps: number; // default 75 (0.75%)
  esicEmployerBps: number; // default 325 (3.25%)
  codeOnWagesMinBasicBps: number; // default 5000 (50.00%)
  maxTotalDeductionBps: number; // default 5000 (50.00%)
  otMultiplierBps: number; // default 20000 (2.0x)
  slabs: PtLwfSlab[];
};

export const DEFAULT_2026_STATUTORY_SLABS: PtLwfSlab[] = [
  // Maharashtra (MH): <=7,500: 0; 7,501-10,000: ₹175; >10,000: ₹200 (₹300 in Feb). LWF: Jun(6), Dec(12) ₹25 emp / ₹75 empr
  {
    stateCode: 'MH',
    minGrossPaise: 0,
    maxGrossPaise: 750_000,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: 0,
    lwfEmployeePaise: 2_500,
    lwfEmployerPaise: 7_500,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'MH',
    minGrossPaise: 750_001,
    maxGrossPaise: 1_000_000,
    ptMonthlyPaise: 17_500,
    ptFebruaryPaise: 17_500,
    lwfEmployeePaise: 2_500,
    lwfEmployerPaise: 7_500,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'MH',
    minGrossPaise: 1_000_001,
    maxGrossPaise: null,
    ptMonthlyPaise: 20_000,
    ptFebruaryPaise: 30_000,
    lwfEmployeePaise: 2_500,
    lwfEmployerPaise: 7_500,
    lwfMonths: [6, 12],
  },
  // Gujarat (GJ): <=12,000: 0; >12,000: ₹200. LWF: Jun(6), Dec(12) ₹6 emp / ₹12 empr
  {
    stateCode: 'GJ',
    minGrossPaise: 0,
    maxGrossPaise: 1_200_000,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 600,
    lwfEmployerPaise: 1_200,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'GJ',
    minGrossPaise: 1_200_001,
    maxGrossPaise: null,
    ptMonthlyPaise: 20_000,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 600,
    lwfEmployerPaise: 1_200,
    lwfMonths: [6, 12],
  },
  // Karnataka (KA): <25,000: 0; >=25,000: ₹200. LWF: Dec(12) ₹20 emp / ₹40 empr
  {
    stateCode: 'KA',
    minGrossPaise: 0,
    maxGrossPaise: 2_499_999,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 2_000,
    lwfEmployerPaise: 4_000,
    lwfMonths: [12],
  },
  {
    stateCode: 'KA',
    minGrossPaise: 2_500_000,
    maxGrossPaise: null,
    ptMonthlyPaise: 20_000,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 2_000,
    lwfEmployerPaise: 4_000,
    lwfMonths: [12],
  },
  // Tamil Nadu (TN): Monthly equivalent >12,500: ₹208
  {
    stateCode: 'TN',
    minGrossPaise: 0,
    maxGrossPaise: 1_250_000,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 1_000,
    lwfEmployerPaise: 2_000,
    lwfMonths: [12],
  },
  {
    stateCode: 'TN',
    minGrossPaise: 1_250_001,
    maxGrossPaise: null,
    ptMonthlyPaise: 20_800,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 1_000,
    lwfEmployerPaise: 2_000,
    lwfMonths: [12],
  },
  // Haryana (HR): No PT; LWF monthly ₹31 emp / ₹62 empr
  {
    stateCode: 'HR',
    minGrossPaise: 0,
    maxGrossPaise: null,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 3_100,
    lwfEmployerPaise: 6_200,
    lwfMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },
  // Uttar Pradesh (UP), Delhi (DL), Rajasthan (RJ): No PT
  {
    stateCode: 'UP',
    minGrossPaise: 0,
    maxGrossPaise: null,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 0,
    lwfEmployerPaise: 0,
    lwfMonths: [],
  },
  {
    stateCode: 'DL',
    minGrossPaise: 0,
    maxGrossPaise: null,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 75,
    lwfEmployerPaise: 225,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'RJ',
    minGrossPaise: 0,
    maxGrossPaise: null,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 0,
    lwfEmployerPaise: 0,
    lwfMonths: [],
  },
  // West Bengal (WB): >10,000: ₹110; >15,000: ₹130; >25,000: ₹150; >40,000: ₹200
  {
    stateCode: 'WB',
    minGrossPaise: 0,
    maxGrossPaise: 1_000_000,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 300,
    lwfEmployerPaise: 1_500,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'WB',
    minGrossPaise: 1_000_001,
    maxGrossPaise: 1_500_000,
    ptMonthlyPaise: 11_000,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 300,
    lwfEmployerPaise: 1_500,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'WB',
    minGrossPaise: 1_500_001,
    maxGrossPaise: null,
    ptMonthlyPaise: 15_000,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 300,
    lwfEmployerPaise: 1_500,
    lwfMonths: [6, 12],
  },
  // Madhya Pradesh (MP): >18,750: ₹208
  {
    stateCode: 'MP',
    minGrossPaise: 0,
    maxGrossPaise: 1_875_000,
    ptMonthlyPaise: 0,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 1_000,
    lwfEmployerPaise: 3_000,
    lwfMonths: [6, 12],
  },
  {
    stateCode: 'MP',
    minGrossPaise: 1_875_001,
    maxGrossPaise: null,
    ptMonthlyPaise: 20_800,
    ptFebruaryPaise: null,
    lwfEmployeePaise: 1_000,
    lwfEmployerPaise: 3_000,
    lwfMonths: [6, 12],
  },
];

export const DEFAULT_2026_STATUTORY_RULES: StatutoryRuleSet = {
  ruleVersion: '2026.1',
  epfWageCeilingPaise: 2_500_000, // ₹25,000
  epfEmployeeBps: 1200, // 12%
  epfEmployerEpfBps: 367, // 3.67%
  epfEmployerEpsBps: 833, // 8.33%
  esicWageCeilingPaise: 2_100_000, // ₹21,000
  esicEmployeeBps: 75, // 0.75%
  esicEmployerBps: 325, // 3.25%
  codeOnWagesMinBasicBps: 5000, // 50%
  maxTotalDeductionBps: 5000, // 50%
  otMultiplierBps: 20000, // 2.0x
  slabs: DEFAULT_2026_STATUTORY_SLABS,
};

/**
 * OSH Code 2020 Overtime Fraction Rounding:
 * - < 15 minutes beyond full hour -> 0 minutes
 * - 15 to 30 minutes -> 30 minutes
 * - > 30 minutes -> 60 minutes (1 full hour)
 */
export function applyOshOvertimeRounding(rawOtMinutes: number): number {
  if (rawOtMinutes <= 0) return 0;
  const fullHours = Math.floor(rawOtMinutes / 60);
  const rem = rawOtMinutes % 60;
  let roundedRem = 0;
  if (rem >= 15 && rem <= 30) {
    roundedRem = 30;
  } else if (rem > 30) {
    roundedRem = 60;
  }
  return fullHours * 60 + roundedRem;
}

/**
 * Evaluates quarterly overtime cap under OSH Code 2020:
 * Central limit: 144 hours (8640 mins) per quarter; MH/GJ state default: 125 hours (7500 mins).
 */
export function evaluateQuarterlyOvertimeCap(
  cumulativeQuarterOtMinutes: number,
  stateCode: StateCode = 'MH',
  customCapHours?: number,
): {
  capMinutes: number;
  usedMinutes: number;
  utilizationPct: number;
  warning80Pct: boolean;
  exceeded100Pct: boolean;
} {
  const defaultCapHours =
    customCapHours ?? (stateCode === 'MH' || stateCode === 'GJ' ? 125 : 144);
  const capMinutes = defaultCapHours * 60;
  const usedMinutes = Math.max(0, cumulativeQuarterOtMinutes);
  const utilizationPct =
    capMinutes > 0 ? Math.round((usedMinutes / capMinutes) * 1000) / 10 : 0;
  return {
    capMinutes,
    usedMinutes,
    utilizationPct,
    warning80Pct: usedMinutes >= Math.floor(capMinutes * 0.8),
    exceeded100Pct: usedMinutes > capMinutes,
  };
}

/**
 * OSH Code 2020 Sec 27: Overtime is strictly 2x the ordinary rate of wages ((Basic + DA) / (26 * 8)).
 */
export function calculateOvertimePaise(
  basicPaise: number,
  daPaise: number,
  roundedOtMinutes: number,
  daysInFactoryMonth = 26,
  hoursInDay = 8,
  multiplier = 2,
): number {
  if (roundedOtMinutes <= 0) return 0;
  const ordinaryHourlyRatePaise =
    (basicPaise + daPaise) / (daysInFactoryMonth * hoursInDay);
  const otHours = roundedOtMinutes / 60;
  return Math.round(ordinaryHourlyRatePaise * multiplier * otHours);
}

/**
 * Code on Wages 2019 50% Basic Wage Floor Check & Auto-Restructuring Advisor
 */
export function evaluateWageFloor50Pct(input: {
  basicPaise: number;
  daPaise: number;
  hraPaise: number;
  specialAllowancePaise: number;
}): {
  regularGrossPaise: number;
  basicPlusDaPaise: number;
  minRequiredBasicPlusDaPaise: number;
  deemedBasicAdditionPaise: number;
  fiftyPercentWageWarn: boolean;
  recommendedBasicPaise: number;
  recommendedSpecialAllowancePaise: number;
} {
  const regularGrossPaise =
    input.basicPaise +
    input.daPaise +
    input.hraPaise +
    input.specialAllowancePaise;
  const basicPlusDaPaise = input.basicPaise + input.daPaise;
  const minRequiredBasicPlusDaPaise = Math.ceil(regularGrossPaise * 0.5);
  const fiftyPercentWageWarn =
    regularGrossPaise > 0 && basicPlusDaPaise < minRequiredBasicPlusDaPaise;
  const deemedBasicAdditionPaise = fiftyPercentWageWarn
    ? minRequiredBasicPlusDaPaise - basicPlusDaPaise
    : 0;
  const shiftFromSpecial = Math.min(
    input.specialAllowancePaise,
    deemedBasicAdditionPaise,
  );
  return {
    regularGrossPaise,
    basicPlusDaPaise,
    minRequiredBasicPlusDaPaise,
    deemedBasicAdditionPaise,
    fiftyPercentWageWarn,
    recommendedBasicPaise: input.basicPaise + deemedBasicAdditionPaise,
    recommendedSpecialAllowancePaise: Math.max(
      0,
      input.specialAllowancePaise - shiftFromSpecial,
    ),
  };
}

export function lookupStatePtLwf(
  stateCode: StateCode,
  grossEarningsPaise: number,
  month: number,
  slabs: PtLwfSlab[] = DEFAULT_2026_STATUTORY_SLABS,
): {
  ptPaise: number;
  lwfEmployeePaise: number;
  lwfEmployerPaise: number;
} {
  const normalizedState = (stateCode || 'MH').toUpperCase();
  const matching = slabs.find(
    (s) =>
      s.stateCode.toUpperCase() === normalizedState &&
      grossEarningsPaise >= s.minGrossPaise &&
      (s.maxGrossPaise === null || grossEarningsPaise <= s.maxGrossPaise),
  );
  if (!matching) {
    return { ptPaise: 0, lwfEmployeePaise: 0, lwfEmployerPaise: 0 };
  }
  const ptPaise =
    month === 2 && matching.ptFebruaryPaise !== null
      ? matching.ptFebruaryPaise
      : matching.ptMonthlyPaise;
  const isLwfMonth = matching.lwfMonths.includes(month);
  return {
    ptPaise,
    lwfEmployeePaise: isLwfMonth ? matching.lwfEmployeePaise : 0,
    lwfEmployerPaise: isLwfMonth ? matching.lwfEmployerPaise : 0,
  };
}

export type MonthlySlipInput = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  stateCode: StateCode;
  periodYear: number;
  periodMonth: number; // 1..12
  daysInMonth: number; // e.g. 26 or 30
  payableDays: number; // e.g. 26
  // Master monthly CTC structure in integer paise:
  basicMonthlyPaise: number;
  daMonthlyPaise: number;
  hraMonthlyPaise: number;
  specialAllowanceMonthlyPaise: number;
  // Variable inputs for the month:
  rawOvertimeMinutes?: number;
  roundedOvertimeMinutes?: number;
  nightShiftDays?: number;
  nightShiftAllowancePerNightPaise?: number;
  // Statutory flags:
  pfApplicable: boolean;
  esicApplicable: boolean;
  ptApplicable: boolean;
  // Deductions:
  requestedAdvanceRecoveryPaise?: number;
  tdsPaise?: number;
};

export type MonthlySlipOutput = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  stateCode: StateCode;
  periodYear: number;
  periodMonth: number;
  daysInMonth: number;
  payableDays: number;
  overtimeMinutes: number;
  basicEarnedPaise: number;
  daEarnedPaise: number;
  hraEarnedPaise: number;
  specialAllowancePaise: number;
  overtimePayPaise: number;
  nightAllowancePaise: number;
  regularGrossEarnedPaise: number;
  grossEarningsPaise: number;
  epfWagesCappedPaise: number;
  epfEmployeePaise: number;
  epfEmployerPaise: number;
  epsEmployerPaise: number;
  esicEmployeePaise: number;
  esicEmployerPaise: number;
  ptPaise: number;
  lwfEmployeePaise: number;
  lwfEmployerPaise: number;
  tdsPaise: number;
  advanceRecoveryPaise: number;
  carryForwardAdvancePaise: number;
  totalDeductionsPaise: number;
  netPayPaise: number;
  fiftyPercentWageWarn: boolean;
  deemedBasicWagesPaise: number;
  deductionCapClamped: boolean;
};

/**
 * Pure deterministic monthly salary slip computation in integer paise.
 */
export function computeMonthlySlip(
  input: MonthlySlipInput,
  rules: StatutoryRuleSet = DEFAULT_2026_STATUTORY_RULES,
): MonthlySlipOutput {
  const daysInMonth = Math.max(1, input.daysInMonth);
  const payableDays = Math.max(0, Math.min(daysInMonth, input.payableDays));
  const prorationRatio = payableDays / daysInMonth;

  // 1. Prorated fixed earnings (integer paise)
  const basicEarnedPaise = Math.round(input.basicMonthlyPaise * prorationRatio);
  const daEarnedPaise = Math.round(input.daMonthlyPaise * prorationRatio);
  const hraEarnedPaise = Math.round(input.hraMonthlyPaise * prorationRatio);
  const specialAllowancePaise = Math.round(
    input.specialAllowanceMonthlyPaise * prorationRatio,
  );
  const regularGrossEarnedPaise =
    basicEarnedPaise + daEarnedPaise + hraEarnedPaise + specialAllowancePaise;

  // 2. OSH Code 2020 Overtime (2x ordinary hourly rate on full monthly basic+DA base)
  const overtimeMinutes =
    input.roundedOvertimeMinutes !== undefined
      ? Math.max(0, input.roundedOvertimeMinutes)
      : applyOshOvertimeRounding(input.rawOvertimeMinutes ?? 0);

  const multiplier = rules.otMultiplierBps / 10000;
  const overtimePayPaise = calculateOvertimePaise(
    input.basicMonthlyPaise,
    input.daMonthlyPaise,
    overtimeMinutes,
    26,
    8,
    multiplier,
  );

  const nightAllowancePaise = Math.round(
    Math.max(0, input.nightShiftDays ?? 0) *
      Math.max(0, input.nightShiftAllowancePerNightPaise ?? 0),
  );

  const grossEarningsPaise =
    regularGrossEarnedPaise + overtimePayPaise + nightAllowancePaise;

  // 3. Code on Wages 2019 50% Basic Wage Rule
  const minBasicRequiredPaise = Math.ceil(
    (regularGrossEarnedPaise * rules.codeOnWagesMinBasicBps) / 10000,
  );
  const actualBasicPlusDaPaise = basicEarnedPaise + daEarnedPaise;
  const fiftyPercentWageWarn =
    regularGrossEarnedPaise > 0 &&
    actualBasicPlusDaPaise < minBasicRequiredPaise;
  // Under Code on Wages 2019, if allowances exceed 50% of remuneration, the excess is deemed wages for statutory base
  const deemedBasicWagesPaise = fiftyPercentWageWarn
    ? minBasicRequiredPaise
    : actualBasicPlusDaPaise;

  // 4. EPF & EPS (2026 ceiling: ₹25,000 = 2,500,000 paise)
  let epfWagesCappedPaise = 0;
  let epfEmployeePaise = 0;
  let epfEmployerPaise = 0;
  let epsEmployerPaise = 0;
  if (input.pfApplicable && payableDays > 0) {
    epfWagesCappedPaise = Math.min(
      deemedBasicWagesPaise,
      rules.epfWageCeilingPaise,
    );
    // Round to nearest rupee (100 paise) per EPFO ECR specification
    epfEmployeePaise =
      Math.round(
        ((epfWagesCappedPaise * rules.epfEmployeeBps) / 10000) / 100,
      ) * 100;
    epsEmployerPaise =
      Math.round(
        ((epfWagesCappedPaise * rules.epfEmployerEpsBps) / 10000) / 100,
      ) * 100;
    epfEmployerPaise = Math.max(0, epfEmployeePaise - epsEmployerPaise);
  }

  // 5. ESIC (2026 wage cutoff: regular monthly gross <= ₹21,000 = 2,100,000 paise)
  // ESIC contribution is calculated on grossEarningsPaise (including OT) and rounded up to next rupee (100 paise)
  let esicEmployeePaise = 0;
  let esicEmployerPaise = 0;
  const masterMonthlyGrossPaise =
    input.basicMonthlyPaise +
    input.daMonthlyPaise +
    input.hraMonthlyPaise +
    input.specialAllowanceMonthlyPaise;
  if (
    input.esicApplicable &&
    payableDays > 0 &&
    masterMonthlyGrossPaise <= rules.esicWageCeilingPaise &&
    grossEarningsPaise > 0
  ) {
    esicEmployeePaise =
      Math.ceil(((grossEarningsPaise * rules.esicEmployeeBps) / 10000) / 100) *
      100;
    esicEmployerPaise =
      Math.ceil(((grossEarningsPaise * rules.esicEmployerBps) / 10000) / 100) *
      100;
  }

  // 6. State Professional Tax (PT) & Labour Welfare Fund (LWF)
  const ptLwf = input.ptApplicable
    ? lookupStatePtLwf(
        input.stateCode,
        grossEarningsPaise,
        input.periodMonth,
        rules.slabs,
      )
    : { ptPaise: 0, lwfEmployeePaise: 0, lwfEmployerPaise: 0 };

  const ptPaise = payableDays > 0 ? ptLwf.ptPaise : 0;
  const lwfEmployeePaise = payableDays > 0 ? ptLwf.lwfEmployeePaise : 0;
  const lwfEmployerPaise = payableDays > 0 ? ptLwf.lwfEmployerPaise : 0;
  const tdsPaise = Math.max(0, input.tdsPaise ?? 0);

  // 7. Code on Wages 2019 Section 18: 50% Statutory Deduction Ceiling
  const maxAllowedDeductionsPaise = Math.floor(
    (grossEarningsPaise * rules.maxTotalDeductionBps) / 10000,
  );
  const mandatoryStatutoryDeductionsPaise =
    epfEmployeePaise +
    esicEmployeePaise +
    ptPaise +
    lwfEmployeePaise +
    tdsPaise;

  const requestedAdvance = Math.max(
    0,
    input.requestedAdvanceRecoveryPaise ?? 0,
  );
  const availableForAdvanceRecoveryPaise = Math.max(
    0,
    maxAllowedDeductionsPaise - mandatoryStatutoryDeductionsPaise,
  );

  let advanceRecoveryPaise = requestedAdvance;
  let carryForwardAdvancePaise = 0;
  let deductionCapClamped = false;

  if (requestedAdvance > availableForAdvanceRecoveryPaise) {
    advanceRecoveryPaise = availableForAdvanceRecoveryPaise;
    carryForwardAdvancePaise = requestedAdvance - advanceRecoveryPaise;
    deductionCapClamped = true;
  }

  const totalDeductionsPaise =
    mandatoryStatutoryDeductionsPaise + advanceRecoveryPaise;
  const netPayPaise = Math.max(0, grossEarningsPaise - totalDeductionsPaise);

  return {
    employeeId: input.employeeId,
    employeeCode: input.employeeCode,
    fullName: input.fullName,
    stateCode: input.stateCode,
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    daysInMonth,
    payableDays,
    overtimeMinutes,
    basicEarnedPaise,
    daEarnedPaise,
    hraEarnedPaise,
    specialAllowancePaise,
    overtimePayPaise,
    nightAllowancePaise,
    regularGrossEarnedPaise,
    grossEarningsPaise,
    epfWagesCappedPaise,
    epfEmployeePaise,
    epfEmployerPaise,
    epsEmployerPaise,
    esicEmployeePaise,
    esicEmployerPaise,
    ptPaise,
    lwfEmployeePaise,
    lwfEmployerPaise,
    tdsPaise,
    advanceRecoveryPaise,
    carryForwardAdvancePaise,
    totalDeductionsPaise,
    netPayPaise,
    fiftyPercentWageWarn,
    deemedBasicWagesPaise,
    deductionCapClamped,
  };
}
