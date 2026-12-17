import json
import re
import unicodedata

from config import (
    AWS_REGION,
    BEDROCK_MODEL_ID,
    GEMINI_API_KEY,
    GROQ_API_KEY,
    OLLAMA_BASE_URL,
    OLLAMA_MODEL,
    has_aws_credentials,
)

try:
    import boto3
except ImportError:
    boto3 = None

try:
    import httpx
except ImportError:
    httpx = None

BNS_CATALOG = [
    {
        "id": "bns-303-2",
        "bnsSection": "303(2)",
        "title": "Theft",
        "ipcEquivalent": "IPC 379",
        "category": "theft",
        "cognizable": True,
        "keywords": [
            "theft", "stolen", "stole", "steal", "chori", "chor", "mobile", "phone",
            "wallet", "purse", "bag", "bike", "scooter", "bicycle", "laptop", "pickpocket", "gayab", "missing",
            "चोरी", "चोर", "मोबाइल", "फोन", "बाइक", "स्कूटर", "बटुआ", "बैग", "गायब",
        ],
        "legalSummary": (
            "Dishonestly taking movable property (such as a phone, bag, cash, or vehicle) "
            "without the owner's consent. Police must register a cognizable FIR."
        ),
    },
    {
        "id": "bns-304",
        "bnsSection": "304",
        "title": "Snatching",
        "ipcEquivalent": "New in BNS",
        "category": "theft",
        "cognizable": True,
        "keywords": [
            "snatch", "snatching", "snatched", "jhaapta", "chheena", "chhina", "chheen", "chain",
            "gold chain", "mangalsutra", "earring", "phone snatch", "bike rider", "pulled away", "grabbed", "lutera",
            "झपट्टा", "छीन", "छीना", "चेन", "मंगलसूत्र", "लुटेरा",
        ],
        "legalSummary": (
            "Suddenly or forcefully grabbing a phone, gold chain, bag, or valuables from a "
            "person in a public place. New dedicated BNS offence."
        ),
    },
    {
        "id": "bns-308",
        "bnsSection": "308",
        "title": "Extortion",
        "ipcEquivalent": "IPC 384",
        "category": "fraud",
        "cognizable": True,
        "keywords": [
            "extortion", "blackmail", "vasooli", "rangdari", "ransom", "hafta",
            "threaten for money", "demand money", "video leak", "nude call", "sextortion",
            "paise maang", "forced payment", "coercion", "वसूली", "रंगदारी", "ब्लैकमेल",
        ],
        "legalSummary": (
            "Putting someone in fear of injury, reputation harm, or leaked photos/videos to "
            "dishonestly force them to pay money or hand over property."
        ),
    },
    {
        "id": "bns-309",
        "bnsSection": "309",
        "title": "Robbery",
        "ipcEquivalent": "IPC 392",
        "category": "theft",
        "cognizable": True,
        "keywords": [
            "robbery", "robbed", "loot", "looted", "dakaiti", "weapon", "knife", "chaku",
            "gun", "pistol", "held at knifepoint", "beaten and robbed", "bandook", "highway robbery", "cash loot",
            "लूट", "डकैती", "चाकू", "बंदूक",
        ],
        "legalSummary": (
            "Theft or extortion accompanied by violence, weapons, physical injury, or "
            "immediate threat of death or hurt."
        ),
    },
    {
        "id": "bns-316",
        "bnsSection": "316",
        "title": "Criminal Breach of Trust",
        "ipcEquivalent": "IPC 406",
        "category": "fraud",
        "cognizable": True,
        "keywords": [
            "breach of trust", "amanat", "entrusted", "kept my money", "refused to return",
            "wapas nahi", "goldsmith", "tenant kept", "employer fraud", "deposit",
            "misappropriated", "partner cheated", "bharosa toda", "pledged", "अमानत", "वापस नहीं",
        ],
        "legalSummary": (
            "When someone entrusted with your money, gold, vehicle, or goods dishonestly "
            "keeps, sells, or misuses it instead of returning it."
        ),
    },
    {
        "id": "bns-318-4",
        "bnsSection": "318(4)",
        "title": "Cheating & Cyber/UPI Fraud",
        "ipcEquivalent": "IPC 420",
        "category": "fraud",
        "cognizable": True,
        "keywords": [
            "cheating", "fraud", "scam", "upi", "paytm", "phonepe", "gpay", "otp",
            "dhoka", "thagi", "cyber", "kyc", "fake link", "phishing", "olx",
            "bank fraud", "account hacked", "qr code", "ठगी", "धोखा", "धोखाधड़ी", "साइबर", "ओटीपी",
        ],
        "legalSummary": (
            "Deceiving a person through fake promises, digital/UPI links, OTP tricks, "
            "or impersonation to steal money or valuable property."
        ),
    },
    {
        "id": "bns-336",
        "bnsSection": "336",
        "title": "Forgery",
        "ipcEquivalent": "IPC 465",
        "category": "fraud",
        "cognizable": False,
        "keywords": [
            "forgery", "forged", "fake signature", "nakli sign", "fake document", "farzi",
            "jaali", "stamp paper", "fake certificate", "property papers", "altered cheque",
            "fabricated", "impersonated signature", "kagaz", "फर्जी", "जाली", "नकली हस्ताक्षर",
        ],
        "legalSummary": (
            "Making or altering a false document, digital record, receipt, or signature with "
            "intent to cause damage, fraud, or false claim."
        ),
    },
    {
        "id": "bns-356",
        "bnsSection": "356",
        "title": "Defamation",
        "ipcEquivalent": "IPC 499",
        "category": "harassment",
        "cognizable": False,
        "keywords": [
            "defamation", "defame", "badnaam", "maanhani", "izzat", "false rumour",
            "fake post", "social media slander", "whatsapp group", "reputation",
            "false accusation", "character assassination", "morphed image", "मानहानि", "बदनाम",
        ],
        "legalSummary": (
            "Publishing or spreading false statements, posts, or images intended to harm a "
            "citizen's reputation and dignity."
        ),
    },
    {
        "id": "bns-351",
        "bnsSection": "351",
        "title": "Criminal Intimidation",
        "ipcEquivalent": "IPC 506",
        "category": "assault",
        "cognizable": False,
        "keywords": [
            "threat", "threatened", "dhamki", "jaan se marne", "kill me", "intimidation",
            "scare", "darana", "warning", "harm family", "abusive call", "goonda", "bully", "blackmail threat",
            "धमकी", "जान से मारने", "डराना",
        ],
        "legalSummary": (
            "Threatening a person with physical injury, property damage, or harm to their "
            "family or reputation to cause fear or force action."
        ),
    },
    {
        "id": "bns-115",
        "bnsSection": "115",
        "title": "Voluntarily Causing Hurt",
        "ipcEquivalent": "IPC 323",
        "category": "assault",
        "cognizable": False,
        "keywords": [
            "hurt", "slap", "slapped", "hit", "beaten", "marpeet", "maara", "thappad",
            "punch", "punched", "assault", "fight", "jhagda", "bruise", "pain", "pushed",
            "मारपीट", "मारा", "थप्पड़", "चोट", "हमला",
        ],
        "legalSummary": (
            "Intentionally slapping, punching, hitting, or causing physical pain or minor "
            "bodily injury to another person."
        ),
    },
    {
        "id": "bns-117",
        "bnsSection": "117",
        "title": "Grievous Hurt",
        "ipcEquivalent": "IPC 325",
        "category": "assault",
        "cognizable": True,
        "keywords": [
            "grievous", "fracture", "broken bone", "haddi toot", "blood", "bleeding",
            "khoon", "hospital", "stitches", "head injury", "rod", "lathi", "iron rod",
            "severe injury", "tooth broken", "unconscious", "खून", "फ्रैक्चर", "गंभीर चोट", "अस्पताल",
        ],
        "legalSummary": (
            "Causing serious bodily harm such as bone fracture, deep cuts, loss of "
            "tooth/sight/hearing, or hospitalization."
        ),
    },
    {
        "id": "bns-126",
        "bnsSection": "126",
        "title": "Wrongful Restraint",
        "ipcEquivalent": "IPC 341",
        "category": "assault",
        "cognizable": True,
        "keywords": [
            "stopped me", "blocked way", "rasta roka", "restraint", "locked in",
            "band kar diya", "prevented from leaving", "held hostage", "gherav",
            "gate locked", "obstructed", "not letting go", "confined", "रास्ता रोका", "बंद कर दिया",
        ],
        "legalSummary": (
            "Illegally blocking someone's path or preventing a citizen from moving freely "
            "in a direction they have the right to go."
        ),
    },
    {
        "id": "bns-281",
        "bnsSection": "281",
        "title": "Rash Driving",
        "ipcEquivalent": "IPC 279",
        "category": "traffic",
        "cognizable": True,
        "keywords": [
            "rash driving", "overspeeding", "tez gaadi", "hit and run", "accident",
            "takkar", "car hit", "truck", "bus", "auto", "wrong side", "drunk driving",
            "reckless", "highway", "negligent driving", "टक्कर", "दुर्घटना", "एक्सीडेंट",
        ],
        "legalSummary": (
            "Driving any vehicle on a public road in a rash or negligent manner that "
            "endangers human life or is likely to hurt someone."
        ),
    },
    {
        "id": "bns-125-a",
        "bnsSection": "125(a)",
        "title": "Endangering Life / Safety (Traffic or Negligence)",
        "ipcEquivalent": "IPC 337",
        "category": "traffic",
        "cognizable": True,
        "keywords": [
            "injured in accident", "pedestrian hit", "cyclist hit", "neglect",
            "laparwahi", "unsafe", "electric wire", "open pit", "construction fall",
            "simple injury accident", "collision", "crash injury", "hurt by vehicle", "लापरवाही",
        ],
        "legalSummary": (
            "Causing hurt to a person through a rash or negligent act (including road "
            "collisions or unsafe construction) that endangers human life."
        ),
    },
    {
        "id": "bns-85",
        "bnsSection": "85",
        "title": "Domestic Cruelty (Husband or Relatives)",
        "ipcEquivalent": "IPC 498A",
        "category": "harassment",
        "cognizable": True,
        "keywords": [
            "dowry", "dahej", "husband", "in-laws", "sasural", "pati",
            "domestic violence", "cruelty", "gharelu hinsa", "harassed for money",
            "thrown out of house", "marital abuse", "torture at home", "stridhan",
            "दहेज", "घरेलू हिंसा", "ससुराल",
        ],
        "legalSummary": (
            "Physical or mental cruelty by a husband or his relatives, including "
            "unlawful demands for dowry, money, or property."
        ),
    },
    {
        "id": "bns-74",
        "bnsSection": "74",
        "title": "Assault or Force to Outrage Modesty of Woman",
        "ipcEquivalent": "IPC 354",
        "category": "harassment",
        "cognizable": True,
        "keywords": [
            "modesty", "touched inappropriately", "groped", "molest", "chhedkhani",
            "chedchad", "bad touch", "pulled dupatta", "grabbed hand", "woman assaulted",
            "bus harassment", "metro touch", "indecent assault", "छेड़छाड़", "छेड़खानी",
        ],
        "legalSummary": (
            "Using criminal force or unwelcome physical contact against a woman with "
            "intent to outrage her modesty or dignity."
        ),
    },
    {
        "id": "bns-75",
        "bnsSection": "75",
        "title": "Sexual Harassment",
        "ipcEquivalent": "IPC 354A",
        "category": "harassment",
        "cognizable": True,
        "keywords": [
            "sexual harassment", "lewd", "obscene", "ashleel", "gande messages",
            "dirty photos", "workplace harassment", "boss", "unwelcome advances",
            "sexual favour", "catcalling", "eve teasing", "sexually explicit", "अश्लील",
        ],
        "legalSummary": (
            "Unwelcome physical advances, demands for sexual favours, showing "
            "pornography, or making sexually coloured remarks."
        ),
    },
    {
        "id": "bns-78",
        "bnsSection": "78",
        "title": "Stalking",
        "ipcEquivalent": "IPC 354D",
        "category": "harassment",
        "cognizable": True,
        "keywords": [
            "stalking", "stalk", "following me", "peecha", "pichha", "waiting outside",
            "tracking", "repeated calls", "fake instagram", "cyber stalking",
            "watching home", "harassing online", "blocked number", "पीछा",
        ],
        "legalSummary": (
            "Repeatedly following a woman physically or monitoring/contacting her via "
            "phone, social media, or internet despite clear disinterest."
        ),
    },
    {
        "id": "bns-329",
        "bnsSection": "329",
        "title": "House Trespass",
        "ipcEquivalent": "IPC 448",
        "category": "property",
        "cognizable": True,
        "keywords": [
            "trespass", "entered house", "ghus gaya", "ghuspaith", "broke lock",
            "taala toda", "illegal entry", "kabza", "land grab", "forcibly entered",
            "shop break in", "boundary wall", "plot occupied", "intruder", "घुसपैठ", "ताला तोड़ा", "कब्जा",
        ],
        "legalSummary": (
            "Illegally entering someone's house, shop, or fenced property without "
            "permission to intimidate, commit an offence, or occupy it."
        ),
    },
    {
        "id": "bns-324",
        "bnsSection": "324",
        "title": "Mischief / Property Damage",
        "ipcEquivalent": "IPC 427",
        "category": "property",
        "cognizable": False,
        "keywords": [
            "damage", "damaged", "vandalism", "todphod", "tod diya", "broke car",
            "windshield", "mirror broken", "burnt", "aag lagayi", "destroyed",
            "nuksan", "crop damaged", "gate broken", "glass shattered", "तोड़फोड़", "नुकसान",
        ],
        "legalSummary": (
            "Intentionally destroying or damaging someone's vehicle, house, crop, "
            "shop, or personal belongings causing financial loss."
        ),
    },
    {
        "id": "bns-270",
        "bnsSection": "270",
        "title": "Public Nuisance",
        "ipcEquivalent": "IPC 268",
        "category": "property",
        "cognizable": False,
        "keywords": [
            "nuisance", "loudspeaker", "noise", "shor", "blocked road", "garbage",
            "kachra", "drainage", "illegal parking", "smoke", "pollution",
            "drunk in public", "hangama", "creating scene", "neighbourhood disturbance", "हंगामा", "शोर",
        ],
        "legalSummary": (
            "Any illegal act or omission causing common injury, danger, obstruction, "
            "or serious annoyance to neighbours or the general public."
        ),
    },
]

