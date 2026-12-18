import {
  BNS_SECTIONS,
  PENDING_CLASSIFICATION_LABEL,
  detectBnsSections,
  getRequiredDocumentsForCategory,
} from '../data/bnsDatabase.js';

const HINGLISH_MARKERS = new Set([
  'mera', 'meri', 'mere', 'humara', 'hamara', 'chori', 'gaya', 'gayi', 'gaye',
  'hua', 'hui', 'raha', 'rahi', 'rahe', 'kal', 'aaj', 'parso', 'raat', 'subah',
  'shaam', 'baje', 'ghar', 'dukaan', 'rasta', 'gaadi', 'paise', 'paisa', 'rupaiye',
  'rupay', 'thana', 'ladka', 'ladki', 'aadmi', 'bhai', 'dost', 'kar', 'karna',
  'kiya', 'diya', 'liya', 'lekar', 'bhag', 'bhaag', 'chheen', 'chhina', 'dhoka',
  'thagi', 'dhamki', 'marpeet', 'maara', 'peecha', 'chhedkhani', 'dahej', 'takkar',
  'nuksan', 'todphod', 'kabza', 'nakli', 'farzi', 'jaali', 'sirf', 'mazak', 'mazaak',
  'nahi', 'nhi', 'kuch', 'koi', 'kisi', 'mujhe', 'humko', 'apna', 'apne',
  'hai', 'hain', 'tha', 'thi', 'hoon', 'hu', 'par', 'mein', 'bhi', 'aur', 'bahut',
]);

const LONG_KEYBOARD_MASH_PATTERNS = [
  'asdfg', 'sdfgh', 'dfghj', 'fghjk', 'ghjkl',
  'qwert', 'werty', 'ertyu', 'rtyui', 'tyuio', 'yuiop',
  'zxcvb', 'xcvbn', 'cvbnm',
  'qazws', 'wsxed', 'edcrf',
  'qwerty', 'asdfgh', 'zxcvbn', '123456', 'abcdef',
];

const COMPACT_MASH_PATTERNS = ['qwerty', 'asdfgh', 'zxcvbn', '123456', 'abcdef'];

const PURE_MASH_TOKEN_RX =
  /^(?:asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm|qazw|wsxe|edcr)+$/i;

const SHORT_ABBREVIATION_SET = new Set([
  'olx', 'pdf', 'upi', 'otp', 'kyc', 'atm', 'fir', 'sho', 'bns', 'ipc', 'bnss',
  'cctv', 'imei', 'gps', 'sms', 'sim', 'url', 'pin', 'cvv', 'emi', 'noc', 'mlc',
  'rc', 'dl', 'id', 'sbi', 'hdfc', 'icici', 'pnb', 'bob', 'boi', 'kotak', 'axis',
  'idfc', 'rbl', 'paytm', 'gpay', 'phonepe', 'bhim', 'npci', 'uidai', 'rto', 'ncr',
  'bhk', 'rk', 'sqft', 'utr', 'txn', 'trn', 'imps', 'neft', 'rtgs', 'ifsc', 'pnr',
  'awb', 'pan', 'gst', 'uid', 'crn', 'ack', 'ord', 'inv', 'qr', 'pos', 'cod',
  'whatsapp', 'telegram', 'instagram', 'facebook', 'youtube', 'amazon', 'flipkart',
  'meesho', 'swiggy', 'zomato', 'quikr', 'jio', 'airtel', 'bsnl', 'vi',
]);

const EXPLICIT_FAKE_OR_TEST_PHRASES = [
  'just testing', 'only testing', 'testing 123', 'test 123', 'test fir',
  'test complaint', 'fake complaint', 'fake fir', 'just checking', 'only checking',
  'checking the app', 'checking app', 'lorem ipsum', 'just a prank', 'this is a prank',
  'prank hai', 'just a joke', 'joke tha', 'mazak tha', 'mazak kar raha',
  'mazaak kar raha', 'ye sirf test', 'sirf test hai', 'test kar raha', 'check kar raha',
  'timepass', 'time pass', 'केवल टेस्ट', 'सिर्फ टेस्ट', 'मजाक कर रहा',
  'मज़ाक कर रहा', 'फेक शिकायत', 'यह परीक्षण है',
];

