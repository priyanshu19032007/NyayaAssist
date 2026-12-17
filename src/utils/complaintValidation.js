import { BNS_SECTIONS, detectBnsSections } from '../data/bnsDatabase.js';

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

const KEYBOARD_MASH_PATTERNS = [
  'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl',
  'qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop',
  'zxcv', 'xcvb', 'cvbn', 'vbnm',
  'qazw', 'wsxe', 'edcr', 'qwerty', 'asdfgh', 'zxcvbn', '123456', 'abcdef',
];

const EXPLICIT_FAKE_OR_TEST_PHRASES = [
  'just testing',
  'only testing',
  'testing 123',
  'test 123',
  'test fir',
  'test complaint',
  'fake complaint',
  'fake fir',
  'just checking',
  'only checking',
  'checking the app',
  'checking app',
  'lorem ipsum',
  'just a prank',
  'this is a prank',
  'prank hai',
  'just a joke',
  'joke tha',
  'mazak tha',
  'mazak kar raha',
  'mazaak kar raha',
  'ye sirf test',
  'sirf test hai',
  'test kar raha',
  'check kar raha',
  'timepass',
  'time pass',
  'केवल टेस्ट',
  'सिर्फ टेस्ट',
  'मजाक कर रहा',
  'मज़ाक कर रहा',
  'फेक शिकायत',
  'यह परीक्षण है',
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
  'chori', 'chor', 'chheen', 'chhina', 'jhaapta', 'lut', 'dhoka', 'thagi',
  'vasooli', 'dhamki', 'marpeet', 'maara', 'thappad', 'khoon', 'takkar', 'chhedkhani',
  'chedchad', 'peecha', 'pichha', 'dahej', 'ghus', 'taala', 'kabza', 'todphod', 'nuksan',
  'shor', 'kachra', 'gayab', 'paise', 'paisa', 'gaadi', 'dukaan', 'farzi', 'nakli',
  'police', 'fir', 'complaint', 'incident', 'victim', 'suspect', 'accused', 'cctv',
  'chot', 'chaku', 'bandook', 'katal',
  'चोरी', 'चोर', 'छीन', 'लूट', 'ठगी', 'धोखा', 'धमकी', 'मारपीट', 'चोट', 'खून', 'टक्कर',
  'दुर्घटना', 'छेड़छाड़', 'पीछा', 'दहेज', 'कब्जा', 'तोड़फोड़', 'नुकसान', 'हंगामा', 'गुम', 'गायब',
  'पुलिस', 'शिकायत', 'अपराध', 'मोबाइल', 'बाइक', 'गाड़ी', 'पैसे', 'बैंक',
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

function tokenizeMultilingual(text) {
  return String(text || '')
    .split(/[\s,.;:!?()[\]{}"'“”‘’/\\|<>~`@#$%^&*_+=—–-]+/)
    .filter(Boolean);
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
    if (word.length >= 6) {
      if (!/[aeiouy]/.test(word) || /[bcdfghjklmnpqrstvwxz]{5,}/.test(word)) {
        mashCount += 1;
      }
    }
  }
  return mashCount >= Math.max(1, Math.ceil(latinWords.length / 2));
}

function hasIncidentSignal(text) {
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
  return false;
}

const DUMMY_ADDRESS_WORDS = new Set([
  'home', 'house', 'ghar', 'abc', 'abcd', 'asdf', 'asdfgh', 'qwerty', 'xyz',
  'test', 'testing', 'sample', 'none', 'nothing', 'na', 'unknown', 'address',
  'india', 'city', 'town', 'village', 'place', 'street', 'lane', 'road', 'area',
]);

export function validateMeaningfulAddress(addressStr = '', fieldLabel = 'Address') {
  const raw = String(addressStr || '').trim();
  if (!raw) {
    return {
      isValid: false,
      reason: `${fieldLabel} is required. Enter locality/landmark and city/area.`,
    };
  }

  const meaningful = raw.match(/[\p{L}\p{M}\p{N}]/gu) || [];
  if (meaningful.length < 12) {
    return {
      isValid: false,
      reason: `${fieldLabel} is too short (minimum 12 characters with locality/landmark and city/area).`,
    };
  }

  const words = tokenizeMultilingual(raw).filter((tok) => /\p{L}/u.test(tok));
  if (words.length < 2) {
    return {
      isValid: false,
      reason: `${fieldLabel} must contain at least 2 meaningful words (locality/landmark and city/area).`,
    };
  }

  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (/(.)\1{4,}/u.test(compact) || KEYBOARD_MASH_PATTERNS.some((p) => compact.includes(p))) {
    return {
      isValid: false,
      reason: `${fieldLabel} contains invalid characters. Please enter a real street, landmark, or city.`,
    };
  }

  const nonDummy = words.filter((w) => !DUMMY_ADDRESS_WORDS.has(w.toLowerCase()));
  if (nonDummy.length === 0 || new Set(words.map((w) => w.toLowerCase())).size < 2) {
    return {
      isValid: false,
      reason: `${fieldLabel} cannot be dummy text like "home", "abc", or "asdf". Enter locality and city.`,
    };
  }

  if (hasGibberishLatinMash(words)) {
    return {
      isValid: false,
      reason: `${fieldLabel} looks like unreadable text. Please enter a valid locality and city.`,
    };
  }

  return { isValid: true, reason: '' };
}

export function validateComplaintInput(text) {
  const raw = String(text || '').trim();
  const detectedLanguage = detectComplaintLanguage(raw);

  if (!raw) {
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: 'Complaint description is empty. Please describe the actual incident.',
      rejection_reason: 'Complaint description is empty. Please describe the actual incident.',
    };
  }

  const lettersAndMarks = raw.match(/[\p{L}\p{M}]/gu) || [];
  const meaningfulChars = raw.match(/[\p{L}\p{M}\p{N}]/gu) || [];

  if (lettersAndMarks.length < 8) {
    const reason =
      'Input contains mostly numbers, symbols, or emojis. Please write your complaint in words.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  if (meaningfulChars.length < 15) {
    const reason =
      'Complaint description is too short (minimum 15 meaningful characters). Please clearly explain what happened.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  const words = tokenizeMultilingual(raw).filter((tok) => /\p{L}/u.test(tok));
  if (words.length < 3) {
    const reason =
      'Please write at least 3 meaningful words describing what happened, where, and when.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (/(.)\1{4,}/u.test(compact)) {
    const reason =
      'Repeated character spam detected. Please enter a genuine incident description.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  const uniqueLetters = new Set(
    (raw.match(/\p{L}/gu) || []).map((c) => c.toLowerCase())
  );
  if (uniqueLetters.size < 4) {
    const reason = 'Input appears to be repetitive text rather than a real complaint.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
  if (uniqueWords.size === 1 || (words.length >= 5 && uniqueWords.size <= 2)) {
    const reason = 'Repeated word spam detected. Please describe the real incident clearly.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  if (
    KEYBOARD_MASH_PATTERNS.some((pat) => compact.includes(pat)) ||
    hasGibberishLatinMash(words)
  ) {
    const reason =
      'Gibberish or random keyboard input detected. Please describe the actual incident in English, Hinglish, or an Indian language.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  const normalized = raw.toLowerCase();
  if (EXPLICIT_FAKE_OR_TEST_PHRASES.some((phrase) => normalized.includes(phrase))) {
    const reason = 'Test, prank, or joke entries cannot be submitted as an official FIR complaint.';
    return {
      isValid: false,
      is_valid_complaint: false,
      detectedLanguage,
      detected_language: detectedLanguage,
      rejectionReason: reason,
      rejection_reason: reason,
    };
  }

  if (!hasIncidentSignal(normalized)) {
    const casualHits = words.filter((w) => CASUAL_OR_TEST_WORDS.has(w.toLowerCase())).length;
    if (
      casualHits >= 2 ||
      casualHits / words.length >= 0.45 ||
      detectedLanguage === 'English' ||
      detectedLanguage === 'Hinglish'
    ) {
      const reason =
        'No actionable incident, loss, threat, or dispute was detected. Please clearly describe what happened so an FIR draft can be generated.';
      return {
        isValid: false,
        is_valid_complaint: false,
        detectedLanguage,
        detected_language: detectedLanguage,
        rejectionReason: reason,
        rejection_reason: reason,
      };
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
  const category = String(formData.category || '');
  const validation = validateComplaintInput(narrative);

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
      return sectionMap.get(String(item || '').toLowerCase());
    })
    .filter(Boolean);

  const verifiedList =
    normalizedSelected.length > 0
      ? normalizedSelected
      : detectBnsSections(narrative, category);

  const hasCognizable = verifiedList.some((s) => Boolean(s.cognizable));
  const missingDetails = [];

  if (!String(formData.incidentTime || '').trim()) {
    missingDetails.push('Exact or approximate incident time helps align station logs and CCTV footage.');
  }
  if (!String(formData.policeStation || '').trim()) {
    missingDetails.push('Specify nearest Police Station (Zero-FIR can still be filed at any station under Sec 173 BNSS).');
  }
  if (!String(formData.accusedDetails || '').trim()) {
    missingDetails.push(
      category === 'fraud'
        ? 'Add UTR transaction ID, scammer UPI ID, or bank account reference.'
        : 'Add suspect description, vehicle plate, or nearby witness/CCTV details if known.'
    );
  }
  if (!(formData.evidenceFiles || []).length) {
    missingDetails.push('Attach bills, IMEI invoice, UPI screenshots, or photos when filing at the station.');
  }

  let severity = {
    level: 'Medium',
    rationale: 'Cognizable offence matched under BNS 2023; eligible for direct FIR registration.',
  };
  let legalValidity = {
    status: hasCognizable
      ? 'Cognizable Zero-FIR Eligible (Sec 173 BNSS)'
      : 'Non-Cognizable / Police Diary Report',
    zero_fir_eligible: hasCognizable && validation.isValid,
    summary: hasCognizable
      ? 'Matched offences include cognizable BNS 2023 provisions. Police must record FIR regardless of jurisdiction.'
      : 'Section 174 BNSS applies to non-cognizable complaints; station duty officer records an NCR.',
  };

  if (!validation.isValid) {
    severity = { level: 'Invalid', rationale: validation.rejectionReason };
    legalValidity = {
      status: 'Needs Valid Incident Details',
      zero_fir_eligible: false,
      summary: validation.rejectionReason,
    };
  } else if (
    category === 'harassment' ||
    category === 'traffic' ||
    category === 'fraud' ||
    /(snatch|robbery|weapon|knife|fracture|blood|assault|accident)/.test(narrative.toLowerCase())
  ) {
    severity = {
      level: 'High',
      rationale: 'Involves personal safety, cyber financial trace window, street snatching, or bodily injury requiring urgent attention.',
    };
  } else if (!hasCognizable) {
    severity = {
      level: 'Low',
      rationale: 'Non-cognizable dispute or minor property mischief; duty officer may record a Non-Cognizable Report.',
    };
  }

  return {
    is_valid_complaint: validation.isValid,
    detected_language: validation.detectedLanguage,
    rejection_reason: validation.rejectionReason,
    verified_sections: verifiedList.map((sec) => ({
      ...sec,
      applicability: 'Primary statutory fit under BNS 2023 based on citizen statement.',
    })),
    legal_validity: legalValidity,
    severity,
    missing_details: missingDetails.slice(0, 4),
    provider: 'NyayaAssist BNS 2023 Legal Verifier (Offline Engine)',
    offlineMode: true,
  };
}