_BNS_BY_CODE = {item["bnsSection"].lower(): item for item in BNS_CATALOG}

_HINGLISH_MARKERS = {
    "mera", "meri", "mere", "humara", "hamara", "chori", "gaya", "gayi", "gaye",
    "hua", "hui", "raha", "rahi", "rahe", "kal", "aaj", "parso", "raat", "subah",
    "shaam", "baje", "ghar", "dukaan", "rasta", "gaadi", "paise", "paisa", "rupaiye",
    "rupay", "thana", "ladka", "ladki", "aadmi", "bhai", "dost", "kar", "karna",
    "kiya", "diya", "liya", "lekar", "bhag", "bhaag", "chheen", "chhina", "dhoka",
    "thagi", "dhamki", "marpeet", "maara", "peecha", "chhedkhani", "dahej", "takkar",
    "nuksan", "todphod", "kabza", "nakli", "farzi", "jaali", "sirf", "mazak", "mazaak",
    "nahi", "nhi", "kuch", "koi", "kisi", "mera", "mujhe", "humko", "apna", "apne",
    "hai", "hain", "tha", "thi", "hoon", "hu", "par", "mein", "bhi", "aur", "bahut",
}

_KEYBOARD_MASH_PATTERNS = (
    "asdf", "sdfg", "dfgh", "fghj", "ghjk", "hjkl",
    "qwer", "wert", "erty", "rtyu", "tyui", "yuio", "uiop",
    "zxcv", "xcvb", "cvbn", "vbnm",
    "qazw", "wsxe", "edcr", "qwerty", "asdfgh", "zxcvbn", "123456", "abcdef",
)