const INCIDENT_INDICATORS = new Set([
  'theft', 'stolen', 'stole', 'steal', 'snatch', 'snatched', 'snatching', 'rob', 'robbed',
  'robbery', 'loot', 'looted', 'fraud', 'scam', 'cheat', 'cheated', 'cheating', 'upi',
  'phishing', 'hack', 'hacked', 'otp', 'kyc', 'extort', 'extortion', 'blackmail',
  'forge', 'forged', 'forgery', 'fake', 'threat', 'threaten', 'threatened', 'intimidat',
  'hurt', 'hit', 'slap', 'slapped', 'punch', 'punched', 'beat', 'beaten', 'assault',
  'attack', 'attacked', 'injur', 'injury', 'blood', 'bleed', 'fracture', 'hospital',
  'accident', 'crash', 'collid', 'collision', 'rash', 'drunk', 'harass', 'harassment',
  'molest', 'modesty', 'stalk', 'stalking', 'follow', 'followed', 'dowry', 'cruelty',
  'domestic', 'trespass', 'broke', 'broken', 'damage', 'damaged', 'vandal', 'nuisance',
  'noise', 'garbage', 'drain', 'encroach', 'missing', 'lost', 'kidnap', 'abduct',
  'murder', 'kill', 'weapon', 'knife', 'gun', 'pistol', 'bribe', 'corrupt',
  'money', 'cash', 'rupee', 'rs', 'inr', 'bank', 'account', 'phone', 'mobile', 'iphone',
  'laptop', 'bike', 'scooter', 'car', 'vehicle', 'chain', 'gold', 'jewel', 'wallet',
  'purse', 'bag', 'watch', 'document', 'property', 'house', 'shop', 'wall', 'gate',
  'bite', 'bitten', 'bit', 'dog', 'animal', 'pet', 'neighbour', 'neighbor', 'landlord',
  'tenant', 'builder', 'contractor', 'employer', 'salary', 'unpaid', 'dues', 'rent',
  'water', 'electricity', 'supply', 'refuse', 'refused', 'blocked', 'insult', 'abuse',
  'abused', 'defame', 'defamed', 'lock', 'locked', 'poison', 'fire', 'burn', 'burnt',
  'scratched', 'biker', 'driver', 'online', 'order', 'parcel', 'courier', 'doctor',
  'chori', 'chor', 'chheen', 'chhina', 'jhaapta', 'lut', 'dhoka', 'thagi',
  'vasooli', 'dhamki', 'marpeet', 'maara', 'thappad', 'khoon', 'takkar', 'chhedkhani',
  'chedchad', 'peecha', 'pichha', 'dahej', 'ghus', 'taala', 'kabza', 'todphod', 'nuksan',
  'shor', 'kachra', 'gayab', 'paise', 'paisa', 'gaadi', 'dukaan', 'farzi', 'nakli',
  'kaat', 'kaata', 'kutta', 'kutte', 'paani', 'bijli', 'kiraya', 'malik', 'gali', 'jhagda',
  'police', 'fir', 'complaint', 'incident', 'victim', 'suspect', 'accused', 'cctv',
  'chot', 'chaku', 'bandook', 'katal',
  'चोरी', 'चोर', 'छीन', 'लूट', 'ठगी', 'धोखा', 'धमकी', 'मारपीट', 'चोट', 'खून', 'टक्कर',
  'दुर्घटना', 'छेड़छाड़', 'पीछा', 'दहेज', 'कब्जा', 'तोड़फोड़', 'नुकसान', 'हंगामा', 'गुम', 'गायब',
  'पुलिस', 'शिकायत', 'अपराध', 'मोबाइल', 'बाइक', 'गाड़ी', 'पैसे', 'बैंक', 'काटा', 'कुत्ता',
]);

const CASUAL_OR_TEST_WORDS = new Set([
  'hi', 'hello', 'hey', 'helo', 'hii', 'hiii', 'bro', 'dude', 'friend', 'friends',
  'good', 'morning', 'evening', 'night', 'how', 'are', 'you', 'whats', 'what', 'up',
  'test', 'testing', 'tester', 'demo', 'sample', 'check', 'checking', 'trial',
  'prank', 'joke', 'jokes', 'funny', 'haha', 'hahaha', 'hehe', 'lol', 'lmao', 'rofl',
  'nice', 'cool', 'weather', 'sunny', 'rain', 'chai', 'coffee', 'pizza', 'cricket',
  'movie', 'song', 'sleep', 'bored', 'timepass', 'bakwas', 'faltu', 'mazaak', 'mazak',
  'kya', 'haal', 'chal', 'sab', 'badhiya', 'theek', 'mausam', 'accha', 'pi', 'rahe',
]);

const VALID_RTO_PREFIXES = new Set([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN', 'GA', 'GJ', 'HP', 'HR',
  'JH', 'JK', 'KA', 'KL', 'LA', 'LD', 'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR',
  'PB', 'PY', 'RJ', 'SK', 'TN', 'TR', 'TS', 'UK', 'UP', 'WB',
]);

const EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'icloud.com',
  'protonmail.com', 'rediffmail.com', 'live.com', 'example.in', 'example.com',
]);

function getIstTodayDate() {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs);
}

function formatDateOffsetIso(daysOffset) {
  const d = getIstTodayDate();
  d.setUTCDate(d.getUTCDate() + daysOffset);
  return d.toISOString().split('T')[0];
}

