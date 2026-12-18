import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone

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

PENDING_CLASSIFICATION_LABEL = "Pending SHO / PartyRock BNS Classification (Section 173 BNSS, 2023)"

CATEGORY_DOCUMENT_CHECKLISTS = {
    "theft": [
        "Purchase bill, invoice, or ownership proof",
        "Device IMEI number (for mobile) or Vehicle RC / chassis number",
        "Identity proof (Aadhaar / Voter ID) and nearby CCTV location details",
    ],
    "fraud": [
        "UPI or bank transaction screenshot with 12-digit UTR number",
        "Bank statement showing unauthorized debit or fraudulent transfer",
        "Scammer phone number, UPI ID, fake link, or WhatsApp/SMS chat logs",
    ],
    "harassment": [
        "Screenshots of abusive messages, call logs, or social media handles",
        "Any nearby CCTV clip, photo, or witness contact details",
        "Medical / MLC report if physical force or assault occurred",
    ],
    "traffic": [
        "Hospital Medico-Legal Case (MLC) slip or injury prescription",
        "Photos of damaged vehicle, accident spot, and number plate",
        "Driving licence, vehicle RC, and insurance policy copy",
    ],
    "assault": [
        "Medical / MLC injury report or doctor treatment prescription",
        "Photos of visible injuries, broken lock/door, or spot",
        "Threat audio/chat evidence and eyewitness details if available",
    ],
    "other": [
        "Photos, video, or CCTV clip clearly showing the incident or impact",
        "Relevant ownership, tenancy, service agreement, medical, or billing records",
        "Written notices, chat screenshots, or eyewitness contact details",
    ],
}