_EXPLICIT_FAKE_OR_TEST_PHRASES = (
    "just testing",
    "only testing",
    "testing 123",
    "test 123",
    "test fir",
    "test complaint",
    "fake complaint",
    "fake fir",
    "just checking",
    "only checking",
    "checking the app",
    "checking app",
    "lorem ipsum",
    "just a prank",
    "this is a prank",
    "prank hai",
    "just a joke",
    "joke tha",
    "mazak tha",
    "mazak kar raha",
    "mazaak kar raha",
    "ye sirf test",
    "sirf test hai",
    "test kar raha",
    "check kar raha",
    "timepass",
    "time pass",
    "केवल टेस्ट",
    "सिर्फ टेस्ट",
    "मजाक कर रहा",
    "मज़ाक कर रहा",
    "फेक शिकायत",
    "यह परीक्षण है",
)

_INCIDENT_INDICATORS = {
    "theft", "stolen", "stole", "steal", "snatch", "snatched", "snatching", "rob", "robbed",
    "robbery", "loot", "looted", "fraud", "scam", "cheat", "cheated", "cheating", "upi",
    "phishing", "hack", "hacked", "otp", "kyc", "extort", "extortion", "blackmail",
    "forge", "forged", "forgery", "fake", "threat", "threaten", "threatened", "intimidat",
    "hurt", "hit", "slap", "slapped", "punch", "punched", "beat", "beaten", "assault",
    "attack", "attacked", "injur", "injury", "blood", "bleed", "fracture", "hospital",
    "accident", "crash", "collid", "collision", "rash", "drunk", "harass", "harassment",
    "molest", "modesty", "stalk", "stalking", "follow", "followed", "dowry", "cruelty",
    "domestic", "trespass", "broke", "broken", "damage", "damaged", "vandal", "nuisance",
    "noise", "garbage", "drain", "encroach", "missing", "lost", "kidnap", "abduct",
    "murder", "kill", "weapon", "knife", "gun", "pistol", "bribe", "corrupt",
    "money", "cash", "rupee", "rs", "inr", "bank", "account", "phone", "mobile", "iphone",
    "laptop", "bike", "scooter", "car", "vehicle", "chain", "gold", "jewel", "wallet",
    "purse", "bag", "watch", "document", "property", "house", "shop", "wall", "gate",
    "chori", "chor", "chheen", "chhina", "jhaapta", "lut", "loot", "dhoka", "thagi",
    "vasooli", "dhamki", "marpeet", "maara", "thappad", "khoon", "takkar", "chhedkhani",
    "chedchad", "peecha", "pichha", "dahej", "ghus", "taala", "kabza", "todphod", "nuksan",
    "shor", "kachra", "gayab", "paise", "paisa", "gaadi", "dukaan", "farzi", "nakli",
    "police", "fir", "complaint", "incident", "victim", "suspect", "accused", "cctv",
    "choriye", "chheena", "chot", "chaku", "bandook", "katal",
    "चोरी", "चोर", "छीन", "लूट", "ठगी", "धोखा", "धमकी", "मारपीट", "चोट", "खून", "टक्कर",
    "दुर्घटना", "छेड़छाड़", "पीछा", "दहेज", "कब्जा", "तोड़फोड़", "नुकसान", "हंगामा", "गुम", "गायब",
    "पुलिस", "शिकायत", "अपराध", "मोबाइल", "बाइक", "गाड़ी", "पैसे", "बैंक",
}