export function extractUniversalEntitiesOffline(narrative = '', formData = {}) {
  const text = String(narrative || '').trim();
  if (!text) {
    return {
      incidentDate: null,
      incidentTime: null,
      placeOfOccurrence: null,
      accusedDetails: null,
    };
  }

  let incidentDate = null;
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  const dmyMatch = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](20\d{2})\b/);
  if (isoMatch) {
    incidentDate = isoMatch[1];
  } else if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      incidentDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  } else {
    const low = text.toLowerCase();
    if (/\b(day before yesterday|parso)\b/.test(low)) {
      incidentDate = formatDateOffsetIso(-2);
    } else if (/\b(yesterday|last night|kal)\b/.test(low)) {
      incidentDate = formatDateOffsetIso(-1);
    } else if (/\b(today|this morning|tonight|aaj)\b/.test(low)) {
      incidentDate = formatDateOffsetIso(0);
    }
  }

  let incidentTime = null;
  const timeAmPm = text.match(/\b(\d{1,2}(?::\d{2})?\s?(?:am|pm|a\.m\.|p\.m\.))\b/i);
  const bajeMatch = text.match(/\b(\d{1,2})\s*baje\b/i);
  if (timeAmPm) {
    incidentTime = timeAmPm[1].replace(/\s+/g, ' ').toUpperCase();
  } else if (bajeMatch) {
    incidentTime = `${bajeMatch[1]} baje`;
  }

  const clues = [];
  const seen = new Set();

  const plateRx = /\b([A-Za-z]{2})[\s-]?(\d{1,2})[\s-]?([A-Za-z]{1,3})[\s-]?(\d{4})\b/g;
  let plateMatch = plateRx.exec(text);
  while (plateMatch) {
    const prefix = plateMatch[1].toUpperCase();
    if (VALID_RTO_PREFIXES.has(prefix)) {
      const formatted = `${prefix}-${plateMatch[2].padStart(2, '0')}-${plateMatch[3].toUpperCase()}-${plateMatch[4]}`;
      if (!seen.has(formatted)) {
        seen.add(formatted);
        clues.push(`Vehicle ${formatted}`);
      }
    }
    plateMatch = plateRx.exec(text);
  }

  const upiRx = /\b([A-Za-z0-9.\-_]{2,40}@[a-zA-Z]{2,20})\b/g;
  let upiMatch = upiRx.exec(text);
  while (upiMatch) {
    const candidate = upiMatch[1];
    const domain = candidate.split('@')[1]?.toLowerCase() || '';
    if (!EMAIL_DOMAINS.has(domain) && !seen.has(candidate)) {
      seen.add(candidate);
      clues.push(`UPI ID ${candidate}`);
    }
    upiMatch = upiRx.exec(text);
  }

  const reporterDigits = String(formData?.reporterPhone || '').replace(/\D/g, '');
  const phoneRx = /(?<!\d)(?:\+91[\s-]?|0)?([6-9]\d{9})(?!\d)/g;
  let phoneMatch = phoneRx.exec(text);
  while (phoneMatch) {
    const num = phoneMatch[1];
    if (num !== reporterDigits && !seen.has(num)) {
      seen.add(num);
      clues.push(`Phone ${num}`);
    }
    phoneMatch = phoneRx.exec(text);
  }

  return {
    incidentDate,
    incidentTime,
    placeOfOccurrence: null,
    accusedDetails: clues.length > 0 ? clues.join(', ') : null,
  };
}