BNS_CATALOG = [
    {
        "id": "bns-303-2",
        "bnsSection": "303(2)",
        "title": "Theft",
        "ipcEquivalent": "IPC 379",
        "category": "theft",
        "cognizable": True,
        "keywords": [
            "theft", "stolen", "stole", "steal", "stealing", "chori", "chor", "chura", "churaya",
            "pickpocket", "jeb kat", "phone stolen", "mobile stolen", "bike stolen", "vehicle stolen",
            "wallet stolen", "purse stolen", "bag stolen", "laptop stolen", "chori ho",
            "चोरी", "चोर", "जेबकतरी",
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
            "snatch", "snatching", "snatched", "jhaapta", "jhapatta", "chheena", "chhina", "chheen",
            "chain snatch", "gold chain snatch", "mangalsutra snatch", "phone snatch",
            "bag snatched", "pulled away", "grabbed phone", "grabbed bag", "grabbed chain",
            "झपट्टा", "छीन", "छीना",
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
            "extortion", "extort", "blackmail", "vasooli", "rangdari", "ransom", "hafta",
            "threaten for money", "demand money", "video leak", "sextortion",
            "paise maang", "forced payment", "वसूली", "रंगदारी", "ब्लैकमेल",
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
            "robbery", "robbed", "loot", "looted", "dakaiti", "dacoity", "held at knifepoint",
            "at gunpoint", "beaten and robbed", "highway robbery", "cash loot", "armed robbery",
            "लूट", "डकैती",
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
            "wapas nahi", "tenant kept", "employer fraud", "security deposit withheld",
            "deposit not returned", "misappropriated", "partner cheated", "bharosa toda",
            "अमानत", "वापस नहीं",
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
            "cheating", "cheated", "fraud", "scam", "scammed", "scammer", "upi fraud", "upi scam",
            "fake upi", "unauthorized debit", "money debited", "otp scam", "otp fraud",
            "kyc scam", "kyc fraud", "cyber fraud", "cyber crime", "fake link", "phishing",
            "olx scam", "bank fraud", "account hacked", "qr code scam", "dhoka", "dhokhadhadi",
            "thagi", "thag", "ठगी", "धोखा", "धोखाधड़ी", "साइबर ठगी",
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
            "jaali", "fake certificate", "forged property papers", "fake stamp paper",
            "altered cheque", "fabricated document", "impersonated signature",
            "फर्जी", "जाली", "नकली हस्ताक्षर",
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
            "defamation", "defame", "defamed", "badnaam", "maanhani", "false rumour",
            "fake post", "social media slander", "false accusation", "character assassination",
            "morphed image", "morphed photo", "मानहानि", "बदनाम",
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
            "criminal intimidation", "intimidation", "threat", "threats", "threaten", "threatened",
            "threatening", "death threat", "dhamki", "jaan se marne", "kill me",
            "harm family", "darana", "blackmail threat", "धमकी", "जान से मारने", "डराना",
        ],
        "legalSummary": (
            "Threatening a person with physical injury, property damage, or harm to their "
            "family or reputation to cause fear or force action."
        ),
    },
    {
        "id": "bns-352",
        "bnsSection": "352",
        "title": "Intentional Insult to Provoke Breach of Peace",
        "ipcEquivalent": "IPC 504",
        "category": "assault",
        "cognizable": False,
        "keywords": [
            "intentional insult", "abused publicly", "humiliated publicly", "verbal abuse",
            "gali galoch", "filthy abuse", "provoke breach of peace", "गाली गलौज",
        ],
        "legalSummary": (
            "Intentionally insulting or provoking a person with abusive language likely to disrupt public peace."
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
            "voluntarily causing hurt", "slap", "slapped", "punch", "punched", "beaten",
            "beating", "assault", "assaulted", "attacked", "physical attack", "marpeet",
            "maara", "thappad", "bruise", "beat me", "pushed me", "manhandled",
            "मारपीट", "मारा", "थप्पड़", "हमला",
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
            "grievous", "fracture", "fractured", "broken bone", "haddi toot", "bleeding heavily",
            "severe bleeding", "khoon baha", "stitches", "head injury", "hit with rod",
            "lathi blow", "iron rod attack", "severe injury", "tooth broken", "unconscious",
            "फ्रैक्चर", "गंभीर चोट",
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
            "wrongful restraint", "stopped me", "blocked way", "blocked my way", "rasta roka",
            "locked in", "locked inside", "band kar diya", "prevented from leaving",
            "held hostage", "gherav", "not letting go", "wrongfully confined",
            "रास्ता रोका", "बंद कर दिया",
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
            "rash driving", "overspeeding", "tez gaadi", "hit and run", "road accident",
            "car accident", "bike accident", "vehicular collision", "takkar", "car hit",
            "truck hit", "bus hit", "auto hit", "wrong side driving", "drunk driving",
            "reckless driving", "negligent driving", "टक्कर", "सड़क दुर्घटना",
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
            "injured in accident", "pedestrian hit", "cyclist hit", "negligent act",
            "laparwahi", "exposed electric wire", "live electric wire", "open pit",
            "construction fall", "crash injury", "hurt by vehicle", "endangering life",
            "लापरवाही से चोट",
        ],
        "legalSummary": (
            "Causing hurt to a person through a rash or negligent act (including road "
            "collisions or unsafe construction) that endangers human life."
        ),
    },
    {
        "id": "bns-291",
        "bnsSection": "291",
        "title": "Negligent Conduct with Respect to Animal",
        "ipcEquivalent": "IPC 289",
        "category": "other",
        "cognizable": True,
        "keywords": [
            "dog bite", "dog bit", "bit by dog", "pet dog attacked", "animal attack",
            "unleashed dog", "ferocious dog", "negligent pet owner", "dog mauled",
            "कुत्ते ने काटा", "पालतू कुत्ते ने हमला",
        ],
        "legalSummary": (
            "Knowingly or negligently failing to control an animal in one's possession, "
            "resulting in probable danger to human life or grievous hurt."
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
            "dowry", "dahej", "domestic violence", "domestic cruelty", "gharelu hinsa",
            "harassed for dowry", "harassed for money", "thrown out of house",
            "marital abuse", "torture by in-laws", "torture by husband", "stridhan",
            "दहेज", "घरेलू हिंसा",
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
            "modesty", "touched inappropriately", "groped", "molest", "molested", "molestation",
            "chhedkhani", "chedchad", "bad touch", "pulled dupatta", "grabbed hand",
            "indecent assault", "छेड़छाड़", "छेड़खानी",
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
            "sexual harassment", "lewd remark", "obscene message", "ashleel", "gande messages",
            "dirty photos", "workplace sexual harassment", "unwelcome sexual advances",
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
            "stalking", "stalk", "stalked", "following me", "kept following", "peecha",
            "pichha", "waiting outside", "repeated unwanted calls", "fake instagram",
            "cyber stalking", "watching my house", "harassing online", "पीछा",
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
            "trespass", "trespassed", "entered house", "entered my house", "ghus gaya",
            "ghuspaith", "broke lock", "taala toda", "illegal entry", "kabza", "land grab",
            "forcibly entered", "shop break in", "plot occupied",
            "घुसपैठ", "ताला तोड़ा", "जबरदस्ती घुसा", "कब्जा",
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
            "property damage", "damaged my", "vandalism", "vandalized", "todphod", "tod diya",
            "broke car", "windshield", "mirror broken", "set fire", "aag lagayi", "arson",
            "destroyed property", "crop damaged", "gate broken", "glass shattered",
            "तोड़फोड़", "नुकसान पहुंचाया",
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
            "public nuisance", "loudspeaker nuisance", "late night loudspeaker",
            "blocked public road", "dumping garbage", "blocked drainage", "illegal parking",
            "drunk in public", "hangama", "creating scene", "neighbourhood disturbance",
            "हंगामा", "सार्वजनिक उपद्रव",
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
    "nahi", "nhi", "kuch", "koi", "kisi", "mujhe", "humko", "apna", "apne",
    "hai", "hain", "tha", "thi", "hoon", "hu", "par", "mein", "bhi", "aur", "bahut",
}

_KEYBOARD_MASH_PATTERNS = (
    "asdf", "sdfg", "dfgh", "fghj", "ghjk", "hjkl",
    "qwer", "wert", "erty", "rtyu", "tyui", "yuio", "uiop",
    "zxcv", "xcvb", "cvbn", "vbnm",
    "qazw", "wsxe", "edcr", "qwerty", "asdfgh", "zxcvbn", "123456", "abcdef",
)

_LONG_KEYBOARD_MASH_PATTERNS = (
    "asdfg", "sdfgh", "dfghj", "fghjk", "ghjkl",
    "qwert", "werty", "ertyu", "rtyui", "tyuio", "yuiop",
    "zxcvb", "xcvbn", "cvbnm",
    "qazws", "wsxed", "edcrf",
    "qwerty", "asdfgh", "zxcvbn", "123456", "abcdef",
)

_COMPACT_MASH_PATTERNS = ("qwerty", "asdfgh", "zxcvbn", "123456", "abcdef")

_PURE_MASH_TOKEN_RE = re.compile(
    r"^(?:asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm|qazw|wsxe|edcr)+$",
    re.IGNORECASE,
)

_SHORT_ABBREVIATION_SET = {
    "olx", "pdf", "upi", "otp", "kyc", "atm", "fir", "sho", "bns", "ipc", "bnss",
    "cctv", "imei", "gps", "sms", "sim", "url", "pin", "cvv", "emi", "noc", "mlc",
    "rc", "dl", "id", "sbi", "hdfc", "icici", "pnb", "bob", "boi", "kotak", "axis",
    "idfc", "rbl", "paytm", "gpay", "phonepe", "bhim", "npci", "uidai", "rto", "ncr",
    "bhk", "rk", "sqft", "utr", "txn", "trn", "imps", "neft", "rtgs", "ifsc", "pnr",
    "awb", "pan", "gst", "uid", "crn", "ack", "ord", "inv", "qr", "pos", "cod",
    "whatsapp", "telegram", "instagram", "facebook", "youtube", "amazon", "flipkart",
    "meesho", "swiggy", "zomato", "quikr", "jio", "airtel", "bsnl", "vi",
}

_EXPLICIT_FAKE_OR_TEST_PHRASES = (
    "just testing", "only testing", "testing 123", "test 123", "test fir",
    "test complaint", "fake complaint", "fake fir", "just checking", "only checking",
    "checking the app", "checking app", "lorem ipsum", "just a prank", "this is a prank",
    "prank hai", "just a joke", "joke tha", "mazak tha", "mazak kar raha",
    "mazaak kar raha", "ye sirf test", "sirf test hai", "test kar raha", "check kar raha",
    "timepass", "time pass", "केवल टेस्ट", "सिर्फ टेस्ट", "मजाक कर रहा",
    "मज़ाक कर रहा", "फेक शिकायत", "यह परीक्षण है",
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
    "bite", "bitten", "bit", "dog", "animal", "pet", "neighbour", "neighbor", "landlord",
    "tenant", "builder", "contractor", "employer", "salary", "unpaid", "dues", "rent",
    "water", "electricity", "supply", "refuse", "refused", "blocked", "insult", "abuse",
    "abused", "defame", "defamed", "lock", "locked", "poison", "fire", "burn", "burnt",
    "scratched", "biker", "driver", "online", "order", "parcel", "courier", "doctor",
    "chori", "chor", "chheen", "chhina", "jhaapta", "lut", "loot", "dhoka", "thagi",
    "vasooli", "dhamki", "marpeet", "maara", "thappad", "khoon", "takkar", "chhedkhani",
    "chedchad", "peecha", "pichha", "dahej", "ghus", "taala", "kabza", "todphod", "nuksan",
    "shor", "kachra", "gayab", "paise", "paisa", "gaadi", "dukaan", "farzi", "nakli",
    "kaat", "kaata", "kutta", "kutte", "paani", "bijli", "kiraya", "malik", "gali", "jhagda",
    "police", "fir", "complaint", "incident", "victim", "suspect", "accused", "cctv",
    "chot", "chaku", "bandook", "katal",
    "चोरी", "चोर", "छीन", "लूट", "ठगी", "धोखा", "धमकी", "मारपीट", "चोट", "खून", "टक्कर",
    "दुर्घटना", "छेड़छाड़", "पीछा", "दहेज", "कब्जा", "तोड़फोड़", "नुकसान", "हंगामा", "गुम", "गायब",
    "पुलिस", "शिकायत", "अपराध", "मोबाइल", "बाइक", "गाड़ी", "पैसे", "बैंक", "काटा", "कुत्ता",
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

_DUMMY_ADDRESS_WORDS = {
    "home", "house", "ghar", "abc", "abcd", "asdf", "asdfgh", "qwerty", "xyz",
    "test", "testing", "sample", "none", "nothing", "na", "unknown", "address",
    "nil", "null", "fake", "demo",
}

_VALID_RTO_PREFIXES = {
    "AN", "AP", "AR", "AS", "BR", "CG", "CH", "DD", "DL", "DN", "GA", "GJ", "HP", "HR",
    "JH", "JK", "KA", "KL", "LA", "LD", "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR",
    "PB", "PY", "RJ", "SK", "TN", "TR", "TS", "UK", "UP", "WB",
}

_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "yahoo.in", "outlook.com", "hotmail.com", "icloud.com",
    "protonmail.com", "rediffmail.com", "live.com", "example.in", "example.com",
}

_IST_TZ = timezone(timedelta(hours=5, minutes=30))


def _tokenize_multilingual(text):
    return [
        tok
        for tok in re.split(r"[\s,.;:!?()\[\]{}\"'“”‘’/\\|<>~`@#$%^&*_+=—–।॥-]+", str(text or ""))
        if tok
    ]


def _strip_valid_complaint_tokens_for_gibberish(raw_text=""):
    s = str(raw_text or "")
    s = re.sub(r"(?<![\w.])[\w.+-]{1,64}@[a-zA-Z0-9-]{2,32}(?:\.[a-zA-Z]{2,10})?(?![\w.])", " ", s)
    s = re.sub(r"(?:₹|Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?(?:\s*/-)?", " ", s, flags=re.IGNORECASE)
    s = re.sub(
        r"\b\d[\d,]*(?:\.\d+)?(?:\s*/-)?\s*(?:rs\.?|inr|rupees?|rupay|rupaiye)\b",
        " ",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"\b\d{1,3}(?:,\d{2,3})+\b", " ", s)
    s = re.sub(r"\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b", " ", s)
    s = re.sub(r"\b\d{1,2}:\d{2}(?:\s*(?:am|pm|a\.m\.|p\.m\.))?\b", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)", " ", s)
    s = re.sub(r"(?<!\d)0[6-9]\d{9}(?!\d)", " ", s)
    s = re.sub(
        r"\b(?:UTR|TXN|TRN|IMPS|NEFT|RTGS|REF|IFSC|PNR|AWB|IMEI|CRN|ACK|ORD|ORDER|INV|UPI|UID|PAN|GST|FIR|MLC)[-_:#/]?[A-Z0-9]{3,}\b",
        " ",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{3,4}\b", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"\b(?=[A-Z0-9_-]*\d{4,})[A-Z0-9_-]{5,}\b", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"\b\d{1,3}[a-zA-Z]{1,4}\b", " ", s)

    def _replace_abbrev(match):
        word = match.group(0)
        low = word.lower()
        if low in _SHORT_ABBREVIATION_SET:
            return " "
        if (
            word == word.upper()
            and len(word) <= 5
            and re.search(r"[AEIOUY]", word)
            and not _PURE_MASH_TOKEN_RE.fullmatch(low)
        ):
            return " "
        return word

    return re.sub(r"\b[A-Za-z]{2,12}\b", _replace_abbrev, s)


def _is_consonant_heavy_latin_mash(alpha=""):
    if not alpha or len(alpha) < 6:
        return False
    return not re.search(r"[aeiouy]", alpha) or bool(re.search(r"[bcdfghjklmnpqrstvwxz]{5,}", alpha))


def _classify_complaint_prose_tokens(raw_text=""):
    stripped = _strip_valid_complaint_tokens_for_gibberish(raw_text)
    tokens = [tok for tok in _tokenize_multilingual(stripped) if _word_has_letter(tok)]
    real_words = []
    mash_words = []

    for tok in tokens:
        if any(ord(ch) > 127 for ch in tok):
            if not re.search(r"(.)\1{4,}", tok.lower()):
                real_words.append(tok)
            continue

        ascii_alnum = re.sub(r"[^a-z0-9]", "", tok.lower())
        alpha = re.sub(r"[^a-z]", "", ascii_alnum)
        if not alpha:
            continue

        is_mash = (
            any(pat in ascii_alnum for pat in _LONG_KEYBOARD_MASH_PATTERNS)
            or (len(alpha) >= 4 and bool(_PURE_MASH_TOKEN_RE.fullmatch(alpha)))
            or _is_consonant_heavy_latin_mash(alpha)
        )
        if is_mash:
            mash_words.append(tok)
        elif (
            len(alpha) >= 2
            and alpha not in _CASUAL_OR_TEST_WORDS
            and (alpha in _HINGLISH_MARKERS or alpha in _INCIDENT_INDICATORS or bool(re.search(r"[aeiouy]", alpha)))
        ):
            real_words.append(tok)

    return stripped, tokens, real_words, mash_words


def _has_keyboard_mash(raw_text=""):
    raw = str(raw_text or "")
    compact = re.sub(r"\s+", "", raw.lower())
    if any(pat in compact for pat in _COMPACT_MASH_PATTERNS):
        return True

    for tok in _tokenize_multilingual(raw):
        ascii_alnum = re.sub(r"[^a-z0-9]", "", tok.lower())
        if not ascii_alnum:
            continue
        if any(pat in ascii_alnum for pat in _LONG_KEYBOARD_MASH_PATTERNS):
            return True
        alpha_only = re.sub(r"[^a-z]", "", ascii_alnum)
        if len(alpha_only) >= 4 and _PURE_MASH_TOKEN_RE.fullmatch(alpha_only):
            return True
    return False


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
        elif "a" <= ch.lower() <= "z":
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
        if _is_consonant_heavy_latin_mash(tok):
            long_consonant_heavy += 1

    return long_consonant_heavy >= max(1, (len(latin_tokens) + 1) // 2)


def _has_real_words_and_bns_match(text, category="", extra_sections=None):
    raw = str(text or "").strip()
    if not raw:
        return False
    normalized = raw.lower()
    if any(phrase in normalized for phrase in _EXPLICIT_FAKE_OR_TEST_PHRASES):
        return False

    letters_and_marks = [ch for ch in raw if unicodedata.category(ch)[0] in ("L", "M")]
    meaningful_chars = [ch for ch in raw if unicodedata.category(ch)[0] in ("L", "M", "N")]
    if len(letters_and_marks) < 8 or len(meaningful_chars) < 15:
        return False

    compact = re.sub(r"\s+", "", normalized)
    if re.search(r"(.)\1{4,}", compact):
        return False

    all_words = [tok for tok in _tokenize_multilingual(raw) if _word_has_letter(tok)]
    unique_words = {w.lower() for w in all_words}
    if len(unique_words) == 1 or (len(all_words) >= 5 and len(unique_words) <= 2):
        return False

    _, _, real_words, mash_words = _classify_complaint_prose_tokens(raw)
    if len(real_words) < 3 or len(mash_words) >= len(real_words):
        return False

    matched = detect_bns_sections(raw, category)
    if matched:
        return True
    return bool(extra_sections)


def _run_heuristic_validation(text, category=""):
    raw = str(text or "").strip()
    detected_lang = detect_language_label(raw)

    if not raw:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Complaint description is empty. Please describe the actual incident.",
        }

    letters_and_marks = [ch for ch in raw if unicodedata.category(ch)[0] in ("L", "M")]
    meaningful_chars = [ch for ch in raw if unicodedata.category(ch)[0] in ("L", "M", "N")]

    if len(letters_and_marks) < 8:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Input contains mostly numbers, symbols, or emojis. Please write your complaint in words.",
        }

    if len(meaningful_chars) < 15:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Complaint description is too short (minimum 15 meaningful characters). Please clearly explain what happened.",
        }

    words = [tok for tok in _tokenize_multilingual(raw) if _word_has_letter(tok)]
    if len(words) < 3:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Please write at least 3 meaningful words describing what happened, where, and when.",
        }

    normalized = raw.lower()
    if any(phrase in normalized for phrase in _EXPLICIT_FAKE_OR_TEST_PHRASES):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Test, prank, or joke entries cannot be submitted as an official FIR complaint.",
        }

    compact = re.sub(r"\s+", "", normalized)
    if re.search(r"(.)\1{4,}", compact):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Repeated character spam detected. Please enter a genuine incident description.",
        }

    unique_letters = {ch.lower() for ch in letters_and_marks if unicodedata.category(ch).startswith("L")}
    if len(unique_letters) < 4:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Input appears to be repetitive text rather than a real complaint.",
        }

    unique_words = {w.lower() for w in words}
    if len(unique_words) == 1 or (len(words) >= 5 and len(unique_words) <= 2):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Repeated word spam detected. Please describe the real incident clearly.",
        }

    stripped, prose_tokens, real_words, mash_words = _classify_complaint_prose_tokens(raw)
    matched_bns = detect_bns_sections(raw, category)
    has_real_words_and_bns = (
        len(real_words) >= 3 and len(mash_words) < len(real_words) and len(matched_bns) > 0
    )

    if (_has_keyboard_mash(stripped) or _has_gibberish_latin_mash(prose_tokens)) and not has_real_words_and_bns:
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Gibberish or random keyboard input detected. Please describe the actual incident in English, Hinglish, or an Indian language.",
        }

    return {"is_valid_complaint": True, "detected_language": detected_lang, "rejection_reason": ""}