_CASUAL_OR_TEST_WORDS = {
    "hi", "hello", "hey", "helo", "hii", "hiii", "bro", "dude", "friend", "friends",
    "good", "morning", "evening", "night", "how", "are", "you", "whats", "what", "up",
    "test", "testing", "tester", "demo", "sample", "check", "checking", "trial",
    "prank", "joke", "jokes", "funny", "haha", "hahaha", "hehe", "lol", "lmao", "rofl",
    "nice", "cool", "weather", "sunny", "rain", "chai", "coffee", "pizza", "cricket",
    "movie", "song", "sleep", "bored", "timepass", "bakwas", "faltu", "mazaak", "mazak",
    "kya", "haal", "chal", "sab", "badhiya", "theek", "mausam", "accha", "pi", "rahe",
}


def _tokenize_multilingual(text):
    return [
        tok
        for tok in re.split(r"[\s,.;:!?()\[\]{}\"'“”‘’/\\|<>~`@#$%^&*_+=—–-]+", str(text or ""))
        if tok
    ]


def _word_has_letter(token):
    return any(unicodedata.category(ch).startswith("L") for ch in token)


def _is_pure_latin_token(token):
    letters = [ch for ch in token if unicodedata.category(ch).startswith("L")]
    return bool(letters) and all("a" <= ch.lower() <= "z" for ch in letters)


def detect_language_label(text):
    raw = str(text or "")
    counts = {
        "Devanagari (Hindi/Marathi/Nepali/Sanskrit)": 0,
        "Bengali / Assamese": 0,
        "Punjabi (Gurmukhi)": 0,
        "Gujarati": 0,
        "Odia": 0,
        "Tamil": 0,
        "Telugu": 0,
        "Kannada": 0,
        "Malayalam": 0,
        "Urdu / Kashmiri / Sindhi": 0,
        "Santali (Ol Chiki)": 0,
        "Manipuri (Meitei Mayek)": 0,
    }
    latin_count = 0

    for ch in raw:
        cp = ord(ch)
        if 0x0900 <= cp <= 0x097F:
            counts["Devanagari (Hindi/Marathi/Nepali/Sanskrit)"] += 1
        elif 0x0980 <= cp <= 0x09FF:
            counts["Bengali / Assamese"] += 1
        elif 0x0A00 <= cp <= 0x0A7F:
            counts["Punjabi (Gurmukhi)"] += 1
        elif 0x0A80 <= cp <= 0x0AFF:
            counts["Gujarati"] += 1
        elif 0x0B00 <= cp <= 0x0B7F:
            counts["Odia"] += 1
        elif 0x0B80 <= cp <= 0x0BFF:
            counts["Tamil"] += 1
        elif 0x0C00 <= cp <= 0x0C7F:
            counts["Telugu"] += 1
        elif 0x0C80 <= cp <= 0x0CFF:
            counts["Kannada"] += 1
        elif 0x0D00 <= cp <= 0x0D7F:
            counts["Malayalam"] += 1
        elif (0x0600 <= cp <= 0x06FF) or (0x0750 <= cp <= 0x077F):
            counts["Urdu / Kashmiri / Sindhi"] += 1
        elif 0x1C50 <= cp <= 0x1C7F:
            counts["Santali (Ol Chiki)"] += 1
        elif (0xABC0 <= cp <= 0xABFF) or (0xAAE0 <= cp <= 0xAAFF):
            counts["Manipuri (Meitei Mayek)"] += 1
        elif ("a" <= ch.lower() <= "z"):
            latin_count += 1

    top_script, top_score = max(counts.items(), key=lambda x: x[1])
    if top_score >= 3:
        return top_script

    tokens = [tok.lower() for tok in _tokenize_multilingual(raw)]
    if any(tok in _HINGLISH_MARKERS for tok in tokens):
        return "Hinglish"

    if latin_count > 0:
        return "English"

    return "Unknown"


def _has_gibberish_latin_mash(tokens):
    latin_tokens = [re.sub(r"[^a-z]", "", tok.lower()) for tok in tokens if _is_pure_latin_token(tok)]
    latin_tokens = [t for t in latin_tokens if t]
    if not latin_tokens:
        return False

    long_consonant_heavy = 0
    for tok in latin_tokens:
        if len(tok) >= 6:
            if not re.search(r"[aeiouy]", tok):
                long_consonant_heavy += 1
            elif re.search(r"[bcdfghjklmnpqrstvwxz]{5,}", tok):
                long_consonant_heavy += 1

    return long_consonant_heavy >= max(1, (len(latin_tokens) + 1) // 2)


def _run_heuristic_validation(text):
    raw = str(text or "").strip()
    detected_lang = detect_language_label(raw)

    if not raw:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Complaint description is empty. Please describe the actual incident.",
        }

    letters_and_marks = [
        ch for ch in raw
        if unicodedata.category(ch)[0] in ("L", "M")
    ]
    meaningful_chars = [
        ch for ch in raw
        if unicodedata.category(ch)[0] in ("L", "M", "N")
    ]

    if len(letters_and_marks) < 8:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Input contains mostly numbers, symbols, or emojis. "
                "Please write your complaint in words."
            ),
        }

    if len(meaningful_chars) < 15:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Complaint description is too short (minimum 15 meaningful characters). "
                "Please clearly explain what happened."
            ),
        }

    words = [tok for tok in _tokenize_multilingual(raw) if _word_has_letter(tok)]
    if len(words) < 3:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Please write at least 3 meaningful words describing what happened, where, and when."
            ),
        }

    compact = re.sub(r"\s+", "", raw.lower())
    if re.search(r"(.)\1{4,}", compact):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Repeated character spam detected. Please enter a genuine incident description."
            ),
        }

    unique_letters = {ch.lower() for ch in letters_and_marks if unicodedata.category(ch).startswith("L")}
    if len(unique_letters) < 4:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Input appears to be repetitive text rather than a real complaint."
            ),
        }

    unique_words = {w.lower() for w in words}
    if len(unique_words) == 1 or (len(words) >= 5 and len(unique_words) <= 2):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Repeated word spam detected. Please describe the real incident clearly."
            ),
        }

    if any(pat in compact for pat in _KEYBOARD_MASH_PATTERNS) or _has_gibberish_latin_mash(words):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Gibberish or random keyboard input detected. "
                "Please describe the actual incident in English, Hinglish, or an Indian language."
            ),
        }

    return {
        "is_valid_complaint": True,
        "detected_language": detected_lang,
        "rejection_reason": "",
    }