function tokenizeMultilingual(text) {
  return String(text || '')
    .split(/[\s,.;:!?()[\]{}"'“”‘’/\\|<>~`@#$%^&*_+=—–।॥-]+/)
    .filter(Boolean);
}

function stripValidComplaintTokensForGibberish(rawText = '') {
  let s = String(rawText || '');
  s = s.replace(/(?<![\w.])[\w.+-]{1,64}@[a-zA-Z0-9-]{2,32}(?:\.[a-zA-Z]{2,10})?(?![\w.])/g, ' ');
  s = s.replace(/(?:₹|Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?(?:\s*\/-)?/gi, ' ');
  s = s.replace(/\b\d[\d,]*(?:\.\d+)?(?:\s*\/-)?\s*(?:rs\.?|inr|rupees?|rupay|rupaiye)\b/gi, ' ');
  s = s.replace(/\b\d{1,3}(?:,\d{2,3})+\b/g, ' ');
  s = s.replace(/\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/g, ' ');
  s = s.replace(/\b\d{1,2}:\d{2}(?:\s*(?:am|pm|a\.m\.|p\.m\.))?\b/gi, ' ');
  s = s.replace(/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/g, ' ');
  s = s.replace(/(?<!\d)0[6-9]\d{9}(?!\d)/g, ' ');
  s = s.replace(
    /\b(?:UTR|TXN|TRN|IMPS|NEFT|RTGS|REF|IFSC|PNR|AWB|IMEI|CRN|ACK|ORD|ORDER|INV|UPI|UID|PAN|GST|FIR|MLC)[-_:#/]?[A-Z0-9]{3,}\b/gi,
    ' '
  );
  s = s.replace(/\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{3,4}\b/gi, ' ');
  s = s.replace(/\b(?=[A-Z0-9_-]*\d{4,})[A-Z0-9_-]{5,}\b/gi, ' ');
  s = s.replace(/\b\d{1,3}[a-zA-Z]{1,4}\b/g, ' ');
  s = s.replace(/\b[A-Za-z]{2,12}\b/g, (word) => {
    const low = word.toLowerCase();
    if (SHORT_ABBREVIATION_SET.has(low)) return ' ';
    if (
      word === word.toUpperCase() &&
      word.length <= 5 &&
      /[AEIOUY]/.test(word) &&
      !PURE_MASH_TOKEN_RX.test(low)
    ) {
      return ' ';
    }
    return word;
  });
  return s;
}

function isConsonantHeavyLatinMash(alpha = '') {
  if (!alpha || alpha.length < 6) return false;
  return !/[aeiouy]/.test(alpha) || /[bcdfghjklmnpqrstvwxz]{5,}/.test(alpha);
}

function classifyComplaintProseTokens(rawText = '') {
  const stripped = stripValidComplaintTokensForGibberish(rawText);
  const tokens = tokenizeMultilingual(stripped).filter((tok) => /\p{L}/u.test(tok));
  const realWords = [];
  const mashWords = [];

  for (const tok of tokens) {
    const hasNonAscii = /[^\x00-\x7F]/.test(tok);
    if (hasNonAscii) {
      if (!/(.)\1{4,}/u.test(tok.toLowerCase())) {
        realWords.push(tok);
      }
      continue;
    }

    const asciiAlnum = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    const alpha = asciiAlnum.replace(/[^a-z]/g, '');
    if (!alpha) continue;

    const isMash =
      LONG_KEYBOARD_MASH_PATTERNS.some((pat) => asciiAlnum.includes(pat)) ||
      (alpha.length >= 4 && PURE_MASH_TOKEN_RX.test(alpha)) ||
      isConsonantHeavyLatinMash(alpha);

    if (isMash) {
      mashWords.push(tok);
    } else if (
      alpha.length >= 2 &&
      !CASUAL_OR_TEST_WORDS.has(alpha) &&
      (HINGLISH_MARKERS.has(alpha) || INCIDENT_INDICATORS.has(alpha) || /[aeiouy]/i.test(alpha))
    ) {
      realWords.push(tok);
    }
  }

  return { stripped, tokens, realWords, mashWords };
}

function hasKeyboardMash(rawText = '') {
  const raw = String(rawText || '');
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (COMPACT_MASH_PATTERNS.some((pat) => compact.includes(pat))) {
    return true;
  }

  const tokens = tokenizeMultilingual(raw);
  for (const tok of tokens) {
    const asciiAlnum = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!asciiAlnum) continue;
    if (LONG_KEYBOARD_MASH_PATTERNS.some((pat) => asciiAlnum.includes(pat))) {
      return true;
    }
    const alphaOnly = asciiAlnum.replace(/[^a-z]/g, '');
    if (alphaOnly.length >= 4 && PURE_MASH_TOKEN_RX.test(alphaOnly)) {
      return true;
    }
  }
  return false;
}

export function detectComplaintLanguage(text) {
  const raw = String(text || '');
  const counts = {
    'Devanagari (Hindi/Marathi/Nepali/Sanskrit)': 0,
    'Bengali / Assamese': 0,
    'Punjabi (Gurmukhi)': 0,
    Gujarati: 0,
    Odia: 0,
    Tamil: 0,
    Telugu: 0,
    Kannada: 0,
    Malayalam: 0,
    'Urdu / Kashmiri / Sindhi': 0,
    'Santali (Ol Chiki)': 0,
    'Manipuri (Meitei Mayek)': 0,
  };
  let latinCount = 0;

  for (const ch of raw) {
    const cp = ch.codePointAt(0) || 0;
    if (cp >= 0x0900 && cp <= 0x097f) counts['Devanagari (Hindi/Marathi/Nepali/Sanskrit)'] += 1;
    else if (cp >= 0x0980 && cp <= 0x09ff) counts['Bengali / Assamese'] += 1;
    else if (cp >= 0x0a00 && cp <= 0x0a7f) counts['Punjabi (Gurmukhi)'] += 1;
    else if (cp >= 0x0a80 && cp <= 0x0aff) counts.Gujarati += 1;
    else if (cp >= 0x0b00 && cp <= 0x0b7f) counts.Odia += 1;
    else if (cp >= 0x0b80 && cp <= 0x0bff) counts.Tamil += 1;
    else if (cp >= 0x0c00 && cp <= 0x0c7f) counts.Telugu += 1;
    else if (cp >= 0x0c80 && cp <= 0x0cff) counts.Kannada += 1;
    else if (cp >= 0x0d00 && cp <= 0x0d7f) counts.Malayalam += 1;
    else if ((cp >= 0x0600 && cp <= 0x06ff) || (cp >= 0x0750 && cp <= 0x077f)) {
      counts['Urdu / Kashmiri / Sindhi'] += 1;
    } else if (cp >= 0x1c50 && cp <= 0x1c7f) counts['Santali (Ol Chiki)'] += 1;
    else if ((cp >= 0xabc0 && cp <= 0xabff) || (cp >= 0xaae0 && cp <= 0xaaff)) {
      counts['Manipuri (Meitei Mayek)'] += 1;
    } else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      latinCount += 1;
    }
  }

  let topScript = '';
  let topScore = 0;
  for (const [label, score] of Object.entries(counts)) {
    if (score > topScore) {
      topScore = score;
      topScript = label;
    }
  }
  if (topScore >= 3) return topScript;

  const tokens = tokenizeMultilingual(raw.toLowerCase());
  if (tokens.some((tok) => HINGLISH_MARKERS.has(tok))) return 'Hinglish';
  if (latinCount > 0) return 'English';
  return 'Unknown';
}

function hasGibberishLatinMash(tokens) {
  const latinWords = tokens
    .filter((tok) => /^[\p{L}\p{N}]+$/u.test(tok) && /[a-z]/i.test(tok) && !/[^\x00-\x7F]/.test(tok))
    .map((tok) => tok.toLowerCase().replace(/[^a-z]/g, ''))
    .filter(Boolean);

  if (latinWords.length === 0) return false;
  let mashCount = 0;
  for (const word of latinWords) {
    if (isConsonantHeavyLatinMash(word)) {
      mashCount += 1;
    }
  }
  return mashCount >= Math.max(1, Math.ceil(latinWords.length / 2));
}

function hasIncidentSignal(text, category = '') {
  const normalized = String(text || '').toLowerCase();
  const tokens = tokenizeMultilingual(normalized);
  for (const tok of tokens) {
    if (INCIDENT_INDICATORS.has(tok)) return true;
    for (const stem of INCIDENT_INDICATORS) {
      if (stem.length >= 5 && tok.startsWith(stem)) return true;
    }
  }
  for (const ind of INCIDENT_INDICATORS) {
    if (/[^\x00-\x7F]/.test(ind) && normalized.includes(ind)) return true;
  }
  return detectBnsSections(normalized, category).length > 0;
}

const DUMMY_ADDRESS_WORDS = new Set([
  'home', 'house', 'ghar', 'abc', 'abcd', 'asdf', 'asdfgh', 'qwerty', 'xyz',
  'test', 'testing', 'sample', 'none', 'nothing', 'na', 'n/a', 'unknown', 'address',
  'nil', 'null', 'fake', 'demo',
]);

export function validateMeaningfulAddress(
  addressStr = '',
  fieldLabel = 'Address',
  options = {}
) {
  const { optional = false } = options || {};
  const raw = String(addressStr || '').trim();
  if (!raw) {
    if (optional) {
      return { isValid: true, reason: '', code: '' };
    }
    return { isValid: false, reason: `${fieldLabel} is required.`, code: 'REQUIRED' };
  }

  const pinCandidate = raw.replace(/\s+/g, '');
  if (/^\d{6}$/.test(pinCandidate)) {
    return {
      isValid: false,
      code: 'PIN_ONLY',
      reason: "Tap 'By PIN' to pick your area, or add your village/colony name.",
    };
  }

  const meaningful = raw.match(/[\p{L}\p{M}\p{N}]/gu) || [];
  if (meaningful.length < 2) {
    return {
      isValid: false,
      code: 'TOO_SHORT',
      reason: `${fieldLabel} must be at least 2 characters (e.g. a village, town, or landmark).`,
    };
  }

  const words = tokenizeMultilingual(raw).filter((tok) => /\p{L}/u.test(tok));
  if (words.length < 1) {
    return {
      isValid: false,
      code: 'NO_PLACE_NAME',
      reason: `${fieldLabel} must include at least one valid place or town name.`,
    };
  }

  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (/(\p{L})\1{4,}/u.test(compact) || hasKeyboardMash(raw)) {
    return {
      isValid: false,
      code: 'INVALID_PATTERN',
      reason: `${fieldLabel} appears invalid. Please enter a real village, town, street, or landmark.`,
    };
  }

  const nonDummy = words.filter((w) => !DUMMY_ADDRESS_WORDS.has(w.toLowerCase()));
  if (nonDummy.length === 0) {
    return {
      isValid: false,
      code: 'DUMMY_TEXT',
      reason: `${fieldLabel} cannot be placeholder text like "home", "abc", or "asdf".`,
    };
  }

  return { isValid: true, reason: '', code: '' };
}

export function validateFullName(nameStr = '') {
  const raw = String(nameStr || '').trim();
  if (!raw) {
    return {
      isValid: false,
      code: 'REQUIRED',
      title: 'Full Name Required',
      message: 'Please enter your full name.',
    };
  }

  const letters = raw.match(/\p{L}/gu) || [];
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (letters.length < 2) {
    return {
      isValid: false,
      code: 'INVALID_NAME',
      title: 'Valid Full Name Required',
      message: 'Please enter your real name (at least 2 letters).',
    };
  }

  if (/(\p{L})\1{4,}/u.test(compact) || hasKeyboardMash(raw)) {
    return {
      isValid: false,
      code: 'INVALID_NAME',
      title: 'Valid Full Name Required',
      message: 'Please enter your real full name without random keyboard characters.',
    };
  }

  return { isValid: true, code: '', title: '', message: '' };
}

export function validateMobileNumber(mobileStr = '', options = {}) {
  const { optional = true } = options || {};
  const raw = String(mobileStr || '').trim();
  if (!raw) {
    if (optional) {
      return { isValid: true, code: '', title: '', message: '' };
    }
    return {
      isValid: false,
      code: 'REQUIRED',
      title: 'Mobile Number Required',
      message: 'Please enter your 10-digit mobile number.',
    };
  }

  const digits = raw.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      isValid: false,
      code: 'INVALID_MOBILE',
      title: 'Valid Mobile Number Required',
      message:
        'Please enter a valid 10-digit Indian mobile number starting with 6–9, or leave it blank.',
    };
  }

  return { isValid: true, code: '', title: '', message: '' };
}

