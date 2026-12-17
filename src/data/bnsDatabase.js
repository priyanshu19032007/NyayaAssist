/**
 * Bharatiya Nyaya Sanhita (BNS), 2023 Citizen Offence Database
 * Covers major offences commonly reported in India with plain-English summaries,
 * former IPC mappings, cognizable status under BNSS 2023, and English/Hinglish keywords.
 */

export const INCIDENT_CATEGORIES = [
  { id: 'theft', titleKey: 'catTheftTitle', descKey: 'catTheftDesc', badgeKey: 'catTheftSec' },
  { id: 'fraud', titleKey: 'catFraudTitle', descKey: 'catFraudDesc', badgeKey: 'catFraudSec' },
  { id: 'harassment', titleKey: 'catHarassmentTitle', descKey: 'catHarassmentDesc', badgeKey: 'catHarassmentSec' },
  { id: 'traffic', titleKey: 'catTrafficTitle', descKey: 'catTrafficDesc', badgeKey: 'catTrafficSec' },
  { id: 'assault', titleKey: 'catAssaultTitle', descKey: 'catAssaultDesc', badgeKey: 'catAssaultSec' },
  { id: 'other', titleKey: 'catOtherTitle', descKey: 'catOtherDesc', badgeKey: 'catOtherSec' },
];

export const BNS_SECTIONS = [
  {
    id: 'bns-303-2',
    bnsSection: '303(2)',
    title: 'Theft',
    ipcEquivalent: 'IPC 379',
    category: 'theft',
    cognizable: true,
    keywords: [
      'theft',
      'stolen',
      'stole',
      'steal',
      'chori',
      'chor',
      'mobile',
      'phone',
      'wallet',
      'purse',
      'bag',
      'bike',
      'scooter',
      'bicycle',
      'laptop',
      'pickpocket',
      'gayab',
      'missing',
      'चोरी',
      'चोर',
      'मोबाइल',
      'बाइक',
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
      'snatch',
      'snatching',
      'snatched',
      'jhaapta',
      'chheena',
      'chhina',
      'chain',
      'gold chain',
      'mangalsutra',
      'earring',
      'phone snatch',
      'bike rider',
      'pulled away',
      'grabbed',
      'lootera',
      'झपट्टा',
      'छीन',
      'चेन',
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
      'extortion',
      'blackmail',
      'vasooli',
      'rangdari',
      'ransom',
      'hafta',
      'threaten for money',
      'demand money',
      'video leak',
      'nude call',
      'sextortion',
      'paise maang',
      'forced payment',
      'coercion',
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
      'robbery',
      'robbed',
      'loot',
      'looted',
      'dakaiti',
      'weapon',
      'knife',
      'chaku',
      'gun',
      'pistol',
      'held at knifepoint',
      'beaten and robbed',
      'bandook',
      'highway robbery',
      'cash loot',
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
      'breach of trust',
      'amanat',
      'entrusted',
      'kept my money',
      'refused to return',
      'wapas nahi',
      'goldsmith',
      'tenant kept',
      'employer fraud',
      'deposit',
      'misappropriated',
      'partner cheated',
      'bharosa toda',
      'pledged',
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
      'cheating',
      'fraud',
      'scam',
      'upi',
      'paytm',
      'phonepe',
      'gpay',
      'otp',
      'dhoka',
      'thagi',
      'cyber',
      'kyc',
      'fake link',
      'phishing',
      'olx',
      'bank fraud',
      'account hacked',
      'qr code',
      'ठगी',
      'धोखा',
      'धोखाधड़ी',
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
      'forgery',
      'forged',
      'fake signature',
      'nakli sign',
      'fake document',
      'farzi',
      'jaali',
      'stamp paper',
      'fake certificate',
      'property papers',
      'altered cheque',
      'fabricated',
      'impersonated signature',
      'kagaz',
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
      'defamation',
      'defame',
      'badnaam',
      'maanhani',
      'izzat',
      'false rumour',
      'fake post',
      'social media slander',
      'whatsapp group',
      'reputation',
      'false accusation',
      'character assassination',
      'morphed image',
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
      'threat',
      'threatened',
      'dhamki',
      'jaan se marne',
      'kill me',
      'intimidation',
      'scare',
      'darana',
      'warning',
      'harm family',
      'abusive call',
      'goonda',
      'bully',
      'blackmail threat',
      'धमकी',
    ],
    legalSummary:
      'Threatening a person with physical injury, property damage, or harm to their family or reputation to cause fear or force action.',
  },
  {
    id: 'bns-115',
    bnsSection: '115',
    title: 'Voluntarily Causing Hurt',
    ipcEquivalent: 'IPC 323',
    category: 'assault',
    cognizable: false,
    keywords: [
      'hurt',
      'slap',
      'slapped',
      'hit',
      'beaten',
      'marpeet',
      'maara',
      'thappad',
      'punch',
      'punched',
      'assault',
      'fight',
      'jhagda',
      'bruise',
      'pain',
      'pushed',
      'मारपीट',
      'हमला',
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
      'grievous',
      'fracture',
      'broken bone',
      'haddi toot',
      'blood',
      'bleeding',
      'khoon',
      'hospital',
      'stitches',
      'head injury',
      'rod',
      'lathi',
      'iron rod',
      'severe injury',
      'tooth broken',
      'unconscious',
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
      'stopped me',
      'blocked way',
      'rasta roka',
      'restraint',
      'locked in',
      'band kar diya',
      'prevented from leaving',
      'held hostage',
      'gherav',
      'gate locked',
      'obstructed',
      'not letting go',
      'confined',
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
      'rash driving',
      'overspeeding',
      'tez gaadi',
      'hit and run',
      'accident',
      'takkar',
      'car hit',
      'truck',
      'bus',
      'auto',
      'wrong side',
      'drunk driving',
      'reckless',
      'highway',
      'negligent driving',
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
      'injured in accident',
      'pedestrian hit',
      'cyclist hit',
      'neglect',
      'laparwahi',
      'unsafe',
      'electric wire',
      'open pit',
      'construction fall',
      'simple injury accident',
      'collision',
      'crash injury',
      'hurt by vehicle',
    ],
    legalSummary:
      'Causing hurt to a person through a rash or negligent act (including road collisions or unsafe construction) that endangers human life.',
  },
  {
    id: 'bns-85',
    bnsSection: '85',
    title: 'Domestic Cruelty (Husband or Relatives)',
    ipcEquivalent: 'IPC 498A',
    category: 'harassment',
    cognizable: true,
    keywords: [
      'dowry',
      'dahej',
      'husband',
      'in-laws',
      'sasural',
      'pati',
      'domestic violence',
      'cruelty',
      'gharelu hinsa',
      'harassed for money',
      'thrown out of house',
      'marital abuse',
      'torture at home',
      'stridhan',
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
      'modesty',
      'touched inappropriately',
      'groped',
      'molest',
      'chhedkhani',
      'chedchad',
      'bad touch',
      'pulled dupatta',
      'grabbed hand',
      'woman assaulted',
      'bus harassment',
      'metro touch',
      'indecent assault',
      'छेड़छाड़',
      'छेड़खानी',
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
      'sexual harassment',
      'lewd',
      'obscene',
      'ashleel',
      'gande messages',
      'dirty photos',
      'workplace harassment',
      'boss',
      'unwelcome advances',
      'sexual favour',
      'catcalling',
      'eve teasing',
      'sexually explicit',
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
      'stalking',
      'stalk',
      'following me',
      'peecha',
      'pichha',
      'waiting outside',
      'tracking',
      'repeated calls',
      'fake instagram',
      'cyber stalking',
      'watching home',
      'harassing online',
      'blocked number',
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
      'trespass',
      'entered house',
      'ghus gaya',
      'ghuspaith',
      'broke lock',
      'taala toda',
      'illegal entry',
      'kabza',
      'land grab',
      'forcibly entered',
      'shop break in',
      'boundary wall',
      'plot occupied',
      'intruder',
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
      'damage',
      'damaged',
      'vandalism',
      'todphod',
      'tod diya',
      'broke car',
      'windshield',
      'mirror broken',
      'burnt',
      'aag lagayi',
      'destroyed',
      'nuksan',
      'crop damaged',
      'gate broken',
      'glass shattered',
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
      'nuisance',
      'loudspeaker',
      'noise',
      'shor',
      'blocked road',
      'garbage',
      'kachra',
      'drainage',
      'illegal parking',
      'smoke',
      'pollution',
      'drunk in public',
      'hangama',
      'creating scene',
      'neighbourhood disturbance',
    ],
    legalSummary:
      'Any illegal act or omission causing common injury, danger, obstruction, or serious annoyance to neighbours or the general public.',
  },
];