def _has_incident_signal(text, category=""):
    normalized = str(text or "").lower()
    tokens = _tokenize_multilingual(normalized)
    for tok in tokens:
        if tok in _INCIDENT_INDICATORS:
            return True
        if any(tok.startswith(stem) for stem in _INCIDENT_INDICATORS if len(stem) >= 5):
            return True
    if any(ind in normalized for ind in _INCIDENT_INDICATORS if not ind.isascii()):
        return True
    return bool(detect_bns_sections(normalized, category))


def _local_semantic_guardrail(text, detected_lang, category=""):
    normalized = str(text or "").lower()
    has_incident = _has_incident_signal(normalized, category=category)

    if any(phrase in normalized for phrase in _EXPLICIT_FAKE_OR_TEST_PHRASES):
        return {
            "is_valid_complaint": False,
            "detected_language": detected_lang,
            "rejection_reason": "Test, prank, or joke entries cannot be submitted as an official FIR complaint.",
        }

    tokens = [tok.lower() for tok in _tokenize_multilingual(normalized) if _word_has_letter(tok)]
    if tokens and not has_incident:
        casual_hits = sum(1 for tok in tokens if tok in _CASUAL_OR_TEST_WORDS)
        if casual_hits >= 2 or (casual_hits / len(tokens)) >= 0.45:
            return {
                "is_valid_complaint": False,
                "detected_language": detected_lang,
                "rejection_reason": "This looks like a test message, greeting, or casual chat rather than a police complaint. Please describe the real incident, loss, threat, or dispute.",
            }
        if detected_lang in ("English", "Hinglish"):
            return {
                "is_valid_complaint": False,
                "detected_language": detected_lang,
                "rejection_reason": "No actionable incident, offence, loss, or threat was detected. Please clearly describe what happened so an FIR draft can be created.",
            }

    return {"is_valid_complaint": True, "detected_language": detected_lang, "rejection_reason": ""}