export function validateDetailsForm(formData = {}, options = {}) {
  const errors = {};
  const ordered = [];
  const pushError = (entry) => {
    errors[entry.field] = entry;
    ordered.push(entry);
  };

  const nameCheck = validateFullName(formData.reporterName);
  if (!nameCheck.isValid) {
    pushError({
      field: 'fullName',
      title: nameCheck.title,
      message: nameCheck.message,
      code: nameCheck.code,
    });
  }

  const mobileCheck = validateMobileNumber(formData.reporterPhone, { optional: true });
  if (!mobileCheck.isValid) {
    pushError({
      field: 'mobile',
      title: mobileCheck.title,
      message: mobileCheck.message,
      code: mobileCheck.code,
    });
  }

  const residentialRaw = String(formData.reporterAddress || '').trim();
  if (residentialRaw) {
    const resCheck = validateMeaningfulAddress(residentialRaw, 'Residential Address', {
      optional: true,
    });
    if (!resCheck.isValid) {
      pushError({
        field: 'residentialAddress',
        title:
          resCheck.code === 'PIN_ONLY'
            ? 'Select Area or Add Address'
            : 'Valid Residential Address Required',
        message: resCheck.reason,
        code: resCheck.code,
      });
    }
  }

  const locRaw = String(formData.location || '').trim();
  const locCheck = validateMeaningfulAddress(locRaw, 'Place / Landmark', { optional: false });
  if (!locCheck.isValid) {
    pushError({
      field: 'incidentLocation',
      title:
        locCheck.code === 'REQUIRED'
          ? 'Place / Landmark Required'
          : locCheck.code === 'PIN_ONLY'
          ? 'Select Area or Add Place / Landmark'
          : 'Valid Place / Landmark Required',
      message:
        locCheck.code === 'REQUIRED'
          ? 'Please enter the incident place, village, street, or landmark.'
          : locCheck.reason,
      code: locCheck.code,
    });
  }

  const descCheck = validateComplaintInput(formData.narrative);
  if (!descCheck.isValid) {
    pushError({
      field: 'description',
      title: options.descriptionErrorTitle || 'Valid Incident Description Required',
      message: descCheck.rejectionReason,
      code: 'INVALID_DESCRIPTION',
    });
  }

  return {
    isValid: ordered.length === 0,
    errors,
    firstError: ordered[0] || null,
  };
}