/**
 * Detects top relevant BNS 2023 sections based on narrative keywords + selected category.
 * Returns sections sorted descending by relevance score.
 */
export function detectBnsSections(narrativeText = '', selectedCategory = '') {
  const normalized = String(narrativeText || '').toLowerCase();
  const cleanTokens = new Set(
    normalized
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  const scored = BNS_SECTIONS.map((section) => {
    let score = 0;
    const matchedKeywords = [];

    if (
      selectedCategory &&
      selectedCategory !== 'other' &&
      (section.category === selectedCategory ||
        (selectedCategory === 'assault' && section.id === 'bns-329'))
    ) {
      score += section.category === selectedCategory ? 4 : 2;
    }

    for (const kw of section.keywords) {
      const lowerKw = kw.toLowerCase();
      if (lowerKw.includes(' ')) {
        if (normalized.includes(lowerKw)) {
          score += 4;
          matchedKeywords.push(kw);
        }
      } else if (cleanTokens.has(lowerKw)) {
        score += 3;
        matchedKeywords.push(kw);
      } else if (lowerKw.length >= 4 && normalized.includes(lowerKw)) {
        score += 2;
        matchedKeywords.push(kw);
      }
    }

    return {
      ...section,
      matchScore: score,
      matchedKeywords,
    };
  });

  // Prioritize sections with actual keyword matches or matching category
  const relevant = scored
    .filter((item) => item.matchScore > 0)
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      // Prefer cognizable or keyword-matched entries on tie
      if (b.matchedKeywords.length !== a.matchedKeywords.length) {
        return b.matchedKeywords.length - a.matchedKeywords.length;
      }
      return Number(b.cognizable) - Number(a.cognizable);
    });

  if (relevant.length > 0) {
    // If there are strong keyword matches (>= 6), prioritize those up to 4 items
    const strong = relevant.filter((item) => item.matchedKeywords.length > 0);
    if (strong.length > 0) {
      return strong.slice(0, 4);
    }
    return relevant.slice(0, 3);
  }

  // Fallback to default core theft/fraud/assault suggestions if nothing selected or typed
  return scored.slice(0, 3);
}

export default BNS_SECTIONS;
