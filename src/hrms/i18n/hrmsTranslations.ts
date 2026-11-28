export type HrmsLocale = 'en' | 'hi' | 'gu' | 'mr';

export type HrmsDictionary = {
  langName: string;
  speechLang: 'en-IN' | 'hi-IN' | 'gu-IN';
  commandCenterTitle: string;
  labourCodeBadge: string;
  navOverview: string;
  navEmployees: string;
  navAttendance: string;
  navShifts: string;
  navPayroll: string;
  navContractors: string;
  navSettings: string;
  navKiosk: string;
  navEss: string;
  kioskTitle: string;
  kioskSubtitle: string;
  punchInBtn: string;
  punchOutBtn: string;
  offlineModeBanner: string;
  syncQueueBtn: string;
  essTitle: string;
  essSubtitle: string;
  netPayLabel: string;
  grossPayLabel: string;
  deductionsLabel: string;
  downloadPayslipPdf: string;
  verifyQrLabel: string;
  advanceBalanceLabel: string;
  speakSummaryText: (name: string, netRupees: string, days: number, otHours: string) => string;
};

export const HRMS_TRANSLATIONS: Record<HrmsLocale, HrmsDictionary> = {
  en: {
    langName: 'English',
    speechLang: 'en-IN',
    commandCenterTitle: 'HRSHRAM Industrial Command Center',
    labourCodeBadge: '2026 Indian Labour Codes Compliant',
    navOverview: 'Overview',
    navEmployees: 'Workforce & PII Vault',
    navAttendance: 'Muster & OT Cap',
    navShifts: 'Sites & Shifts',
    navPayroll: 'Payroll & 2026 Exports',
    navContractors: 'Contractors (CLRA)',
    navSettings: 'Security, RLS & Billing',
    navKiosk: 'Gate Kiosk',
    navEss: 'Worker ESS',
    kioskTitle: 'Factory Gate Attendance Kiosk',
    kioskSubtitle: 'High-Contrast Daylight Mode • QR + GPS Geofence + Offline Cache',
    punchInBtn: 'Punch In (Gate Entry + Selfie)',
    punchOutBtn: 'Punch Out (Shift Exit + OT)',
    offlineModeBanner: 'Offline Queue Active — Punches stored locally in IndexedDB with idempotency key',
    syncQueueBtn: 'Flush Offline Queue Now',
    essTitle: 'Shramik Self-Service Passbook (ESS)',
    essSubtitle: 'Bilingual Statutory Payslips • PF/ESIC Passbook • Kharchi Advance Ledger',
    netPayLabel: 'Net Take-Home Pay (Shuddh Vetan)',
    grossPayLabel: 'Gross Earnings (Kul Kamaee)',
    deductionsLabel: 'Statutory Deductions (50% Cap Protected)',
    downloadPayslipPdf: 'Download Bilingual PDF Payslip (EN/HI)',
    verifyQrLabel: 'Verify Tamper-Evident Payslip QR Hash',
    advanceBalanceLabel: 'Active Advance / Kharchi Recovery',
    speakSummaryText: (name, netRupees, days, otHours) =>
      `Hello ${name}. Your net take home salary for this month is ${netRupees} rupees for ${days} payable days and ${otHours} hours of double rate overtime.`,
  },
  hi: {
    langName: 'हिन्दी',
    speechLang: 'hi-IN',
    commandCenterTitle: 'HRSHRAM इंडस्ट्रियल कमांड सेंटर',
    labourCodeBadge: '2026 भारतीय श्रम संहिता प्रमाणित',
    navOverview: 'डैशबोर्ड',
    navEmployees: 'कर्मचारी एवं सुरक्षा वॉल्ट',
    navAttendance: 'हाजिरी एवं ओवरटाइम',
    navShifts: 'प्लांट एवं शिफ्ट',
    navPayroll: 'वेतन एवं पीएफ/ईएसआईसी',
    navContractors: 'ठेकेदार लेजर',
    navSettings: 'सुरक्षा एवं प्लान',
    navKiosk: 'गेट कियोस्क',
    navEss: 'श्रमिक पासबुक',
    kioskTitle: 'फैक्ट्री गेट हाजिरी कियोस्क',
    kioskSubtitle: 'डेलाइट मोड • क्यूआर + जीपीएस जियोफेंस + ऑफलाइन पंच सुरक्षा',
    punchInBtn: 'ड्यूटी इन पंच करें (गेट सेल्फी)',
    punchOutBtn: 'ड्यूटी आउट पंच करें (शिफ्ट समाप्त)',
    offlineModeBanner: 'ऑफलाइन मोड सक्रिय — इंटरनेट आने पर हाजिरी अपने आप सिंक होगी',
    syncQueueBtn: 'ऑफलाइन हाजिरी अभी सिंक करें',
    essTitle: 'श्रमिक स्वयं-सेवा वेतन पासबुक',
    essSubtitle: 'द्विभाषी वेतन पर्ची (EN/HI) • पीएफ/ईएसआईसी • अग्रिम खर्ची खाता',
    netPayLabel: 'शुद्ध देय वेतन (हाथ में मिलने वाली राशि)',
    grossPayLabel: 'कुल कमाई (मूल वेतन + भत्ते + 2x ओवरटाइम)',
    deductionsLabel: 'कुल कटौती (50% अधिकतम कानूनी सीमा सुरक्षित)',
    downloadPayslipPdf: 'द्विभाषी PDF वेतन पर्ची डाउनलोड करें',
    verifyQrLabel: 'QR कोड से वेतन पर्ची की सत्यता जांचें',
    advanceBalanceLabel: 'अग्रिम खर्ची / एडवांस कटौती',
    speakSummaryText: (name, netRupees, days, otHours) =>
      `नमस्ते ${name}। इस महीने ${days} कार्य दिवस और ${otHours} घंटे डबल ओवरटाइम के बाद आपका शुद्ध वेतन ${netRupees} रुपये है।`,
  },
  gu: {
    langName: 'ગુજરાતી',
    speechLang: 'gu-IN',
    commandCenterTitle: 'HRSHRAM ઇન્ડસ્ટ્રિયલ કમાન્ડ સેન્ટર',
    labourCodeBadge: '2026 ભારતીય શ્રમ કાયદા પ્રમાણિત',
    navOverview: 'ડેશબોર્ડ',
    navEmployees: 'કારીગર રજીસ્ટર',
    navAttendance: 'હાજરી અને ઓવરટાઇમ',
    navShifts: 'પ્લાન્ટ અને શિફ્ટ',
    navPayroll: 'પગાર અને PF/ESIC',
    navContractors: 'કોન્ટ્રાક્ટર હિસાબ',
    navSettings: 'સુરક્ષા અને પ્લાન',
    navKiosk: 'ગેટ કિયોસ્ક',
    navEss: 'કારીગર પાસબુક',
    kioskTitle: 'ફેક્ટરી ગેટ હાજરી કિયોસ્ક',
    kioskSubtitle: 'ડેલાઇટ મોડ • QR + GPS જિયોફેન્સ + ઓફલાઇન પંચ',
    punchInBtn: 'ડ્યુટી ઇન પંચ કરો (ગેટ સેલ્ફી)',
    punchOutBtn: 'ડ્યુટી આઉટ પંચ કરો',
    offlineModeBanner: 'ઓફલાઇન મોડ ચાલુ છે — નેટવર્ક આવતા હાજરી ઓટો-સિંક થશે',
    syncQueueBtn: 'ઓફલાઇન હાજરી સિંક કરો',
    essTitle: 'કારીગર પગાર અને PF પાસબુક',
    essSubtitle: 'દ્વિભાષી પગાર સ્લિપ • PF/ESIC • ખર્ચી એડવાન્સ હિસાબ',
    netPayLabel: 'ચોખ્ખો હાથ પર મળતો પગાર (Net Pay)',
    grossPayLabel: 'કુલ કમાણી (બેઝિક + ભથ્થા + 2x ઓવરટાઇમ)',
    deductionsLabel: 'કુલ કપાત (50% કાયદેસર મર્યાદા સુરક્ષિત)',
    downloadPayslipPdf: 'PDF પગાર સ્લિપ ડાઉનલોડ કરો',
    verifyQrLabel: 'QR કોડથી પગાર સ્લિપ ચકાસો',
    advanceBalanceLabel: 'એડવાન્સ / ખર્ચી કપાત',
    speakSummaryText: (name, netRupees, days, otHours) =>
      `નમસ્તે ${name}. આ મહિને ${days} દિવસની હાજરી અને ${otHours} કલાક ડબલ ઓવરટાઇમ સાથે તમારો ચોખ્ખો પગાર ${netRupees} રૂપિયા છે.`,
  },
  mr: {
    langName: 'मराठी',
    speechLang: 'hi-IN',
    commandCenterTitle: 'HRSHRAM इंडस्ट्रियल कमांड सेंटर',
    labourCodeBadge: '2026 भारतीय कामगार संहिता प्रमाणित',
    navOverview: 'डॅशबोर्ड',
    navEmployees: 'कामगार आणि सुरक्षा वॉल्ट',
    navAttendance: 'हजेरी आणि ओव्हरटाईम',
    navShifts: 'प्लांट आणि शिफ्ट',
    navPayroll: 'पगार आणि पीएफ/ईएसआयसी',
    navContractors: 'कंत्राटदार खाते',
    navSettings: 'सुरक्षा आणि प्लॅन',
    navKiosk: 'गेट कियोस्क',
    navEss: 'कामगार पासबुक',
    kioskTitle: 'फॅक्टरी गेट हजेरी कियोस्क',
    kioskSubtitle: 'डेलाईट मोड • क्यूआर + जीपीएस जिओफेन्स + ऑफलाईन पंच',
    punchInBtn: 'ड्युटी इन पंच करा (गेट सेल्फी)',
    punchOutBtn: 'ड्युटी आऊट पंच करा',
    offlineModeBanner: 'ऑफलाईन मोड सुरू आहे — नेटवर्क आल्यावर हजेरी आपोआप सिंक होईल',
    syncQueueBtn: 'ऑफलाईन हजेरी आता सिंक करा',
    essTitle: 'कामगार स्वयं-सेवा पगार पासबुक',
    essSubtitle: 'द्विभाषिक पगार पावती • पीएफ/ईएसआयसी • उचल/अॅडव्हान्स खाते',
    netPayLabel: 'निव्वळ हातात मिळणारा पगार (शुद्ध वेतन)',
    grossPayLabel: 'एकूण कमाई (मूळ वेतन + भत्ते + 2x ओव्हरटाईम)',
    deductionsLabel: 'एकूण कपात (50% कमाल कायदेशीर मर्यादा सुरक्षित)',
    downloadPayslipPdf: 'द्विभाषिक PDF पगार पावती डाउनलोड करा',
    verifyQrLabel: 'QR कोडने पगार पावतीची पडताळणी करा',
    advanceBalanceLabel: 'अॅडव्हान्स / उचल कपात',
    speakSummaryText: (name, netRupees, days, otHours) =>
      `नमस्कार ${name}. या महिन्यात ${days} कामाचे दिवस आणि ${otHours} तास डबल ओव्हरटाईमनंतर तुमचा निव्वळ पगार ${netRupees} रुपये आहे.`,
  },
};