def validate_meaningful_address(address_str="", field_label="Address"):
    raw = str(address_str or "").strip()
    if not raw:
        return False, f"{field_label} is required."

    meaningful_chars = [ch for ch in raw if unicodedata.category(ch)[0] in ("L", "M", "N")]
    if len(meaningful_chars) < 2:
        return False, f"{field_label} must be at least 2 characters (e.g. a village, town, or landmark)."

    words = [tok for tok in _tokenize_multilingual(raw) if _word_has_letter(tok)]
    if len(words) < 1:
        return False, f"{field_label} must include at least one valid place or town name."

    compact = re.sub(r"\s+", "", raw.lower())
    if re.search(r"(.)\1{4,}", compact) or _has_keyboard_mash(raw):
        return False, f"{field_label} appears invalid. Please enter a real village, town, street, or landmark."

    non_dummy_words = [w for w in words if w.lower() not in _DUMMY_ADDRESS_WORDS]
    if not non_dummy_words:
        return False, f"{field_label} cannot be placeholder text like 'home', 'abc', or 'asdf'."

    return True, ""


def _parse_json_object(raw_text):
    text = str(raw_text or "").strip()
    if not text:
        raise ValueError("Empty LLM response")
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.DOTALL).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start : end + 1])
        raise


def get_bedrock_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client(service_name="bedrock-runtime", region_name=AWS_REGION)