function buildInvalidValidation(detectedLanguage, reason) {
  return {
    isValid: false,
    is_valid_complaint: false,
    detectedLanguage,
    detected_language: detectedLanguage,
    rejectionReason: reason,
    rejection_reason: reason,
  };
}

export function validateComplaintInput(text, options = {}) {
  const raw = String(text || '').trim();
  const category = String(options?.category || '');
  const detectedLanguage = detectComplaintLanguage(raw);

  if (!raw) {
    return buildInvalidValidation(
      detectedLanguage,
      'Complaint description is empty. Please describe the actual incident.'
    );
  }

  const lettersAndMarks = raw.match(/[\p{L}\p{M}]/gu) || [];
  const meaningfulChars = raw.match(/[\p{L}\p{M}\p{N}]/gu) || [];

  if (lettersAndMarks.length < 8) {
    return buildInvalidValidation(
      detectedLanguage,
      'Input contains mostly numbers, symbols, or emojis. Please write your complaint in words.'
    );
  }

  if (meaningfulChars.length < 15) {
    return buildInvalidValidation(
      detectedLanguage,
      'Complaint description is too short (minimum 15 meaningful characters). Please clearly explain what happened.'
    );
  }

  const words = tokenizeMultilingual(raw).filter((tok) => /\p{L}/u.test(tok));
  if (words.length < 3) {
    return buildInvalidValidation(
      detectedLanguage,
      'Please write at least 3 meaningful words describing what happened, where, and when.'
    );
  }

  const normalized = raw.toLowerCase();
  if (EXPLICIT_FAKE_OR_TEST_PHRASES.some((phrase) => normalized.includes(phrase))) {
    return buildInvalidValidation(
      detectedLanguage,
      'Test, prank, or joke entries cannot be submitted as an official FIR complaint.'
    );
  }

  const compact = normalized.replace(/\s+/g, '');
  if (/(.)\1{4,}/u.test(compact)) {
    return buildInvalidValidation(
      detectedLanguage,
      'Repeated character spam detected. Please enter a genuine incident description.'
    );
  }

  const uniqueLetters = new Set(
    (raw.match(/\p{L}/gu) || []).map((c) => c.toLowerCase())
  );
  if (uniqueLetters.size < 4) {
    return buildInvalidValidation(
      detectedLanguage,
      'Input appears to be repetitive text rather than a real complaint.'
    );
  }

  const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
  if (uniqueWords.size === 1 || (words.length >= 5 && uniqueWords.size <= 2)) {
    return buildInvalidValidation(
      detectedLanguage,
      'Repeated word spam detected. Please describe the real incident clearly.'
    );
  }

  const { stripped, tokens: proseTokens, realWords, mashWords } =
    classifyComplaintProseTokens(raw);
  const matchedBns = detectBnsSections(raw, category);
  const hasRealWordsAndBns =
    realWords.length >= 3 && mashWords.length < realWords.length && matchedBns.length > 0;

  if ((hasKeyboardMash(stripped) || hasGibberishLatinMash(proseTokens)) && !hasRealWordsAndBns) {
    return buildInvalidValidation(
      detectedLanguage,
      'Gibberish or random keyboard input detected. Please describe the actual incident in English, Hinglish, or an Indian language.'
    );
  }

  if (!hasIncidentSignal(normalized, category)) {
    const casualHits = words.filter((w) => CASUAL_OR_TEST_WORDS.has(w.toLowerCase())).length;
    if (
      casualHits >= 2 ||
      casualHits / words.length >= 0.45 ||
      detectedLanguage === 'English' ||
      detectedLanguage === 'Hinglish'
    ) {
      return buildInvalidValidation(
        detectedLanguage,
        'No actionable incident, loss, threat, or dispute was detected. Please clearly describe what happened so an FIR draft can be generated.'
      );
    }
  }

  return {
    isValid: true,
    is_valid_complaint: true,
    detectedLanguage,
    detected_language: detectedLanguage,
    rejectionReason: '',
    rejection_reason: '',
  };
}

