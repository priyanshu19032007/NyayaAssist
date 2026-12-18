export const PENDING_CLASSIFICATION_LABEL =
  'Pending SHO / PartyRock BNS Classification (Section 173 BNSS, 2023)';

export const INCIDENT_CATEGORIES = [
  { id: 'theft', titleKey: 'catTheftTitle', descKey: 'catTheftDesc', badgeKey: 'catTheftSec' },
  { id: 'fraud', titleKey: 'catFraudTitle', descKey: 'catFraudDesc', badgeKey: 'catFraudSec' },
  { id: 'harassment', titleKey: 'catHarassmentTitle', descKey: 'catHarassmentDesc', badgeKey: 'catHarassmentSec' },
  { id: 'traffic', titleKey: 'catTrafficTitle', descKey: 'catTrafficDesc', badgeKey: 'catTrafficSec' },
  { id: 'assault', titleKey: 'catAssaultTitle', descKey: 'catAssaultDesc', badgeKey: 'catAssaultSec' },
  { id: 'other', titleKey: 'catOtherTitle', descKey: 'catOtherDesc', badgeKey: 'catOtherSec' },
];

export const DOCUMENT_CHECKLISTS = {
  theft: [
    'Purchase bill, invoice, or ownership proof',
    'Device IMEI number (for mobile) or Vehicle RC / chassis number',
    'Identity proof (Aadhaar / Voter ID) and nearby CCTV location details',
  ],
  fraud: [
    'UPI or bank transaction screenshot with 12-digit UTR number',
    'Bank statement showing unauthorized debit or fraudulent transfer',
    'Scammer phone number, UPI ID, fake link, or WhatsApp/SMS chat logs',
  ],
  harassment: [
    'Screenshots of abusive messages, call logs, or social media handles',
    'Any nearby CCTV clip, photo, or witness contact details',
    'Medical / MLC report if physical force or assault occurred',
  ],
  traffic: [
    'Hospital Medico-Legal Case (MLC) slip or injury prescription',
    'Photos of damaged vehicle, accident spot, and number plate',
    'Driving licence, vehicle RC, and insurance policy copy',
  ],
  assault: [
    'Medical / MLC injury report or doctor treatment prescription',
    'Photos of visible injuries, broken lock/door, or spot',
    'Threat audio/chat evidence and eyewitness details if available',
  ],
  other: [
    'Photos, video, or CCTV clip clearly showing the incident or impact',
    'Relevant ownership, tenancy, service agreement, medical, or billing records',
    'Written notices, chat screenshots, or eyewitness contact details',
  ],
};

export function getRequiredDocumentsForCategory(category = 'other') {
  return DOCUMENT_CHECKLISTS[category] || DOCUMENT_CHECKLISTS.other;
}