def _has_incident_signal(text):
    normalized = str(text or "").lower()
    tokens = _tokenize_multilingual(normalized)
    for tok in tokens:
        if tok in _INCIDENT_INDICATORS:
            return True
        if any(tok.startswith(stem) for stem in _INCIDENT_INDICATORS if len(stem) >= 5):
            return True
    return any(ind in normalized for ind in _INCIDENT_INDICATORS if not ind.isascii())


def _local_semantic_guardrail(text, detected_lang):
    normalized = str(text or "").lower()
    has_incident = _has_incident_signal(normalized)

    if any(phrase in normalized for phrase in _EXPLICIT_FAKE_OR_TEST_PHRASES):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": (
                "Test, prank, or joke entries cannot be submitted as an official FIR complaint."
            ),
        }

    tokens = [tok.lower() for tok in _tokenize_multilingual(normalized) if _word_has_letter(tok)]
    if tokens and not has_incident:
        casual_hits = sum(1 for tok in tokens if tok in _CASUAL_OR_TEST_WORDS)
        if casual_hits >= 2 or (casual_hits / len(tokens)) >= 0.45:
            return {
                "is_valid_complaint": False,
                "detected_language": detected_lang,
                "rejection_reason": (
                    "This looks like a test message, greeting, or casual chat rather than a police complaint. "
                    "Please describe the real incident, loss, threat, or dispute."
                ),
            }

        # For pure English/Hinglish multi-word entries with zero incident/harm/dispute signals
        if detected_lang in ("English", "Hinglish"):
            return {
                "is_valid_complaint": False,
                "detected_language": detected_lang,
                "rejection_reason": (
                    "No actionable incident, offence, loss, or threat was detected. "
                    "Please clearly describe what happened so an FIR draft can be created."
                ),
            }

    return {
        "is_valid_complaint": True,
        "detected_language": detected_lang,
        "rejection_reason": "",
    }


_DUMMY_ADDRESS_WORDS = {
    "home", "house", "ghar", "abc", "abcd", "asdf", "asdfgh", "qwerty", "xyz",
    "test", "testing", "sample", "none", "nothing", "na", "unknown", "address",
    "india", "city", "town", "village", "place", "street", "lane", "road", "area",
}


def validate_meaningful_address(address_str="", field_label="Address"):
    raw = str(address_str or "").strip()
    if not raw:
        return False, f"{field_label} is required. Enter locality/landmark and city/area."

    meaningful_chars = [
        ch for ch in raw
        if unicodedata.category(ch)[0] in ("L", "M", "N")
    ]
    if len(meaningful_chars) < 12:
        return (
            False,
            f"{field_label} is too short (minimum 12 characters required, including locality/landmark and city/area).",
        )

    words = [tok for tok in _tokenize_multilingual(raw) if _word_has_letter(tok)]
    if len(words) < 2:
        return (
            False,
            f"{field_label} must include at least 2 meaningful words (locality/landmark and city/area).",
        )

    compact = re.sub(r"\s+", "", raw.lower())
    if re.search(r"(.)\1{4,}", compact) or any(pat in compact for pat in _KEYBOARD_MASH_PATTERNS):
        return (
            False,
            f"{field_label} appears invalid or random text. Enter a real street, landmark, or city.",
        )

    non_dummy_words = [w for w in words if w.lower() not in _DUMMY_ADDRESS_WORDS]
    if not non_dummy_words or len({w.lower() for w in words}) < 2:
        return (
            False,
            f"{field_label} cannot be dummy text like 'home', 'abc', or 'asdf'. Enter locality and city/area.",
        )

    if _has_gibberish_latin_mash(words):
        return (
            False,
            f"{field_label} contains unreadable gibberish. Please enter a readable address.",
        )

    return True, ""