export function buildLocalDeepVerification({ formData = {}, summaryText = '', selectedSections = [] }) {
  const narrative = String(
    formData.narrative || formData.refinedNarrative || summaryText || ''
  ).trim();
  const category = String(formData.category || 'other');
  const validation = validateComplaintInput(narrative, { category });
  const extracted = {
    ...extractUniversalEntitiesOffline(narrative, formData),
    ...(formData.extractedEntities || {}),
  };

  const sectionMap = new Map(BNS_SECTIONS.map((s) => [s.bnsSection.toLowerCase(), s]));
  const normalizedSelected = (selectedSections || [])
    .map((item) => {
      if (typeof item === 'object' && (item.bnsSection || item.bns)) {
        const code = String(item.bnsSection || item.bns);
        const match = sectionMap.get(code.toLowerCase());
        return {
          ...(match || {}),
          ...item,
          bnsSection: code,
        };
      }
      const code = String(item || '').trim();
      return sectionMap.get(code.toLowerCase()) || (code ? {
        id: `bns-${code}`,
        bnsSection: code,
        title: `Section ${code} BNS, 2023`,
        ipcEquivalent: 'BNS 2023',
        cognizable: true,
        legalSummary: '',
      } : null);
    })
    .filter(Boolean);

  const detected = detectBnsSections(narrative, category);
  const verifiedList = normalizedSelected.length > 0 ? normalizedSelected : detected;
  let effectiveValidation = validation;
  if (!effectiveValidation.isValid && verifiedList.length > 0) {
    const normalizedNarrative = narrative.toLowerCase();
    const isTestOrFake = EXPLICIT_FAKE_OR_TEST_PHRASES.some((phrase) =>
      normalizedNarrative.includes(phrase)
    );
    const lettersAndMarks = narrative.match(/[\p{L}\p{M}]/gu) || [];
    const meaningfulChars = narrative.match(/[\p{L}\p{M}\p{N}]/gu) || [];
    const allWords = tokenizeMultilingual(narrative).filter((tok) => /\p{L}/u.test(tok));
    const uniqueWords = new Set(allWords.map((w) => w.toLowerCase()));
    const { realWords, mashWords } = classifyComplaintProseTokens(narrative);
    if (
      !isTestOrFake &&
      lettersAndMarks.length >= 8 &&
      meaningfulChars.length >= 15 &&
      !/(.)\1{4,}/u.test(normalizedNarrative.replace(/\s+/g, '')) &&
      !(uniqueWords.size === 1 || (allWords.length >= 5 && uniqueWords.size <= 2)) &&
      realWords.length >= 3 &&
      mashWords.length < realWords.length
    ) {
      effectiveValidation = {
        ...effectiveValidation,
        isValid: true,
        is_valid_complaint: true,
        rejectionReason: '',
        rejection_reason: '',
      };
    }
  }
  const hasCognizable = verifiedList.some((s) => Boolean(s.cognizable));
  const needsDeepVerification = verifiedList.length === 0;
  const missingDetails = [];

  if (!String(extracted.incidentTime || formData.incidentTime || '').trim()) {
    missingDetails.push('Exact or approximate incident time helps align station logs and CCTV footage.');
  }
  if (!String(formData.policeStation || '').trim()) {
    missingDetails.push('Specify nearest Police Station (Zero-FIR can still be filed at any station under Sec 173 BNSS).');
  }
  if (!String(extracted.accusedDetails || formData.accusedDetails || '').trim()) {
    missingDetails.push(
      category === 'fraud'
        ? 'Add UTR transaction ID, scammer UPI ID, or bank account reference.'
        : 'Add suspect description, vehicle plate, or nearby witness/CCTV details if known.'
    );
  }
  if (!(formData.evidenceFiles || []).length) {
    missingDetails.push('Attach bills, IMEI invoice, UPI screenshots, medical slips, or photos when filing at the station.');
  }

  let severity = {
    level: 'Medium',
    rationale: verifiedList.length === 0
      ? 'Custom incident awaiting AI / Station SHO legal section classification.'
      : 'Cognizable offence matched under BNS 2023; eligible for direct FIR registration.',
  };
  let legalValidity = {
    status: verifiedList.length === 0
      ? PENDING_CLASSIFICATION_LABEL
      : hasCognizable
      ? 'Cognizable Zero-FIR Eligible (Sec 173 BNSS)'
      : 'Non-Cognizable / Police Diary Report',
    zero_fir_eligible: hasCognizable && effectiveValidation.isValid,
    summary: verifiedList.length === 0
      ? 'No preset keyword match found offline. Use AWS PartyRock or submit directly for Station SHO classification under Section 173 BNSS, 2023.'
      : hasCognizable
      ? 'Matched offences include cognizable BNS 2023 provisions. Police must record FIR regardless of jurisdiction.'
      : 'Section 174 BNSS applies to non-cognizable complaints; station duty officer records an NCR.',
  };

  if (!effectiveValidation.isValid) {
    severity = { level: 'Invalid', rationale: effectiveValidation.rejectionReason };
    legalValidity = {
      status: 'Needs Valid Incident Details',
      zero_fir_eligible: false,
      summary: effectiveValidation.rejectionReason,
    };
  } else if (
    category === 'harassment' ||
    category === 'traffic' ||
    category === 'fraud' ||
    /(snatch|robbery|weapon|knife|fracture|blood|assault|accident|dog bite|mauled)/.test(narrative.toLowerCase())
  ) {
    severity = {
      level: 'High',
      rationale: 'Involves personal safety, cyber financial trace window, street snatching, or bodily injury requiring urgent attention.',
    };
  } else if (verifiedList.length > 0 && !hasCognizable) {
    severity = {
      level: 'Low',
      rationale: 'Non-cognizable dispute or minor property mischief; duty officer may record a Non-Cognizable Report.',
    };
  }

  return {
    is_valid_complaint: effectiveValidation.isValid,
    detected_language: effectiveValidation.detectedLanguage,
    rejection_reason: effectiveValidation.rejectionReason,
    verified_sections: verifiedList.map((sec) => ({
      ...sec,
      applicability: sec.applicability || 'Primary statutory fit under BNS 2023 based on citizen statement.',
    })),
    legal_validity: legalValidity,
    severity,
    missing_details: missingDetails.slice(0, 4),
    required_documents:
      Array.isArray(formData.requiredDocuments) && formData.requiredDocuments.length > 0
        ? formData.requiredDocuments
        : getRequiredDocumentsForCategory(category),
    extractedEntities: extracted,
    needsDeepVerification,
    classificationLabel: needsDeepVerification ? PENDING_CLASSIFICATION_LABEL : '',
    provider: 'NyayaAssist BNS 2023 Legal Verifier (Offline Engine)',
    offlineMode: true,
  };
}