def _invoke_llm_json(prompt, max_tokens=1400, timeout_sec=10.0):
    if has_aws_credentials() and BEDROCK_MODEL_ID and boto3 is not None:
        try:
            client = get_bedrock_client()
            resp = client.converse(
                modelId=BEDROCK_MODEL_ID,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={"maxTokens": max_tokens, "temperature": 0.1},
            )
            txt = resp["output"]["message"]["content"][0]["text"]
            if txt:
                return txt
        except Exception:
            pass

    if GROQ_API_KEY and httpx is not None:
        for model_name in ("llama-3.3-70b-versatile", "llama-3.1-8b-instant"):
            try:
                with httpx.Client(timeout=timeout_sec) as client:
                    resp = client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                        json={
                            "model": model_name,
                            "messages": [{"role": "user", "content": prompt}],
                            "temperature": 0.1,
                            "response_format": {"type": "json_object"},
                        },
                    )
                if resp.status_code == 200:
                    return resp.json()["choices"][0]["message"]["content"]
            except Exception:
                continue

    if GEMINI_API_KEY and httpx is not None:
        try:
            url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
            with httpx.Client(timeout=timeout_sec) as client:
                resp = client.post(
                    url,
                    headers={"x-goog-api-key": GEMINI_API_KEY},
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {
                            "temperature": 0.1,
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
            with httpx.Client(timeout=timeout_sec) as client:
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


def validate_complaint_semantics(form_data=None, fir_text="", language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    category = str(fd.get("category") or "").strip()
    narrative_candidate = str(fd.get("narrative") or fd.get("refinedNarrative") or "").strip()
    user_text = narrative_candidate or str(fir_text or "").strip()

    heuristic = _run_heuristic_validation(user_text, category=category)
    if not heuristic["is_valid_complaint"]:
        return heuristic

    if narrative_candidate and fir_text and bool(fd.get("hasEditedFirText")):
        edited_check = _run_heuristic_validation(fir_text, category=category)
        if not edited_check["is_valid_complaint"]:
            return edited_check

    detected_lang = heuristic["detected_language"]
    if detected_lang == "Unknown":
        detected_lang = str(language or "English")

    local_semantic = _local_semantic_guardrail(user_text, detected_lang, category=category)
    if not local_semantic["is_valid_complaint"]:
        return local_semantic

    guardrail_prompt = f"""
You are a strict semantic intake validator for an Indian citizen police complaint (FIR) system.
Inputs may be in English, Hinglish (Romanized Indian words), or any of the 22 official Indian languages.
Determine whether the text describes ANY genuine citizen grievance, offence, injury, animal attack, civic/property dispute, cyber fraud, threat, loss, or safety issue.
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
    llm_raw = _invoke_llm_json(guardrail_prompt, max_tokens=260, timeout_sec=6.0)
    if llm_raw:
        try:
            parsed = _parse_json_object(llm_raw)
            if isinstance(parsed.get("is_valid_complaint"), bool):
                if not parsed["is_valid_complaint"]:
                    if _has_real_words_and_bns_match(user_text, category=category):
                        return {
                            "is_valid_complaint": True,
                            "detected_language": detected_lang,
                            "rejection_reason": "",
                        }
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

    return {"is_valid_complaint": True, "detected_language": detected_lang, "rejection_reason": ""}


def _keyword_matches(normalized: str, tokens: set[str], kw: str) -> int:
    lk = kw.lower().strip()
    if not lk:
        return 0
    if " " in lk:
        if re.search(rf"(?<!\w){re.escape(lk)}(?!\w)", normalized):
            return 4
        return 0
    if lk in tokens:
        return 3
    if not lk.isascii() and lk in normalized:
        return 3
    return 0


def detect_bns_sections(narrative_text="", selected_category=""):
    normalized = str(narrative_text or "").lower().strip()
    tokens = {tok.lower() for tok in _tokenize_multilingual(normalized)}
    cat = str(selected_category or "").lower().strip()
    scored = []

    for section in BNS_CATALOG:
        kw_score = 0
        matched_kw = 0
        for kw in section["keywords"]:
            pts = _keyword_matches(normalized, tokens, kw)
            if pts > 0:
                kw_score += pts
                matched_kw += 1

        if normalized:
            if matched_kw == 0:
                continue
            cat_bonus = 2 if (cat and cat != "other" and section["category"] == cat) else 0
            scored.append((kw_score + cat_bonus, matched_kw, int(section["cognizable"]), section))
        elif cat and cat != "other" and section["category"] == cat:
            scored.append((2, 0, int(section["cognizable"]), section))

    scored.sort(key=lambda x: (x[0], x[1], x[2]), reverse=True)
    picks = [item[3] for item in scored[:4]]
    return [{k: v for k, v in s.items() if k != "keywords"} for s in picks]


def _extract_section_number(code_str: str):
    match = re.search(r"(\d{1,3})", str(code_str or ""))
    return int(match.group(1)) if match else None


def _normalize_ai_bns_sections(raw_sections):
    normalized = []
    seen_codes = set()
    for item in raw_sections or []:
        if isinstance(item, dict):
            raw_code = str(item.get("bns") or item.get("bnsSection") or item.get("section") or "").strip()
            raw_code = re.sub(r"^(?:BNS|Section|Sec\.?)\s*", "", raw_code, flags=re.IGNORECASE).strip()
            sec_num = _extract_section_number(raw_code)
            if not raw_code or sec_num is None or sec_num < 1 or sec_num > 358:
                continue
            low = raw_code.lower()
            if low in seen_codes:
                continue
            seen_codes.add(low)
            cat_match = _BNS_BY_CODE.get(low)
            title = str(item.get("title") or (cat_match["title"] if cat_match else f"BNS Section {raw_code}")).strip()
            ipc = str(item.get("ipc") or item.get("ipcEquivalent") or (cat_match["ipcEquivalent"] if cat_match else "BNS 2023")).strip()
            applicability = str(
                item.get("applicability")
                or item.get("legalSummary")
                or (cat_match["legalSummary"] if cat_match else "")
            ).strip()
            cognizable = bool(item.get("cognizable", cat_match["cognizable"] if cat_match else True))
            normalized.append(
                {
                    "id": (cat_match["id"] if cat_match else f"bns-{re.sub(r'[^a-z0-9]+', '-', low)}"),
                    "bnsSection": raw_code,
                    "title": title,
                    "ipcEquivalent": ipc,
                    "cognizable": cognizable,
                    "legalSummary": applicability or (cat_match["legalSummary"] if cat_match else title),
                    "applicability": applicability or (cat_match["legalSummary"] if cat_match else title),
                }
            )
        elif isinstance(item, str) and item.strip():
            raw_code = re.sub(r"^(?:BNS|Section|Sec\.?)\s*", "", item.strip(), flags=re.IGNORECASE).strip()
            sec_num = _extract_section_number(raw_code)
            if not raw_code or sec_num is None or sec_num < 1 or sec_num > 358:
                continue
            low = raw_code.lower()
            if low in seen_codes:
                continue
            seen_codes.add(low)
            cat_match = _BNS_BY_CODE.get(low)
            if cat_match:
                normalized.append({k: v for k, v in cat_match.items() if k != "keywords"})
            else:
                normalized.append(
                    {
                        "id": f"bns-{re.sub(r'[^a-z0-9]+', '-', low)}",
                        "bnsSection": raw_code,
                        "title": f"Section {raw_code} BNS, 2023",
                        "ipcEquivalent": "BNS 2023",
                        "cognizable": True,
                        "legalSummary": f"Statutory provision under Section {raw_code} of Bharatiya Nyaya Sanhita (BNS), 2023.",
                        "applicability": "Statutory provision selected for SHO legal review.",
                    }
                )
    return normalized[:5]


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


def extract_universal_entities_fallback(narrative="", form_data=None):
    fd = form_data if isinstance(form_data, dict) else {}
    text = str(narrative or "").strip()
    now_ist = datetime.now(_IST_TZ).date()

    extracted_date = None
    iso_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", text)
    dmy_match = re.search(r"\b(\d{1,2}[/\-.]\d{1,2}[/\-.]20\d{2})\b", text)
    if iso_match:
        extracted_date = iso_match.group(1)
    elif dmy_match:
        raw_dmy = dmy_match.group(1).replace(".", "/").replace("-", "/")
        for fmt in ("%d/%m/%Y", "%d/%m/%y"):
            try:
                extracted_date = datetime.strptime(raw_dmy, fmt).date().isoformat()
                break
            except ValueError:
                continue
    else:
        low = text.lower()
        if re.search(r"\b(day before yesterday|parso)\b", low):
            extracted_date = (now_ist - timedelta(days=2)).isoformat()
        elif re.search(r"\b(yesterday|last night|kal)\b", low):
            extracted_date = (now_ist - timedelta(days=1)).isoformat()
        elif re.search(r"\b(today|this morning|tonight|aaj)\b", low):
            extracted_date = now_ist.isoformat()

    extracted_time = None
    time_match = re.search(r"\b(\d{1,2}(?::\d{2})?\s?(?:am|pm|a\.m\.|p\.m\.))\b", text, re.IGNORECASE)
    if not time_match:
        time_match = re.search(r"\b(\d{1,2})\s*baje\b", text, re.IGNORECASE)
        if time_match:
            extracted_time = f"{time_match.group(1)} baje"
    else:
        extracted_time = re.sub(r"\s+", " ", time_match.group(1)).upper()

    clue_parts = []
    seen_clues = set()

    for m in re.finditer(r"\b([A-Za-z]{2})[\s\-]?(\d{1,2})[\s\-]?([A-Za-z]{1,3})[\s\-]?(\d{4})\b", text):
        prefix = m.group(1).upper()
        if prefix in _VALID_RTO_PREFIXES:
            plate = f"{prefix}-{m.group(2).zfill(2)}-{m.group(3).upper()}-{m.group(4)}"
            if plate not in seen_clues:
                seen_clues.add(plate)
                clue_parts.append(f"Vehicle {plate}")

    for m in re.finditer(r"\b([A-Za-z0-9.\-_]{2,40}@[a-zA-Z]{2,20})\b", text):
        candidate = m.group(1)
        domain = candidate.split("@", 1)[1].lower()
        if domain not in _EMAIL_DOMAINS and candidate not in seen_clues:
            seen_clues.add(candidate)
            clue_parts.append(f"UPI ID {candidate}")

    reporter_phone = re.sub(r"\D", "", str(fd.get("reporterPhone") or ""))
    for m in re.finditer(r"(?<!\d)(?:\+91[\s\-]?|0)?([6-9]\d{9})(?!\d)", text):
        num = m.group(1)
        if num != reporter_phone and num not in seen_clues:
            seen_clues.add(num)
            clue_parts.append(f"Phone {num}")

    return {
        "incidentDate": extracted_date,
        "incidentTime": extracted_time,
        "placeOfOccurrence": None,
        "accusedDetails": ", ".join(clue_parts) if clue_parts else None,
    }


def _clean_nullable_field(val, max_len=300):
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.lower() in ("null", "none", "n/a", "na", "unspecified", "not mentioned"):
        return None
    return s[:max_len]


def _build_refined_narrative(form_data, extra_answers=None, extracted_entities=None):
    fd = form_data if isinstance(form_data, dict) else {}
    ent = extracted_entities if isinstance(extracted_entities, dict) else {}
    name = (fd.get("reporterName") or "").strip() or "the complainant"
    date_val = (ent.get("incidentDate") or fd.get("incidentDate") or "").strip() or "the reported date"
    time_val = (ent.get("incidentTime") or fd.get("incidentTime") or "").strip()
    time_part = f" at approximately {time_val}" if time_val else ""
    location = (ent.get("placeOfOccurrence") or fd.get("location") or "").strip() or "the reported location"
    base_narrative = (fd.get("narrative") or "").strip()

    answer_lines = [str(v or "").strip() for v in (extra_answers or {}).values() if str(v or "").strip()]
    extra_str = f" Additional details: {' '.join(answer_lines)}" if answer_lines else ""

    if base_narrative:
        return f"{base_narrative}{extra_str}"

    accused = (ent.get("accusedDetails") or fd.get("accusedDetails") or "").strip()
    accused_str = f" Suspect / vehicle / account details: {accused}." if accused else ""
    return f"On {date_val}{time_part} at {location}, {name} states:{extra_str}{accused_str}".strip()


def _build_contextual_questions(form_data, has_audio=False, evidence_count=0, extracted_entities=None):
    fd = form_data if isinstance(form_data, dict) else {}
    ent = extracted_entities if isinstance(extracted_entities, dict) else {}
    narrative = str(fd.get("narrative") or "").strip()
    category = str(fd.get("category") or "")
    questions = []

    effective_time = str(ent.get("incidentTime") or fd.get("incidentTime") or "").strip()
    effective_accused = str(ent.get("accusedDetails") or fd.get("accusedDetails") or "").strip()

    if not effective_time:
        questions.append(
            {
                "id": "q_time",
                "question": "What was the exact or approximate time when the incident happened?",
                "placeholder": "e.g. Between 7:15 PM and 7:30 PM",
            }
        )

    if not effective_accused:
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
                    "placeholder": "e.g. Name of person/entity, address, or any contact/vehicle clue",
                }
            )

    if evidence_count == 0 and not has_audio and len(questions) < 2:
        questions.append(
            {
                "id": "q_evidence",
                "question": "Do you have any supporting photos, bills, medical slips, messages, or nearby witnesses/CCTV?",
                "placeholder": "e.g. Hospital slip, photo, WhatsApp chat, or neighbour witness",
            }
        )

    if len(narrative) < 90 and len(questions) < 2:
        questions.append(
            {
                "id": "q_sequence",
                "question": "Please briefly mention what happened right before and right after the incident.",
                "placeholder": "e.g. Informed 112 immediately or visited the clinic/hospital",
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


def analyze_complaint(complaint, language="en", has_audio=False, evidence_count=0):
    fd = complaint if isinstance(complaint, dict) else {"narrative": str(complaint or "")}
    narrative = str(fd.get("narrative") or "").strip()
    category = str(fd.get("category") or "other").strip() or "other"

    now_ist = datetime.now(_IST_TZ).date()
    today_iso = now_ist.isoformat()
    yesterday_iso = (now_ist - timedelta(days=1)).isoformat()
    day_before_iso = (now_ist - timedelta(days=2)).isoformat()

    fallback_entities = extract_universal_entities_fallback(narrative, fd)
    fallback_sections = detect_bns_sections(narrative, category)
    detected_language = detect_language_label(narrative)

    prompt = f"""
You are a senior Indian criminal law assistant helping a citizen prepare a formal police FIR application under Bharatiya Nyaya Sanhita (BNS), 2023 (Sections 1 to 358 only) and BNSS, 2023.
The citizen may write in English, Hinglish (Romanized Hindi/Indian words), or any of the 22 official Indian languages.
Today's IST date is {today_iso} (yesterday = {yesterday_iso}, day before yesterday = {day_before_iso}).

Inputs:
- Category hint: {json.dumps(category)}
- Manual incident date input: {json.dumps(fd.get("incidentDate") or "")}
- Manual incident time input: {json.dumps(fd.get("incidentTime") or "")}
- Manual place/landmark input (note: may have come from device GPS): {json.dumps(fd.get("location") or "")}
- Manual accused input: {json.dumps(fd.get("accusedDetails") or "")}
- Target UI language code: {json.dumps(language)}
- Citizen narrative:
{json.dumps(narrative, ensure_ascii=False)}

STRICT RULES:
1. Reject gibberish, spam, jokes, pranks, or non-incident chat cleanly (`is_valid_complaint: false` + clear `rejection_reason`). Support all genuine complaints across ALL of BNS 2023 (Sections 1-358), including custom civic/safety/animal/property/consumer/cyber issues.
2. `incident_date`: Extract date from the narrative in YYYY-MM-DD (resolving Hinglish/English relative terms like "kal" or "last night" -> {yesterday_iso}, "parso" -> {day_before_iso}, "aaj"/"today" -> {today_iso}). Use `null` if no date is mentioned in narrative.
3. `incident_time`: Extract time/period mentioned in narrative (e.g. "08:30 PM", "morning around 9 AM"), or `null` if absent.
4. `place_of_occurrence`: Extract ONLY the specific incident spot, landmark, road, shop, or city explicitly stated in the narrative. NEVER copy complainant residential/GPS address unless no place exists in narrative and manual place is distinct. Return `null` if no spot is mentioned in narrative.
5. `accused_details`: Extract named person(s), shop/company/entity, suspect description, phone numbers, UPI/bank IDs, or vehicle numbers from narrative, or `null` if absent.
6. `formal_statement`: Write one clean, crisp, factual formal police statement paragraph suitable for an SHO FIR application (convert Hinglish/colloquial wording into polished formal English or the selected Indian script if target language is non-English; NEVER copy raw Hinglish verbatim and NEVER invent facts).
7. `bns_sections`: Array of 1-4 exact BNS 2023 sections (section numbers strictly within 1 to 358 — NEVER cite IPC numbers 379/420/506 in the `bns` field!). Include `bns`, `ipc`, `title`, `cognizable` (boolean), and 1-sentence `applicability`.
8. `required_documents`: 3-4 concise evidence items specifically tailored to these facts.
9. `needs_deep_verification`: true for rare, multi-offence, civil-criminal boundary, or ambiguous complaints; otherwise false.
10. `questions`: At most 2 short clarifying questions ONLY for genuinely missing facts (skip asking what the narrative already answers).

Respond STRICTLY as valid JSON matching this schema:
{{
  "is_valid_complaint": true,
  "detected_language": "English",
  "rejection_reason": "",
  "incident_date": null,
  "incident_time": null,
  "place_of_occurrence": null,
  "accused_details": null,
  "formal_statement": "...",
  "bns_sections": [
    {{
      "bns": "291",
      "ipc": "IPC 289",
      "title": "...",
      "cognizable": true,
      "applicability": "..."
    }}
  ],
  "required_documents": ["...", "..."],
  "needs_deep_verification": false,
  "questions": []
}}
"""
    llm_raw = _invoke_llm_json(prompt, max_tokens=1400, timeout_sec=10.0)
    ai_used = False
    ai_entities = dict(fallback_entities)
    detected_sections = list(fallback_sections)
    formal_statement = ""
    required_documents = CATEGORY_DOCUMENT_CHECKLISTS.get(category, CATEGORY_DOCUMENT_CHECKLISTS["other"])
    needs_deep_verification = len(fallback_sections) == 0
    is_valid_complaint = True
    rejection_reason = ""
    ai_questions = []

    if llm_raw:
        try:
            parsed = _parse_json_object(llm_raw)
            ai_used = True
            if isinstance(parsed.get("is_valid_complaint"), bool):
                is_valid_complaint = parsed["is_valid_complaint"]
                rejection_reason = str(parsed.get("rejection_reason") or "").strip()
            if parsed.get("detected_language"):
                detected_language = str(parsed["detected_language"]).strip()

            ai_entities = {
                "incidentDate": _clean_nullable_field(parsed.get("incident_date"), 32) or fallback_entities["incidentDate"],
                "incidentTime": _clean_nullable_field(parsed.get("incident_time"), 64) or fallback_entities["incidentTime"],
                "placeOfOccurrence": _clean_nullable_field(parsed.get("place_of_occurrence"), 240),
                "accusedDetails": _clean_nullable_field(parsed.get("accused_details"), 300) or fallback_entities["accusedDetails"],
            }

            candidate_stmt = str(
                parsed.get("formal_statement")
                or parsed.get("refinedNarrative")
                or parsed.get("summary")
                or ""
            ).strip()
            if candidate_stmt:
                formal_statement = candidate_stmt

            parsed_sections = _normalize_ai_bns_sections(
                parsed.get("bns_sections") or parsed.get("suggested_sections")
            )
            if parsed_sections:
                detected_sections = parsed_sections

            if not is_valid_complaint and detected_sections:
                if _has_real_words_and_bns_match(narrative, category=category, extra_sections=detected_sections):
                    is_valid_complaint = True
                    rejection_reason = ""

            if isinstance(parsed.get("required_documents"), list):
                cleaned_docs = [str(d).strip() for d in parsed["required_documents"] if str(d).strip()]
                if cleaned_docs:
                    required_documents = cleaned_docs[:5]

            if isinstance(parsed.get("needs_deep_verification"), bool):
                needs_deep_verification = parsed["needs_deep_verification"] or len(detected_sections) == 0
            else:
                needs_deep_verification = len(detected_sections) == 0

            ai_questions = _normalize_llm_questions(parsed.get("questions"))
        except Exception:
            ai_used = False

    if not formal_statement:
        formal_statement = _build_refined_narrative(fd, extracted_entities=ai_entities)

    default_questions = _build_contextual_questions(
        fd,
        has_audio=has_audio,
        evidence_count=evidence_count,
        extracted_entities=ai_entities,
    )
    effective_time = ai_entities.get("incidentTime") or fd.get("incidentTime")
    effective_accused = ai_entities.get("accusedDetails") or fd.get("accusedDetails")
    needs_followup_rule = is_valid_complaint and (
        len(narrative) < 120
        or not str(effective_time or "").strip()
        or not str(effective_accused or "").strip()
    )

    if ai_used:
        questions = ai_questions if ai_questions else (default_questions if needs_followup_rule else [])
    else:
        questions = default_questions if needs_followup_rule else []

    if not is_valid_complaint:
        questions = []

    classification_label = (
        PENDING_CLASSIFICATION_LABEL
        if not detected_sections
        else ", ".join(f"Sec {s['bnsSection']}" for s in detected_sections)
    )

    return {
        "is_valid_complaint": is_valid_complaint,
        "rejection_reason": rejection_reason,
        "summary": formal_statement,
        "formalStatement": formal_statement,
        "refinedNarrative": formal_statement,
        "draft": formal_statement,
        "extractedEntities": ai_entities,
        "missing_information": [q["id"] for q in questions],
        "questions": questions,
        "suggested_sections": [s["bnsSection"] for s in detected_sections],
        "detectedSections": detected_sections,
        "requiredDocuments": required_documents,
        "needsDeepVerification": needs_deep_verification,
        "classificationLabel": classification_label,
        "detectedLanguage": detected_language,
        "needsFollowUp": len(questions) > 0,
        "aiUsed": ai_used,
    }


def process_followup(form_data, answers=None, skipped=False, round_num=1, language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    answers = answers if isinstance(answers, dict) else {}
    effective_answers = {} if skipped else answers

    merged_text = " ".join(
        [str(fd.get("narrative") or "")] + [str(v or "") for v in effective_answers.values()]
    ).strip()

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

    if effective_answers:
        enriched_fd = {**fd, "narrative": merged_text}
        reanalyzed = analyze_complaint(enriched_fd, language=language)
        return {
            "needsFollowUp": should_ask_round_two,
            "questions": round_two_questions,
            "refinedNarrative": reanalyzed["refinedNarrative"],
            "formalStatement": reanalyzed["formalStatement"],
            "detectedSections": reanalyzed["detectedSections"],
            "extractedEntities": reanalyzed["extractedEntities"],
            "requiredDocuments": reanalyzed["requiredDocuments"],
            "needsDeepVerification": reanalyzed["needsDeepVerification"],
            "classificationLabel": reanalyzed["classificationLabel"],
            "aiUsed": reanalyzed["aiUsed"],
        }

    existing_entities = fd.get("extractedEntities") or extract_universal_entities_fallback(
        str(fd.get("narrative") or ""), fd
    )
    refined_narrative = str(fd.get("refinedNarrative") or "").strip() or _build_refined_narrative(
        fd, effective_answers, extracted_entities=existing_entities
    )
    detected_sections = fd.get("detectedSections") or detect_bns_sections(
        merged_text, str(fd.get("category") or "")
    )
    return {
        "needsFollowUp": should_ask_round_two,
        "questions": round_two_questions,
        "refinedNarrative": refined_narrative,
        "formalStatement": refined_narrative,
        "detectedSections": detected_sections,
        "extractedEntities": existing_entities,
        "requiredDocuments": fd.get("requiredDocuments")
        or CATEGORY_DOCUMENT_CHECKLISTS.get(str(fd.get("category") or "other"), CATEGORY_DOCUMENT_CHECKLISTS["other"]),
        "needsDeepVerification": len(detected_sections) == 0,
        "classificationLabel": PENDING_CLASSIFICATION_LABEL if not detected_sections else "",
        "aiUsed": False,
    }


def verify_complaint_summary(form_data=None, summary_text="", selected_sections=None, language="en"):
    fd = form_data if isinstance(form_data, dict) else {}
    narrative = str(fd.get("narrative") or fd.get("refinedNarrative") or summary_text or "").strip()
    category = str(fd.get("category") or "other").strip() or "other"

    validation = validate_complaint_semantics(fd, fir_text=summary_text, language=language)
    fallback_entities = extract_universal_entities_fallback(narrative, fd)
    stored_entities = fd.get("extractedEntities") if isinstance(fd.get("extractedEntities"), dict) else {}
    merged_entities = {
        "incidentDate": stored_entities.get("incidentDate") or fallback_entities.get("incidentDate"),
        "incidentTime": stored_entities.get("incidentTime") or fallback_entities.get("incidentTime"),
        "placeOfOccurrence": stored_entities.get("placeOfOccurrence"),
        "accusedDetails": stored_entities.get("accusedDetails") or fallback_entities.get("accusedDetails"),
    }

    chosen_sections = _normalize_ai_bns_sections(selected_sections)
    detected = detect_bns_sections(narrative, category)
    verified_list = chosen_sections or detected
    if not validation["is_valid_complaint"] and verified_list:
        if _has_real_words_and_bns_match(narrative, category=category, extra_sections=verified_list):
            validation = {
                "is_valid_complaint": True,
                "detected_language": validation.get("detected_language") or detect_language_label(narrative),
                "rejection_reason": "",
            }
    required_documents = (
        fd.get("requiredDocuments")
        if isinstance(fd.get("requiredDocuments"), list) and fd.get("requiredDocuments")
        else CATEGORY_DOCUMENT_CHECKLISTS.get(category, CATEGORY_DOCUMENT_CHECKLISTS["other"])
    )
    needs_deep_verification = bool(fd.get("needsDeepVerification")) or len(verified_list) == 0

    if validation["is_valid_complaint"] and narrative:
        verify_prompt = f"""
Review this Indian citizen FIR draft under BNS 2023 (Sections 1 to 358 only) and BNSS 2023.
Citizen category: {json.dumps(category)}
Selected sections so far: {json.dumps([s.get("bnsSection") for s in verified_list])}
Extracted entities: {json.dumps(merged_entities, ensure_ascii=False)}
Narrative:
{json.dumps(narrative, ensure_ascii=False)}

Return strict JSON:
{{
  "verified_sections": [
    {{
      "bns": "291",
      "ipc": "IPC 289",
      "title": "...",
      "cognizable": true,
      "applicability": "1-sentence rationale tied directly to facts"
    }}
  ],
  "missing_details": ["only cite facts missing from BOTH the narrative and form inputs"],
  "required_documents": ["3-4 evidence items tailored to this incident"],
  "severity_level": "High|Medium|Low",
  "severity_rationale": "1 concise sentence",
  "needs_deep_verification": false
}}
Preserve user-selected valid BNS sections (1-358) if applicable, or clarify exact BNS 1-358 sections. Never output BNS > 358.
"""
        llm_raw = _invoke_llm_json(verify_prompt, max_tokens=1100, timeout_sec=9.0)
        if llm_raw:
            try:
                parsed = _parse_json_object(llm_raw)
                ai_sections = _normalize_ai_bns_sections(parsed.get("verified_sections"))
                if chosen_sections:
                    by_code = {s["bnsSection"].lower(): s for s in ai_sections}
                    verified_list = [by_code.get(c["bnsSection"].lower(), c) for c in chosen_sections]
                elif ai_sections:
                    verified_list = ai_sections
                if isinstance(parsed.get("required_documents"), list):
                    docs = [str(d).strip() for d in parsed["required_documents"] if str(d).strip()]
                    if docs:
                        required_documents = docs[:5]
                if isinstance(parsed.get("missing_details"), list):
                    ai_missing = [str(m).strip() for m in parsed["missing_details"] if str(m).strip()]
                else:
                    ai_missing = None
                if isinstance(parsed.get("needs_deep_verification"), bool):
                    needs_deep_verification = parsed["needs_deep_verification"] or len(verified_list) == 0
                ai_sev = str(parsed.get("severity_level") or "").strip()
                ai_sev_reason = str(parsed.get("severity_rationale") or "").strip()
            except Exception:
                ai_missing = None
                ai_sev = ""
                ai_sev_reason = ""
        else:
            ai_missing = None
            ai_sev = ""
            ai_sev_reason = ""
    else:
        ai_missing = None
        ai_sev = ""
        ai_sev_reason = ""

    has_cognizable = any(bool(s.get("cognizable")) for s in verified_list)

    missing_details = []
    effective_time = str(merged_entities.get("incidentTime") or fd.get("incidentTime") or "").strip()
    effective_accused = str(merged_entities.get("accusedDetails") or fd.get("accusedDetails") or "").strip()

    if ai_missing is not None:
        missing_details = ai_missing
    else:
        if not effective_time:
            missing_details.append("Exact or approximate time of the incident helps align station records and CCTV timelines.")
        if not str(fd.get("policeStation") or "").strip():
            missing_details.append("Specify your nearest Police Station (you can still file a Zero-FIR at any station under Sec 173 BNSS).")
        if not effective_accused:
            missing_details.append("Note any suspect description, vehicle plate, UPI/phone clue, CCTV location, or witness contact details.")
        if len(fd.get("evidenceFiles") or []) == 0:
            missing_details.append("Attach supporting photos, screenshots, bills, or medical slip (MLC) if available.")
        if len(narrative) < 80:
            missing_details.append("Expand the chronological narrative with exact sequence of events and estimated loss or injury.")

    norm_lower = narrative.lower()
    if not validation["is_valid_complaint"]:
        severity_level = "Invalid"
        severity_rationale = validation["rejection_reason"]
        legal_status = "Needs Valid Incident Details"
        legal_summary = validation["rejection_reason"]
    elif ai_sev in ("High", "Medium", "Low") and ai_sev_reason:
        severity_level = ai_sev
        severity_rationale = ai_sev_reason
        if has_cognizable:
            legal_status = "Cognizable Zero-FIR Eligible (Sec 173 BNSS)"
            legal_summary = "Mapped offences include cognizable BNS 2023 provisions. Police must record FIR without territorial refusal."
        elif not verified_list:
            legal_status = PENDING_CLASSIFICATION_LABEL
            legal_summary = "Incident falls outside basic keyword presets; Station SHO / PartyRock review determines exact BNS classification under Sec 173 BNSS."
        else:
            legal_status = "Non-Cognizable / Police Diary Report"
            legal_summary = "Section 174 BNSS applies to non-cognizable complaints; station duty officer records an NCR."
    elif not verified_list:
        severity_level = "Medium"
        severity_rationale = "Custom complaint awaiting AI / Station SHO legal section classification."
        legal_status = PENDING_CLASSIFICATION_LABEL
        legal_summary = "No exact preset BNS match found offline; run online verification / PartyRock or submit for Station SHO classification under Sec 173 BNSS."
    elif category in ("harassment", "traffic", "fraud") or any(
        w in norm_lower for w in ("snatch", "robbery", "weapon", "knife", "fracture", "blood", "assault", "accident", "dog bite", "mauled")
    ):
        severity_level = "High"
        severity_rationale = "Involves personal safety, bodily injury, cyber trace window, or street snatching requiring prompt station action."
        legal_status = "Cognizable Zero-FIR Eligible (Sec 173 BNSS)"
        legal_summary = "Mapped offences include cognizable BNS 2023 provisions. Police cannot refuse FIR registration on territorial grounds."
    elif has_cognizable:
        severity_level = "Medium"
        severity_rationale = "Cognizable offence mapped under BNS 2023; eligible for direct FIR registration and investigation."
        legal_status = "Cognizable Zero-FIR Eligible (Sec 173 BNSS)"
        legal_summary = "At least one mapped section is cognizable under BNSS 2023, requiring immediate FIR registration and a free copy to the informant."
    else:
        severity_level = "Low"
        severity_rationale = "Mapped provisions appear non-cognizable (NCR); station duty officer may record a Non-Cognizable Report or preventive inquiry."
        legal_status = "Non-Cognizable / Police Diary Report"
        legal_summary = "Section 174 BNSS applies to non-cognizable complaints; consult the station officer if aggravated circumstances apply."

    return {
        "is_valid_complaint": validation["is_valid_complaint"],
        "detected_language": validation["detected_language"],
        "rejection_reason": validation["rejection_reason"],
        "verified_sections": [
            {
                **sec,
                "applicability": sec.get("applicability")
                or sec.get("legalSummary")
                or "Primary statutory fit under BNS 2023 based on citizen statement.",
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
        "required_documents": required_documents,
        "extractedEntities": merged_entities,
        "needsDeepVerification": needs_deep_verification,
        "classificationLabel": PENDING_CLASSIFICATION_LABEL if not verified_list else "",
        "provider": "NyayaAssist BNS 2023 Legal Verifier",
    }
