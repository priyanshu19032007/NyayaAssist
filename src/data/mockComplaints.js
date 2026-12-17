/**
 * Mock Indian citizen complaints & localStorage persistence for Officer Portal triage.
 */

export const TRIAGE_STORAGE_KEY = 'nyaya_triage_complaints_v1';

export const MOCK_COMPLAINTS = [
  {
    trackingId: 'CMP-2026-00123',
    isDemo: true,
    citizenName: 'Anita Deshmukh',
    phone: '9811456720',
    email: 'anita.deshmukh@example.in',
    language: 'hi',
    category: 'theft',
    urgency: 'High',
    status: 'Submitted',
    currentStageIndex: 0,
    bnsSections: [
      {
        bns: '304',
        ipc: 'New in BNS',
        title: 'Snatching',
        cognizable: true,
      },
      {
        bns: '303(2)',
        ipc: 'IPC 379',
        title: 'Theft',
        cognizable: true,
      },
    ],
    narrative:
      'Two unidentified riders on a black motorcycle snatched my mobile phone near Rajiv Chowk Metro Gate No. 4 around 7:45 PM and sped toward Barakhamba Road.',
    evidenceFiles: ['Metro_Gate4_Location_Pin.png', 'Phone_IMEI_Invoice.pdf'],
    policeStation: 'Connaught Place Police Station, New Delhi',
    latestNote:
      'Zero-FIR complaint logged via citizen portal. Pending station SHO verification and Metro CCTV review.',
    createdAt: '2026-12-17T08:10:00.000Z',
    updatedAt: '2026-12-17T08:10:00.000Z',
  },
  {
    trackingId: 'CMP-2026-00124',
    isDemo: true,
    citizenName: 'Priya Nair',
    phone: '9820456712',
    email: 'priya.nair@example.in',
    language: 'ml',
    category: 'fraud',
    urgency: 'High',
    status: 'Submitted',
    currentStageIndex: 0,
    bnsSections: [
      {
        bns: '318(4)',
        ipc: 'IPC 420',
        title: 'Cheating & Cyber/UPI Fraud',
        cognizable: true,
      },
    ],
    narrative:
      'Caller impersonating bank KYC support sent a fraudulent UPI collect link on WhatsApp and debited Rs. 24,500 without authorization.',
    evidenceFiles: ['UPI_Transaction_UTR_Receipt.png', 'Caller_Log_Screenshot.jpg'],
    policeStation: 'DN Nagar Police Station, Mumbai',
    latestNote:
      'Reported within golden hour. Needs immediate bank lien request and cyber cell escalation.',
    createdAt: '2026-12-17T07:35:00.000Z',
    updatedAt: '2026-12-17T07:35:00.000Z',
  },
  {
    trackingId: 'CMP-2026-00125',
    isDemo: true,
    citizenName: 'Kavita Sharma',
    phone: '9876501234',
    email: 'kavita.sharma@example.in',
    language: 'mr',
    category: 'harassment',
    urgency: 'High',
    status: 'Verified by Thane',
    currentStageIndex: 1,
    bnsSections: [
      {
        bns: '78',
        ipc: 'IPC 354D',
        title: 'Stalking',
        cognizable: true,
      },
      {
        bns: '351',
        ipc: 'IPC 506',
        title: 'Criminal Intimidation',
        cognizable: false,
      },
    ],
    narrative:
      'An unknown man has been repeatedly waiting outside my office gate for the past 4 evenings, following me to the bus stop and sending threatening messages from multiple numbers.',
    evidenceFiles: ['WhatsApp_Threat_Chat.pdf', 'Blocked_Numbers_List.png'],
    policeStation: 'Shivajinagar Police Station, Pune',
    latestNote:
      'Verified by Women Help Desk Officer WPSI M. Kulkarni. Ready for investigating officer assignment.',
    createdAt: '2026-12-16T17:20:00.000Z',
    updatedAt: '2026-12-17T06:45:00.000Z',
  },
  {
    trackingId: 'CMP-2026-00126',
    isDemo: true,
    citizenName: 'Vikram Singh Rathore',
    phone: '9414087654',
    email: 'vikram.rathore@example.in',
    language: 'en',
    category: 'traffic',
    urgency: 'Medium',
    status: 'Verified by Thane',
    currentStageIndex: 1,
    bnsSections: [
      {
        bns: '281',
        ipc: 'IPC 279',
        title: 'Rash Driving',
        cognizable: true,
      },
      {
        bns: '125(a)',
        ipc: 'IPC 337',
        title: 'Endangering Life / Safety',
        cognizable: true,
      },
    ],
    narrative:
      'A speeding white SUV jumped the red signal at Tonk Road crossing around 9:15 PM, hit my two-wheeler from the side causing a collarbone fracture, and fled.',
    evidenceFiles: ['SMS_Hospital_MLC_Slip.pdf', 'Damaged_Scooter_Photo.jpg'],
    policeStation: 'Bajaj Nagar Police Station, Jaipur',
    latestNote:
      'MLC report verified by Thane duty officer. Traffic camera request queued for Tonk Road junction.',
    createdAt: '2026-12-16T15:50:00.000Z',
    updatedAt: '2026-12-17T05:30:00.000Z',
  },
  {
    trackingId: 'CMP-2026-00127',
    isDemo: true,
    citizenName: 'Suresh Patel',
    phone: '9898112233',
    email: 'suresh.patel@example.in',
    language: 'gu',
    category: 'assault',
    urgency: 'Medium',
    status: 'Under Investigation',
    currentStageIndex: 2,
    bnsSections: [
      {
        bns: '329',
        ipc: 'IPC 448',
        title: 'House Trespass',
        cognizable: true,
      },
      {
        bns: '115',
        ipc: 'IPC 323',
        title: 'Voluntarily Causing Hurt',
        cognizable: false,
      },
    ],
    narrative:
      'Two individuals forcibly broke our residential compound gate lock at 9:40 PM, pushed me onto the steps injuring my left shoulder, and issued verbal threats.',
    evidenceFiles: ['Broken_Gate_Lock.jpg', 'Clinic_Prescription.pdf'],
    policeStation: 'Navrangpura Police Station, Ahmedabad',
    latestNote:
      'SI D. Jadeja assigned. Spot panchnama scheduled and neighbour witness statements being recorded.',
    createdAt: '2026-12-15T16:15:00.000Z',
    updatedAt: '2026-12-16T11:20:00.000Z',
  },
  {
    trackingId: 'CMP-2026-00128',
    isDemo: true,
    citizenName: 'Ramesh Iyer',
    phone: '9840123987',
    email: 'ramesh.iyer@example.in',
    language: 'ta',
    category: 'other',
    urgency: 'Low',
    status: 'Submitted',
    currentStageIndex: 0,
    bnsSections: [
      {
        bns: '324',
        ipc: 'IPC 427',
        title: 'Mischief / Property Damage',
        cognizable: false,
      },
      {
        bns: '270',
        ipc: 'IPC 268',
        title: 'Public Nuisance',
        cognizable: false,
      },
    ],
    narrative:
      'Adjacent commercial contractor repeatedly dumps construction debris against our compound wall, damaging the plaster and blocking the street drainage line.',
    evidenceFiles: ['Compound_Wall_Crack.jpg'],
    policeStation: 'Adyar Police Station, Chennai',
    latestNote:
      'Non-cognizable civic dispute awaiting beat officer inspection and notice.',
    createdAt: '2026-12-14T11:00:00.000Z',
    updatedAt: '2026-12-14T11:00:00.000Z',
  },
];

const DEMO_TRACKING_IDS = new Set(MOCK_COMPLAINTS.map((c) => c.trackingId));

export function readTriageComplaints() {
  if (typeof window === 'undefined') {
    return [...MOCK_COMPLAINTS];
  }
  try {
    const raw = localStorage.getItem(TRIAGE_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(MOCK_COMPLAINTS));
      return [...MOCK_COMPLAINTS];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item) =>
        DEMO_TRACKING_IDS.has(item?.trackingId) ? { ...item, isDemo: true } : item
      );
    }
    localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(MOCK_COMPLAINTS));
    return [...MOCK_COMPLAINTS];
  } catch {
    return [...MOCK_COMPLAINTS];
  }
}

export function writeTriageComplaints(list) {
  if (typeof window === 'undefined' || !Array.isArray(list)) return;
  try {
    localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}