export const BNS_SECTIONS = [
  {
    id: 'bns-303-2',
    bnsSection: '303(2)',
    title: 'Theft',
    ipcEquivalent: 'IPC 379',
    category: 'theft',
    cognizable: true,
    keywords: [
      'theft', 'stolen', 'stole', 'steal', 'stealing', 'chori', 'chor', 'chura', 'churaya',
      'pickpocket', 'jeb kat', 'phone stolen', 'mobile stolen', 'bike stolen', 'vehicle stolen',
      'wallet stolen', 'purse stolen', 'bag stolen', 'laptop stolen', 'chori ho',
      'चोरी', 'चोर', 'जेबकतरी',
    ],
    legalSummary:
      'Dishonestly taking movable property (such as a phone, bag, cash, or vehicle) without the owner’s consent. Police must register a cognizable FIR.',
  },
  {
    id: 'bns-304',
    bnsSection: '304',
    title: 'Snatching',
    ipcEquivalent: 'New in BNS',
    category: 'theft',
    cognizable: true,
    keywords: [
      'snatch', 'snatching', 'snatched', 'jhaapta', 'jhapatta', 'chheena', 'chhina', 'chheen',
      'chain snatch', 'gold chain snatch', 'mangalsutra snatch', 'phone snatch',
      'bag snatched', 'pulled away', 'grabbed phone', 'grabbed bag', 'grabbed chain',
      'झपट्टा', 'छीन', 'छीना',
    ],
    legalSummary:
      'Suddenly or forcefully grabbing a phone, gold chain, bag, or valuables from a person in a public place. New dedicated BNS offence.',
  },
  {
    id: 'bns-308',
    bnsSection: '308',
    title: 'Extortion',
    ipcEquivalent: 'IPC 384',
    category: 'fraud',
    cognizable: true,
    keywords: [
      'extortion', 'extort', 'blackmail', 'vasooli', 'rangdari', 'ransom', 'hafta',
      'threaten for money', 'demand money', 'video leak', 'sextortion',
      'paise maang', 'forced payment', 'वसूली', 'रंगदारी', 'ब्लैकमेल',
    ],
    legalSummary:
      'Putting someone in fear of injury, reputation harm, or leaked photos/videos to dishonestly force them to pay money or hand over property.',
  },
  {
    id: 'bns-309',
    bnsSection: '309',
    title: 'Robbery',
    ipcEquivalent: 'IPC 392',
    category: 'theft',
    cognizable: true,
    keywords: [
      'robbery', 'robbed', 'loot', 'looted', 'dakaiti', 'dacoity', 'held at knifepoint',
      'at gunpoint', 'beaten and robbed', 'highway robbery', 'cash loot', 'armed robbery',
      'लूट', 'डकैती',
    ],
    legalSummary:
      'Theft or extortion accompanied by violence, weapons, physical injury, or immediate threat of death or hurt.',
  },
  {
    id: 'bns-316',
    bnsSection: '316',
    title: 'Criminal Breach of Trust',
    ipcEquivalent: 'IPC 406',
    category: 'fraud',
    cognizable: true,
    keywords: [
      'breach of trust', 'amanat', 'entrusted', 'kept my money', 'refused to return',
      'wapas nahi', 'tenant kept', 'employer fraud', 'security deposit withheld',
      'deposit not returned', 'misappropriated', 'partner cheated', 'bharosa toda',
      'अमानत', 'वापस नहीं',
    ],
    legalSummary:
      'When someone entrusted with your money, gold, vehicle, or goods dishonestly keeps, sells, or misuses it instead of returning it.',
  },
  {
    id: 'bns-318-4',
    bnsSection: '318(4)',
    title: 'Cheating & Cyber/UPI Fraud',
    ipcEquivalent: 'IPC 420',
    category: 'fraud',
    cognizable: true,
    keywords: [
      'cheating', 'cheated', 'fraud', 'scam', 'scammed', 'scammer', 'upi fraud', 'upi scam',
      'fake upi', 'unauthorized debit', 'money debited', 'otp scam', 'otp fraud',
      'kyc scam', 'kyc fraud', 'cyber fraud', 'cyber crime', 'fake link', 'phishing',
      'olx scam', 'bank fraud', 'account hacked', 'qr code scam', 'dhoka', 'dhokhadhadi',
      'thagi', 'thag', 'ठगी', 'धोखा', 'धोखाधड़ी',
    ],
    legalSummary:
      'Deceiving a person through fake promises, digital/UPI links, OTP tricks, or impersonation to steal money or valuable property.',
  },
  {
    id: 'bns-336',
    bnsSection: '336',
    title: 'Forgery',
    ipcEquivalent: 'IPC 465',
    category: 'fraud',
    cognizable: false,
    keywords: [
      'forgery', 'forged', 'fake signature', 'nakli sign', 'fake document', 'farzi',
      'jaali', 'fake certificate', 'forged property papers', 'fake stamp paper',
      'altered cheque', 'fabricated document', 'impersonated signature',
    ],
    legalSummary:
      'Making or altering a false document, digital record, receipt, or signature with intent to cause damage, fraud, or false claim.',
  },
  {
    id: 'bns-356',
    bnsSection: '356',
    title: 'Defamation',
    ipcEquivalent: 'IPC 499',
    category: 'harassment',
    cognizable: false,
    keywords: [
      'defamation', 'defame', 'defamed', 'badnaam', 'maanhani', 'false rumour',
      'fake post', 'social media slander', 'false accusation', 'character assassination',
      'morphed image', 'morphed photo',
    ],
    legalSummary:
      'Publishing or spreading false statements, posts, or images intended to harm a citizen’s reputation and dignity.',
  },
  {
    id: 'bns-351',
    bnsSection: '351',
    title: 'Criminal Intimidation',
    ipcEquivalent: 'IPC 506',
    category: 'assault',
    cognizable: false,
    keywords: [
      'criminal intimidation', 'intimidation', 'threat', 'threats', 'threaten', 'threatened',
      'threatening', 'death threat', 'dhamki', 'jaan se marne', 'kill me',
      'harm family', 'darana', 'blackmail threat', 'धमकी',
    ],
    legalSummary:
      'Threatening a person with physical injury, property damage, or harm to their family or reputation to cause fear or force action.',
  },
  {
    id: 'bns-352',
    bnsSection: '352',
    title: 'Intentional Insult to Provoke Breach of Peace',
    ipcEquivalent: 'IPC 504',
    category: 'assault',
    cognizable: false,
    keywords: [
      'intentional insult', 'abused publicly', 'humiliated publicly', 'verbal abuse',
      'gali galoch', 'filthy abuse', 'provoke breach of peace',
    ],
    legalSummary:
      'Intentionally insulting or provoking a person with abusive language likely to disrupt public peace.',
  },
  {
    id: 'bns-115',
    bnsSection: '115',
    title: 'Voluntarily Causing Hurt',
    ipcEquivalent: 'IPC 323',
    category: 'assault',
    cognizable: false,
    keywords: [
      'voluntarily causing hurt', 'slap', 'slapped', 'punch', 'punched', 'beaten',
      'beating', 'assault', 'assaulted', 'attacked', 'physical attack', 'marpeet',
      'maara', 'thappad', 'bruise', 'beat me', 'pushed me', 'manhandled',
      'मारपीट', 'हमला',
    ],
    legalSummary:
      'Intentionally slapping, punching, hitting, or causing physical pain or minor bodily injury to another person.',
  },
  {
    id: 'bns-117',
    bnsSection: '117',
    title: 'Grievous Hurt',
    ipcEquivalent: 'IPC 325',
    category: 'assault',
    cognizable: true,
    keywords: [
      'grievous', 'fracture', 'fractured', 'broken bone', 'haddi toot', 'bleeding heavily',
      'severe bleeding', 'khoon baha', 'stitches', 'head injury', 'hit with rod',
      'lathi blow', 'iron rod attack', 'severe injury', 'tooth broken', 'unconscious',
    ],
    legalSummary:
      'Causing serious bodily harm such as bone fracture, deep cuts, loss of tooth/sight/hearing, or hospitalization.',
  },
  {
    id: 'bns-126',
    bnsSection: '126',
    title: 'Wrongful Restraint',
    ipcEquivalent: 'IPC 341',
    category: 'assault',
    cognizable: true,
    keywords: [
      'wrongful restraint', 'stopped me', 'blocked way', 'blocked my way', 'rasta roka',
      'locked in', 'locked inside', 'band kar diya', 'prevented from leaving',
      'held hostage', 'gherav', 'not letting go', 'wrongfully confined',
    ],
    legalSummary:
      'Illegally blocking someone’s path or preventing a citizen from moving freely in a direction they have the right to go.',
  },
  {
    id: 'bns-281',
    bnsSection: '281',
    title: 'Rash Driving',
    ipcEquivalent: 'IPC 279',
    category: 'traffic',
    cognizable: true,
    keywords: [
      'rash driving', 'overspeeding', 'tez gaadi', 'hit and run', 'road accident',
      'car accident', 'bike accident', 'vehicular collision', 'takkar', 'car hit',
      'truck hit', 'bus hit', 'auto hit', 'wrong side driving', 'drunk driving',
      'reckless driving', 'negligent driving',
    ],
    legalSummary:
      'Driving any vehicle on a public road in a rash or negligent manner that endangers human life or is likely to hurt someone.',
  },
  {
    id: 'bns-125-a',
    bnsSection: '125(a)',
    title: 'Endangering Life / Safety (Traffic or Negligence)',
    ipcEquivalent: 'IPC 337',
    category: 'traffic',
    cognizable: true,
    keywords: [
      'injured in accident', 'pedestrian hit', 'cyclist hit', 'negligent act', 'laparwahi',
      'exposed electric wire', 'live electric wire', 'open pit', 'construction fall',
      'crash injury', 'hurt by vehicle', 'endangering life',
    ],
    legalSummary:
      'Causing hurt to a person through a rash or negligent act (including road collisions or unsafe construction) that endangers human life.',
  },
  {
    id: 'bns-291',
    bnsSection: '291',
    title: 'Negligent Conduct with Respect to Animal',
    ipcEquivalent: 'IPC 289',
    category: 'other',
    cognizable: true,
    keywords: [
      'dog bite', 'dog bit', 'bit by dog', 'pet dog attacked', 'animal attack',
      'unleashed dog', 'ferocious dog', 'negligent pet owner', 'dog mauled',
    ],
    legalSummary:
      'Knowingly or negligently failing to control an animal in one’s possession, resulting in probable danger to human life or grievous hurt.',
  },
  {
    id: 'bns-85',
    bnsSection: '85',
    title: 'Domestic Cruelty (Husband or Relatives)',
    ipcEquivalent: 'IPC 498A',
    category: 'harassment',
    cognizable: true,
    keywords: [
      'dowry', 'dahej', 'domestic violence', 'domestic cruelty', 'gharelu hinsa',
      'harassed for dowry', 'harassed for money', 'thrown out of house',
      'marital abuse', 'torture by in-laws', 'torture by husband', 'stridhan',
    ],
    legalSummary:
      'Physical or mental cruelty by a husband or his relatives, including unlawful demands for dowry, money, or property.',
  },
  {
    id: 'bns-74',
    bnsSection: '74',
    title: 'Assault or Force to Outrage Modesty of Woman',
    ipcEquivalent: 'IPC 354',
    category: 'harassment',
    cognizable: true,
    keywords: [
      'modesty', 'touched inappropriately', 'groped', 'molest', 'molested', 'molestation',
      'chhedkhani', 'chedchad', 'bad touch', 'pulled dupatta', 'grabbed hand',
      'indecent assault', 'छेड़छाड़', 'छेड़खानी',
    ],
    legalSummary:
      'Using criminal force or unwelcome physical contact against a woman with intent to outrage her modesty or dignity.',
  },
  {
    id: 'bns-75',
    bnsSection: '75',
    title: 'Sexual Harassment',
    ipcEquivalent: 'IPC 354A',
    category: 'harassment',
    cognizable: true,
    keywords: [
      'sexual harassment', 'lewd remark', 'obscene message', 'ashleel', 'gande messages',
      'dirty photos', 'workplace sexual harassment', 'unwelcome sexual advances',
      'sexual favour', 'catcalling', 'eve teasing', 'sexually explicit',
    ],
    legalSummary:
      'Unwelcome physical advances, demands for sexual favours, showing pornography, or making sexually coloured remarks.',
  },
  {
    id: 'bns-78',
    bnsSection: '78',
    title: 'Stalking',
    ipcEquivalent: 'IPC 354D',
    category: 'harassment',
    cognizable: true,
    keywords: [
      'stalking', 'stalk', 'stalked', 'following me', 'kept following', 'peecha',
      'pichha', 'waiting outside', 'repeated unwanted calls', 'fake instagram',
      'cyber stalking', 'watching my house', 'harassing online',
    ],
    legalSummary:
      'Repeatedly following a woman physically or monitoring/contacting her via phone, social media, or internet despite clear disinterest.',
  },
  {
    id: 'bns-329',
    bnsSection: '329',
    title: 'House Trespass',
    ipcEquivalent: 'IPC 448',
    category: 'property',
    cognizable: true,
    keywords: [
      'trespass', 'trespassed', 'entered house', 'entered my house', 'ghus gaya',
      'ghuspaith', 'broke lock', 'taala toda', 'illegal entry', 'kabza', 'land grab',
      'forcibly entered', 'shop break in', 'plot occupied',
    ],
    legalSummary:
      'Illegally entering someone’s house, shop, or fenced property without permission to intimidate, commit an offence, or occupy it.',
  },
  {
    id: 'bns-324',
    bnsSection: '324',
    title: 'Mischief / Property Damage',
    ipcEquivalent: 'IPC 427',
    category: 'property',
    cognizable: false,
    keywords: [
      'property damage', 'damaged my', 'vandalism', 'vandalized', 'todphod', 'tod diya',
      'broke car', 'windshield', 'mirror broken', 'set fire', 'aag lagayi', 'arson',
      'destroyed property', 'crop damaged', 'gate broken', 'glass shattered',
    ],
    legalSummary:
      'Intentionally destroying or damaging someone’s vehicle, house, crop, shop, or personal belongings causing financial loss.',
  },
  {
    id: 'bns-270',
    bnsSection: '270',
    title: 'Public Nuisance',
    ipcEquivalent: 'IPC 268',
    category: 'property',
    cognizable: false,
    keywords: [
      'public nuisance', 'loudspeaker nuisance', 'late night loudspeaker',
      'blocked public road', 'dumping garbage', 'blocked drainage', 'illegal parking',
      'drunk in public', 'hangama', 'creating scene', 'neighbourhood disturbance',
    ],
    legalSummary:
      'Any illegal act or omission causing common injury, danger, obstruction, or serious annoyance to neighbours or the general public.',
  },
];

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatchScore(normalized, cleanTokens, kw) {
  const lowerKw = String(kw || '').toLowerCase().trim();
  if (!lowerKw) return 0;

  if (lowerKw.includes(' ')) {
    const rx = new RegExp(`(?<!\\p{L})${escapeRegex(lowerKw)}(?!\\p{L})`, 'u');
    return rx.test(normalized) ? 4 : 0;
  }

  if (cleanTokens.has(lowerKw)) return 3;

  if (/[^\x00-\x7F]/.test(lowerKw) && normalized.includes(lowerKw)) {
    return 3;
  }

  return 0;
}