def validate_complaint_semantics(form_data=None, fir_text="", language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    narrative_candidate = str(fd.get("narrative") or fd.get("refinedNarrative") or "").strip()
    user_text = narrative_candidate or str(fir_text or "").strip()

    # Layer 1: Fast deterministic heuristic (never invokes LLM on garbage)
    heuristic = _run_heuristic_validation(user_text)
    if not heuristic["is_valid_complaint"]:
        return heuristic

    # If narrative was valid but user replaced draft with garbage, check edited fir_text too
    if narrative_candidate and fir_text and bool(fd.get("hasEditedFirText")):
        edited_check = _run_heuristic_validation(fir_text)
        if not edited_check["is_valid_complaint"]:
            return edited_check

    detected_lang = heuristic["detected_language"]
    if detected_lang == "Unknown":
        detected_lang = str(language or "English")

    # Layer 2: Local semantic check always enforces deterministic prank/fake catch
    local_semantic = _local_semantic_guardrail(user_text, detected_lang)
    if not local_semantic["is_valid_complaint"]:
        return local_semantic

    # Optional remote/free LLM semantic guardrail if credentials are configured
    guardrail_prompt = f"""
You are a strict semantic intake validator for an Indian citizen police complaint (FIR) system.
Inputs may be in English, Hinglish (Romanized Indian words), or any of the 22 official Indian languages.
Determine whether the text describes a real citizen grievance, crime, loss, accident, threat, or dispute.
Reject test inputs ("hi", "testing 123"), pranks, jokes, casual small talk, gibberish, or fake/non-incident text.

Complaint text:
{json.dumps(user_text, ensure_ascii=False)}

Respond strictly as JSON:
{{
  "is_valid_complaint": true,
  "detected_language": "{detected_lang}",
  "rejection_reason": ""
}}
"""
    llm_raw = None
    if has_aws_credentials() and BEDROCK_MODEL_ID and boto3 is not None:
        try:
            client = get_bedrock_client()
            resp = client.converse(
                modelId=BEDROCK_MODEL_ID,
                messages=[{"role": "user", "content": [{"text": guardrail_prompt}]}],
                inferenceConfig={"maxTokens": 300, "temperature": 0.0},
            )
            llm_raw = resp["output"]["message"]["content"][0]["text"]
        except Exception:
            llm_raw = None

    if llm_raw is None:
        llm_raw = _call_free_llm(guardrail_prompt)

    if llm_raw:
        try:
            parsed = _parse_json_object(llm_raw)
            if isinstance(parsed.get("is_valid_complaint"), bool):
                if not parsed["is_valid_complaint"]:
                    return {
                        "is_valid_complaint": False,
                        "detected_language": str(parsed.get("detected_language") or detected_lang),
                        "rejection_reason": str(
                            parsed.get("rejection_reason")
                            or "Complaint failed semantic verification. Please describe a genuine incident."
                        ),
                    }
                return {
                    "is_valid_complaint": True,
                    "detected_language": str(parsed.get("detected_language") or detected_lang),
                    "rejection_reason": "",
                }
        except Exception:
            pass

    return {
        "is_valid_complaint": True,
        "detected_language": detected_lang,
        "rejection_reason": "",
    }


def detect_bns_sections(narrative_text="", selected_category=""):
    normalized = str(narrative_text or "").lower()
    tokens = {tok.lower() for tok in _tokenize_multilingual(normalized)}
    scored = []

    for section in BNS_CATALOG:
        score = 0
        matched_kw = 0
        cat = str(selected_category or "")
        if cat and cat != "other" and (
            section["category"] == cat or (cat == "assault" and section["id"] == "bns-329")
        ):
            score += 4 if section["category"] == cat else 2

        for kw in section["keywords"]:
            lk = kw.lower()
            if " " in lk:
                if lk in normalized:
                    score += 4
                    matched_kw += 1
            elif lk in tokens:
                score += 3
                matched_kw += 1
            elif len(lk) >= 4 and lk in normalized:
                score += 2
                matched_kw += 1

        if score > 0:
            scored.append((score, matched_kw, int(section["cognizable"]), section))

    scored.sort(key=lambda x: (x[0], x[1], x[2]), reverse=True)
    if scored:
        strong = [item[3] for item in scored if item[1] > 0]
        picks = strong[:4] if strong else [item[3] for item in scored[:3]]
    else:
        picks = BNS_CATALOG[:3]

    return [
        {k: v for k, v in s.items() if k != "keywords"}
        for s in picks
    ]


def build_bns_records_from_codes(codes_or_objects):
    records = []
    for item in codes_or_objects or []:
        if isinstance(item, dict):
            code = str(item.get("bns") or item.get("bnsSection") or "").strip()
            catalog = _BNS_BY_CODE.get(code.lower())
            records.append(
                {
                    "bns": code or (catalog["bnsSection"] if catalog else ""),
                    "ipc": item.get("ipc") or item.get("ipcEquivalent") or (catalog["ipcEquivalent"] if catalog else "BNS 2023"),
                    "title": item.get("title") or (catalog["title"] if catalog else f"BNS Section {code}"),
                    "cognizable": bool(item.get("cognizable", catalog["cognizable"] if catalog else True)),
                }
            )
        else:
            code = str(item or "").strip()
            if not code:
                continue
            catalog = _BNS_BY_CODE.get(code.lower())
            records.append(
                {
                    "bns": catalog["bnsSection"] if catalog else code,
                    "ipc": catalog["ipcEquivalent"] if catalog else "BNS 2023",
                    "title": catalog["title"] if catalog else f"BNS Section {code}",
                    "cognizable": bool(catalog["cognizable"]) if catalog else True,
                }
            )
    return records


def _build_refined_narrative(form_data, extra_answers=None):
    fd = form_data if isinstance(form_data, dict) else {}
    name = (fd.get("reporterName") or "").strip() or "the complainant"
    date = (fd.get("incidentDate") or "").strip() or "the reported date"
    time_val = (fd.get("incidentTime") or "").strip()
    time_part = f" at approximately {time_val}" if time_val else ""
    location = (fd.get("location") or "").strip() or "the reported location"
    base_narrative = (fd.get("narrative") or "").strip()

    answer_lines = [
        str(val or "").strip()
        for val in (extra_answers or {}).values()
        if str(val or "").strip()
    ]
    extra_str = f" Additional details: {' '.join(answer_lines)}" if answer_lines else ""

    if base_narrative:
        return f"{base_narrative}{extra_str}"

    accused = (fd.get("accusedDetails") or "").strip()
    accused_str = f" Suspect / vehicle / account details: {accused}." if accused else ""
    return f"On {date}{time_part} at {location}, {name} states:{extra_str}{accused_str}".strip()


def _build_contextual_questions(form_data, has_audio=False, evidence_count=0):
    fd = form_data if isinstance(form_data, dict) else {}
    narrative = str(fd.get("narrative") or "").strip()
    category = str(fd.get("category") or "")
    questions = []

    if not str(fd.get("incidentTime") or "").strip():
        questions.append(
            {
                "id": "q_time",
                "question": "What was the exact or approximate time when the incident happened?",
                "placeholder": "e.g. Between 7:15 PM and 7:30 PM",
            }
        )

    if not str(fd.get("accusedDetails") or "").strip():
        if category == "fraud":
            questions.append(
                {
                    "id": "q_accused",
                    "question": "Can you share the scammer's UPI ID, phone number, bank account, or transaction reference (UTR)?",
                    "placeholder": "e.g. UTR 4123987654, UPI xyz@okaxis, +91-98XXXXXXXX",
                }
            )
        elif category == "traffic":
            questions.append(
                {
                    "id": "q_accused",
                    "question": "Do you recall the vehicle registration number, colour/type, or direction it went?",
                    "placeholder": "e.g. White Swift Dzire, partial plate DL-01-XX-4321",
                }
            )
        else:
            questions.append(
                {
                    "id": "q_accused",
                    "question": "Do you know the suspect's name, appearance, vehicle number, or any identifying clue?",
                    "placeholder": "e.g. Two men on a black Pulsar bike wearing dark jackets",
                }
            )

    if evidence_count == 0 and not has_audio and len(questions) < 2:
        if category == "theft":
            questions.append(
                {
                    "id": "q_evidence",
                    "question": "What is the approximate value of lost items, and are there CCTV cameras or bills/IMEI numbers available?",
                    "placeholder": "e.g. Phone worth Rs. 24,000, IMEI available, metro gate CCTV nearby",
                }
            )
        else:
            questions.append(
                {
                    "id": "q_evidence",
                    "question": "Do you have any screenshots, medical reports, witnesses, or nearby CCTV cameras that recorded this?",
                    "placeholder": "e.g. Payment screenshot saved, shop CCTV right across the street",
                }
            )

    if len(narrative) < 90 and len(questions) < 2:
        questions.append(
            {
                "id": "q_sequence",
                "question": "Please briefly mention what happened right before and right after the incident.",
                "placeholder": "e.g. I tried calling 112 immediately and informed the nearby security guard",
            }
        )

    return questions[:2]


def _normalize_llm_questions(raw_questions):
    normalized = []
    for idx, q in enumerate(raw_questions or []):
        if isinstance(q, dict) and q.get("question"):
            normalized.append(
                {
                    "id": str(q.get("id") or f"q_ai_{idx + 1}"),
                    "question": str(q["question"]).strip(),
                    "placeholder": str(q.get("placeholder") or "Enter any detail you know...").strip(),
                }
            )
        elif isinstance(q, str) and q.strip():
            normalized.append(
                {
                    "id": f"q_ai_{idx + 1}",
                    "question": q.strip(),
                    "placeholder": "Enter any detail you know...",
                }
            )
        if len(normalized) >= 2:
            break
    return normalized


def _parse_json_object(raw_text):
    text = str(raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.DOTALL).strip()
    return json.loads(text)


def _call_free_llm(prompt):
    if GROQ_API_KEY and httpx is not None:
        try:
            with httpx.Client(timeout=6.0) as client:
                resp = client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                    json={
                        "model": "llama-3.1-8b-instant",
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.2,
                        "response_format": {"type": "json_object"},
                    },
                )
            if resp.status_code == 200:
                return resp.json()["choices"][0]["message"]["content"]
        except Exception:
            pass

    if GEMINI_API_KEY and httpx is not None:
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={GEMINI_API_KEY}"
            )
            with httpx.Client(timeout=6.0) as client:
                resp = client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {
                            "temperature": 0.2,
                            "responseMimeType": "application/json",
                        },
                    },
                )
            if resp.status_code == 200:
                return resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        except Exception:
            pass

    if OLLAMA_BASE_URL and httpx is not None:
        try:
            with httpx.Client(timeout=6.0) as client:
                resp = client.post(
                    f"{OLLAMA_BASE_URL.rstrip('/')}/api/chat",
                    json={
                        "model": OLLAMA_MODEL,
                        "messages": [{"role": "user", "content": prompt}],
                        "stream": False,
                        "format": "json",
                    },
                )
            if resp.status_code == 200:
                return resp.json()["message"]["content"]
        except Exception:
            pass

    return None


