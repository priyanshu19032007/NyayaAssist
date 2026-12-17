/**
 * Supported languages: Default English + all 22 Official Indian Languages (8th Schedule of the Constitution).
 * Each entry defines code, English name, nativeName, Web Speech API speechLocale, and RTL direction flag.
 */
export const DEFAULT_LANGUAGE_CODE = 'en';

export const MULTILINGUAL_CAPABILITY = {
  defaultUiLanguage: 'en',
  supportsAutoDetectInput: true,
  supportsHinglish: true,
  scheduledIndianLanguagesCount: 22,
};

export const LANGUAGES = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    speechLocale: 'en-IN',
    rtl: false,
  },
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    speechLocale: 'as-IN',
    rtl: false,
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    speechLocale: 'bn-IN',
    rtl: false,
  },
  {
    code: 'brx',
    name: 'Bodo',
    nativeName: 'बड़ो',
    speechLocale: 'brx-IN',
    rtl: false,
  },
  {
    code: 'doi',
    name: 'Dogri',
    nativeName: 'डोगरी',
    speechLocale: 'doi-IN',
    rtl: false,
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    speechLocale: 'gu-IN',
    rtl: false,
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speechLocale: 'hi-IN',
    rtl: false,
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speechLocale: 'kn-IN',
    rtl: false,
  },
  {
    code: 'ks',
    name: 'Kashmiri',
    nativeName: 'کٲشُر / कॉशुर',
    speechLocale: 'ks-IN',
    rtl: true,
  },
  {
    code: 'gom',
    name: 'Konkani',
    nativeName: 'कोंकणी',
    speechLocale: 'kok-IN',
    rtl: false,
  },
  {
    code: 'mai',
    name: 'Maithili',
    nativeName: 'मैथिली',
    speechLocale: 'mai-IN',
    rtl: false,
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speechLocale: 'ml-IN',
    rtl: false,
  },
  {
    code: 'mni-Mtei',
    name: 'Manipuri (Meitei)',
    nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ',
    speechLocale: 'mni-IN',
    rtl: false,
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    speechLocale: 'mr-IN',
    rtl: false,
  },
  {
    code: 'ne',
    name: 'Nepali',
    nativeName: 'नेपाली',
    speechLocale: 'ne-NP',
    rtl: false,
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    speechLocale: 'or-IN',
    rtl: false,
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    speechLocale: 'pa-IN',
    rtl: false,
  },
  {
    code: 'sa',
    name: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    speechLocale: 'sa-IN',
    rtl: false,
  },
  {
    code: 'sat',
    name: 'Santali',
    nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    speechLocale: 'sat-IN',
    rtl: false,
  },
  {
    code: 'sd',
    name: 'Sindhi',
    nativeName: 'سنڌي',
    speechLocale: 'sd-IN',
    rtl: true,
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speechLocale: 'ta-IN',
    rtl: false,
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speechLocale: 'te-IN',
    rtl: false,
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    speechLocale: 'ur-IN',
    rtl: true,
  },
];

export function getLanguageByCode(code) {
  return LANGUAGES.find((item) => item.code === code) || LANGUAGES[0];
}