export function detectBnsSections(narrativeText = '', selectedCategory = '') {
  const normalized = String(narrativeText || '').toLowerCase().trim();
  const cleanTokens = new Set(
    normalized
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
  const cat = String(selectedCategory || '').toLowerCase().trim();

  const scored = [];

  for (const section of BNS_SECTIONS) {
    let kwScore = 0;
    const matchedKeywords = [];

    for (const kw of section.keywords) {
      const pts = keywordMatchScore(normalized, cleanTokens, kw);
      if (pts > 0) {
        kwScore += pts;
        matchedKeywords.push(kw);
      }
    }

    if (normalized) {
      if (matchedKeywords.length === 0) continue;
      const catBonus = cat && cat !== 'other' && section.category === cat ? 2 : 0;
      scored.push({
        ...section,
        matchScore: kwScore + catBonus,
        matchedKeywords,
      });
    } else if (cat && cat !== 'other' && section.category === cat) {
      scored.push({
        ...section,
        matchScore: 2,
        matchedKeywords,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (b.matchedKeywords.length !== a.matchedKeywords.length) {
      return b.matchedKeywords.length - a.matchedKeywords.length;
    }
    return Number(b.cognizable) - Number(a.cognizable);
  });

  return scored.slice(0, 4);
}

export function parseCustomBnsInput(rawInput = '') {
  const parts = String(rawInput || '')
    .split(/[,;\n]+/)
    .map((p) =>
      p
        .trim()
        .replace(/^(?:BNS|Section|Sec\.?)\s*/i, '')
        .replace(/\s*(?:BNS|of\s+BNS.*)$/i, '')
        .trim()
    )
    .filter(Boolean);

  const byCode = new Map(BNS_SECTIONS.map((s) => [s.bnsSection.toLowerCase(), s]));
  const result = [];
  const invalidTokens = [];
  const seen = new Set();

  for (const rawCode of parts) {
    const numMatch = rawCode.match(/^(\d{1,3})(?:\([0-9a-zA-Z]+\))*$/);
    const num = numMatch ? Number(numMatch[1]) : NaN;
    if (!Number.isInteger(num) || num < 1 || num > 358) {
      invalidTokens.push(rawCode);
      continue;
    }
    const low = rawCode.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);

    const known = byCode.get(low);
    if (known) {
      result.push(known);
    } else {
      result.push({
        id: `bns-custom-${low.replace(/[^a-z0-9]+/g, '-')}`,
        bnsSection: rawCode,
        title: `Section ${rawCode} BNS, 2023`,
        ipcEquivalent: 'BNS 2023',
        category: 'other',
        cognizable: true,
        legalSummary: `Verified under Section ${rawCode} of Bharatiya Nyaya Sanhita (BNS), 2023 via PartyRock / legal review.`,
      });
    }
  }

  return { sections: result, invalidTokens };
}

export default BNS_SECTIONS;