def get_bedrock_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client(service_name="bedrock-runtime", region_name=AWS_REGION)


def analyze_complaint(complaint, language="en", has_audio=False, evidence_count=0):
    fd = complaint if isinstance(complaint, dict) else {"narrative": str(complaint or "")}
    narrative = str(fd.get("narrative") or "").strip()
    category = str(fd.get("category") or "")

    detected_sections = detect_bns_sections(narrative, category)
    default_narrative = _build_refined_narrative(fd)
    default_questions = _build_contextual_questions(fd, has_audio=has_audio, evidence_count=evidence_count)
    detected_language = detect_language_label(narrative)

    needs_followup_rule = len(default_questions) > 0 and (
        len(narrative) < 140
        or not str(fd.get("incidentTime") or "").strip()
        or not str(fd.get("accusedDetails") or "").strip()
    )

    prompt = f"""
You are an assistant helping an Indian citizen structure a factual police complaint under BNS 2023.
The citizen may write in English, Hinglish, or any of the 22 official Indian languages.
Analyze the details below and respond strictly as JSON:
Complaint: {json.dumps(fd, ensure_ascii=False)}
Language: {language}

Return JSON with keys:
{{
  "refinedNarrative": "clean factual summary without inventing details",
  "questions": [
    {{"id": "q_1", "question": "short clarifying question", "placeholder": "short example"}}
  ],
  "suggested_sections": ["303(2)"]
}}
Limit questions to at most 2.
"""

    llm_raw = None
    if has_aws_credentials() and BEDROCK_MODEL_ID and boto3 is not None:
        try:
            client = get_bedrock_client()
            response = client.converse(
                modelId=BEDROCK_MODEL_ID,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={"maxTokens": 1200, "temperature": 0.2},
            )
            llm_raw = response["output"]["message"]["content"][0]["text"]
        except Exception:
            llm_raw = None

    if llm_raw is None:
        llm_raw = _call_free_llm(prompt)

    refined_narrative = default_narrative
    questions = default_questions if needs_followup_rule else []

    if llm_raw:
        try:
            parsed = _parse_json_object(llm_raw)
            if parsed.get("refinedNarrative") or parsed.get("draft") or parsed.get("summary"):
                refined_narrative = str(
                    parsed.get("refinedNarrative") or parsed.get("draft") or parsed.get("summary")
                ).strip()
            ai_questions = _normalize_llm_questions(parsed.get("questions"))
            if ai_questions and needs_followup_rule:
                questions = ai_questions
        except Exception:
            pass

    return {
        "summary": refined_narrative,
        "missing_information": [q["id"] for q in questions],
        "questions": questions,
        "suggested_sections": [s["bnsSection"] for s in detected_sections],
        "draft": refined_narrative,
        "refinedNarrative": refined_narrative,
        "detectedSections": detected_sections,
        "detectedLanguage": detected_language,
        "needsFollowUp": len(questions) > 0,
    }


def process_followup(form_data, answers=None, skipped=False, round_num=1, language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    answers = answers if isinstance(answers, dict) else {}
    effective_answers = {} if skipped else answers

    merged_text = " ".join(
        [str(fd.get("narrative") or "")] + [str(v or "") for v in effective_answers.values()]
    ).strip()
    refined_narrative = _build_refined_narrative(fd, effective_answers)
    detected_sections = detect_bns_sections(merged_text, str(fd.get("category") or ""))

    has_any_answer = any(str(v or "").strip() for v in effective_answers.values())
    should_ask_round_two = not skipped and int(round_num or 1) < 2 and not has_any_answer
    round_two_questions = (
        [
            {
                "id": "q_round2_loss",
                "question": "Can you share any approximate financial loss, damaged item, or nearby landmark/CCTV location?",
                "placeholder": "e.g. Lost Rs. 18,500 via UPI / CCTV camera on opposite medical store",
            }
        ]
        if should_ask_round_two
        else []
    )

    return {
        "needsFollowUp": should_ask_round_two,
        "questions": round_two_questions,
        "refinedNarrative": refined_narrative,
        "detectedSections": detected_sections,
    }


def verify_complaint_summary(form_data=None, summary_text="", selected_sections=None, language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    narrative = str(fd.get("narrative") or fd.get("refinedNarrative") or summary_text or "").strip()
    category = str(fd.get("category") or "")

    validation = validate_complaint_semantics(fd, fir_text=summary_text, language=language)
    detected = detect_bns_sections(narrative, category)

    chosen_sections = []
    if selected_sections:
        for item in selected_sections:
            if isinstance(item, dict) and (item.get("bnsSection") or item.get("bns")):
                code = str(item.get("bnsSection") or item.get("bns")).strip()
                cat_match = _BNS_BY_CODE.get(code.lower())
                chosen_sections.append(
                    {
                        "id": item.get("id") or (cat_match["id"] if cat_match else f"bns-{code}"),
                        "bnsSection": code,
                        "title": item.get("title") or (cat_match["title"] if cat_match else f"Section {code}"),
                        "ipcEquivalent": item.get("ipcEquivalent") or item.get("ipc") or (cat_match["ipcEquivalent"] if cat_match else "BNS 2023"),
                        "cognizable": bool(item.get("cognizable", cat_match["cognizable"] if cat_match else True)),
                        "legalSummary": item.get("legalSummary") or (cat_match["legalSummary"] if cat_match else ""),
                    }
                )
            elif isinstance(item, str) and item.strip():
                cat_match = _BNS_BY_CODE.get(item.strip().lower())
                if cat_match:
                    chosen_sections.append({k: v for k, v in cat_match.items() if k != "keywords"})

    verified_list = chosen_sections or detected
    has_cognizable = any(bool(s.get("cognizable")) for s in verified_list)

    missing_details = []
    if not str(fd.get("incidentTime") or "").strip():
        missing_details.append("Exact or approximate time of the incident helps align station records and CCTV timelines.")
    if not str(fd.get("policeStation") or "").strip():
        missing_details.append("Specify your nearest Police Station (you can still file a Zero-FIR at any station under Sec 173 BNSS).")
    if not str(fd.get("accusedDetails") or "").strip():
        if category == "fraud":
            missing_details.append("Add UTR transaction number, scammer UPI ID, phone number, or bank account reference.")
        elif category == "traffic":
            missing_details.append("Include offending vehicle registration plate, model/colour, or escape direction if recalled.")
        else:
            missing_details.append("Note any suspect description, CCTV location, or witness contact details if available.")

    evidence_files = fd.get("evidenceFiles") or []
    if len(evidence_files) == 0:
        if category == "theft":
            missing_details.append("Carry purchase invoice, device IMEI (for phones), or RC copy when visiting the station.")
        elif category == "fraud":
            missing_details.append("Keep bank statement, UPI screenshot, and SMS/call logs ready; report promptly on 1930.")
        else:
            missing_details.append("Attach supporting photos, screenshots, medical slip (MLC), or call logs if available.")

    if len(narrative) < 80:
        missing_details.append("Expand the chronological narrative with exact sequence of events and estimated financial loss.")

    norm_lower = narrative.lower()
    if not validation["is_valid_complaint"]:
        severity_level = "Invalid"
        severity_rationale = validation["rejection_reason"]
        legal_status = "Needs Valid Incident Details"
        legal_summary = validation["rejection_reason"]
    elif category in ("harassment", "traffic", "fraud") or any(
        w in norm_lower for w in ("snatch", "robbery", "weapon", "knife", "fracture", "blood", "assault", "accident")
    ):
        severity_level = "High"
        severity_rationale = (
            "Involves urgent personal safety, cyber financial trace window, street snatching, or physical harm requiring prompt station action."
        )
        legal_status = "Cognizable Zero-FIR Eligible (Sec 173 BNSS)"
        legal_summary = (
            "Matched offences include cognizable BNS 2023 provisions. Police cannot refuse FIR registration on territorial jurisdiction grounds."
        )
    elif has_cognizable:
        severity_level = "Medium"
        severity_rationale = "Cognizable offence mapped under BNS 2023; eligible for direct FIR registration and investigation."
        legal_status = "Cognizable Zero-FIR Eligible (Sec 173 BNSS)"
        legal_summary = (
            "At least one mapped section is cognizable under BNSS 2023, requiring immediate FIR registration and a free copy to the informant."
        )
    else:
        severity_level = "Low"
        severity_rationale = "Mapped provisions appear non-cognizable (NCR); station duty officer may record a Non-Cognizable Report or preventive inquiry."
        legal_status = "Non-Cognizable / Police Diary Report"
        legal_summary = (
            "Section 174 BNSS applies to non-cognizable complaints; consult the station officer if aggravated circumstances apply."
        )

    return {
        "is_valid_complaint": validation["is_valid_complaint"],
        "detected_language": validation["detected_language"],
        "rejection_reason": validation["rejection_reason"],
        "verified_sections": [
            {
                **sec,
                "applicability": "Primary statutory fit under BNS 2023 based on citizen statement.",
            }
            for sec in verified_list
        ],
        "legal_validity": {
            "status": legal_status,
            "zero_fir_eligible": has_cognizable and validation["is_valid_complaint"],
            "summary": legal_summary,
        },
        "severity": {
            "level": severity_level,
            "rationale": severity_rationale,
        },
        "missing_details": missing_details[:4],
        "provider": "NyayaAssist BNS 2023 Legal Verifier",
    }
