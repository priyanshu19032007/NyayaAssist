<div align="center">

<br />

# ⚖️ NyayaAssist
### Citizen Legal Triage & BNS / BNSS 2023 FIR Drafting Engine

*Turning distressed speech, text, and evidence into police-ready **Section 173 BNSS** FIR applications across **22 official Indian languages + English** — in under 2 minutes.*

<br />

<p>
  <a href="https://nyaya-assist-one.vercel.app/">
    <img src="https://img.shields.io/badge/▶_LAUNCH_LIVE_APP-nyaya--assist--one.vercel.app-059669?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch Live App" />
  </a>
  &nbsp;
  <a href="https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier">
    <img src="https://img.shields.io/badge/⚡_OPEN_AWS_PARTYROCK-BNS_Legal_Verifier-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" alt="Open AWS PartyRock Verifier" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/WeMakeDevs_AWS_Winter_Hackathon-2026-232F3E?style=flat-square&logo=amazonaws&logoColor=FF9900" alt="WeMakeDevs AWS Winter Hackathon" />
  <img src="https://img.shields.io/badge/Statutes-BNS_%26_BNSS_2023-1D4ED8?style=flat-square" alt="BNS and BNSS 2023" />
  <img src="https://img.shields.io/badge/Languages-22_Indic_%2B_EN_(LTR_%2B_RTL)-0F766E?style=flat-square" alt="22 Official Indian Languages" />
  <img src="https://img.shields.io/badge/Runtime_Dependencies-Only_3-6366F1?style=flat-square" alt="3 Runtime Dependencies" />
  <img src="https://img.shields.io/badge/Prod_JS_Bundle-348_kB-0284C7?style=flat-square" alt="348 kB Production Bundle" />
</p>

<p>
  <a href="#judge-quickstart">30s Judge Walkthrough</a> &nbsp;•&nbsp;
  <a href="#problem-impact">Legal Problem</a> &nbsp;•&nbsp;
  <a href="#bnss-rights">BNSS Rights</a> &nbsp;•&nbsp;
  <a href="#live-scenarios">Case Simulations</a> &nbsp;•&nbsp;
  <a href="#architecture">AWS Architecture</a> &nbsp;•&nbsp;
  <a href="#deep-dive">Technical Docs</a> &nbsp;•&nbsp;
  <a href="#team">Team</a>
</p>

</div>

---

<a id="judge-quickstart"></a>
## ⚡ 30-Second Judge Evaluation Guide

> [!TIP]
> **Zero local setup or credentials required.** Test the entire citizen-to-FIR pipeline live right now:
>
> 1. **Open the Live App:** Launch [**nyaya-assist-one.vercel.app**](https://nyaya-assist-one.vercel.app/) and pick any incident category on **Step 1**.
> 2. **Run a 1-Click Legal Case:** On **Step 2**, tap a Demo Sample (`UPI Fraud`, `Bike Theft`, or `Threat`) to see live **BNS 2023 ↔ Erstwhile IPC** scoring and bounded **2-round AI clarifying questions**.
> 3. **Inspect the Official Draft:** On **Step 3**, review the editable **Section 173 BNSS** A4 FIR application, test **Listen Aloud** audio narration, and trigger the **A4 Print / PDF** layout (renders crisp white paper even from Dark Mode).
> 4. **Cross-Verify on AWS PartyRock:** On **Step 4**, click **Copy Summary & Open Verifier** to cross-check BNS sections, evidence checklists, and BNSS rights in our live [**AWS PartyRock App**](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier).
> 5. **Preview Live Tracking:** Open **Track Status** in the top navbar and enter Demo ID **`CMP-2026-00123`** to inspect the 3-stage station progression.

### At a Glance

| 🌐 Accessibility | ⚖️ Legal Engine | 🛡️ Resilience | 🚀 Frontend Engineering |
| :---: | :---: | :---: | :---: |
| **22 Eighth-Schedule** Indian Languages + English *(incl. RTL for Urdu, Kashmiri & Sindhi)* | **21 Mapped Offences** under **BNS 2023** with erstwhile IPC references & **BNSS 2023** rights | **Zero-Failure Fallback** — full local legal engine runs seamlessly if backend is offline | **3 Runtime Deps** (`react`, `react-dom`, `lucide-react`) • **348 kB** JS bundle |

---

<a id="problem-impact"></a>
## 🎯 The Real-World Problem: India's Post-2024 Legal Gap

Effective **1 July 2024**, India replaced the 164-year-old **IPC (1860)** and **CrPC (1973)** with the **Bharatiya Nyaya Sanhita (BNS), 2023** and **Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023**. While the statutes modernized, the ground reality at local police stations (*Thanas*) still creates friction for ordinary citizens:

| Pain Point at the Police Station | Traditional Experience | With **NyayaAssist** |
| :--- | :--- | :--- |
| **Statutory Renumbering** | Citizens & local typists still cite old IPC sections (`420`, `379`, `506`), causing confusion and delays. | Live engine maps plain incidents to exact **BNS 2023** sections alongside erstwhile IPC equivalents. |
| **Unstructured Distress Stories** | Spoken complaints miss critical legal anchors (time, loss value, UTR/RC number, witness details). | **Max 2-round AI follow-up** asks only for missing facts, with an always-available **Skip** button so distressed users are never blocked. |
| **Language & Literacy Barriers** | Legal drafts are heavily English/jargon-bound; low-literacy citizens cannot verify what they sign. | **Voice input**, **22 Indian languages** (with RTL support), and **Listen Aloud** playback before printing. |
| **Procedural Rights Blindspot** | Citizens get turned away over jurisdiction or don't know they are entitled to a free FIR copy. | Surfaces **Section 173 BNSS** rights (**Zero-FIR**, **e-FIR**, **Free Copy**, escalation path) + 1-tap `112 / 1930 / 1091` helplines. |

---

<a id="bnss-rights"></a>
## 📜 Law-First Design: BNSS 2023 Rights Built Into the Flow

NyayaAssist doesn't just generate text — it operationalizes statutory citizen safeguards directly inside the filing workflow:

| Statutory Provision | Citizen Right | How NyayaAssist Enforces Awareness |
| :--- | :--- | :--- |
| **Section 173(1), BNSS 2023** | **Zero-FIR (Jurisdiction-Free)** | Clarifies that any cognizable offence can be lodged at *any* police station irrespective of where the crime occurred. |
| **Section 173(1)(ii), BNSS 2023** | **Electronic FIR (e-FIR)** | Generates a structured digital draft ready for electronic filing, reminding the complainant of the **3-day signature** requirement. |
| **Section 173(2), BNSS 2023** | **Mandatory Free Copy** | Informs the citizen of their right to receive a recorded copy of the FIR **free of cost, forthwith**. |
| **Section 173(4), BNSS 2023** | **Remedy Against Refusal** | Provides clear escalation steps (written application to the **SP** / jurisdictional Magistrate) if registration is refused. |
| **Section 174, BNSS 2023** | **Cognizable vs. NCR Clarity** | Clearly flags **Direct FIR (Cognizable)** offences so citizens know the exact legal procedure before walking into the *Thana*. |

---

<a id="live-scenarios"></a>
## 🧪 Interactive Case Simulations (Click to Expand)

See how NyayaAssist converts raw citizen distress into legally structured filings — every case below is testable live on [**nyaya-assist-one.vercel.app**](https://nyaya-assist-one.vercel.app/):

<details>
<summary><b>💳 Case 1: UPI / Cyber Financial Fraud</b> — <i>"₹18,500 debited via fake KYC verification call"</i></summary>

<br />

| Stage | NyayaAssist Output |
| :--- | :--- |
| **Citizen Input** | Voice/text narration + uploaded payment screenshot |
| **Mapped Statute** | **BNS Section 318(4)** *(Cheating & Dishonestly Inducing Delivery of Property — Erstwhile IPC 420)* • **Direct FIR (Cognizable)** |
| **Targeted AI Follow-Up** | Checks only missing anchors: exact timestamp, UTR/transaction ID, beneficiary UPI handle *(with Skip fallback)* |
| **Actionable Deliverable** | SHO-addressed A4 FIR draft citing **Sec 173 BNSS** + 1-tap call to **National Cyber Crime Helpline `1930`** to freeze funds |

</details>

<details>
<summary><b>🏍️ Case 2: Vehicle / Property Theft</b> — <i>"Motorcycle stolen outside local market"</i></summary>

<br />

| Stage | NyayaAssist Output |
| :--- | :--- |
| **Citizen Input** | Plain incident narration + optional RC/purchase bill image for OCR extraction |
| **Mapped Statute** | **BNS Section 303(2)** *(Theft — Erstwhile IPC 379)* • **Direct FIR (Cognizable)** |
| **Targeted AI Follow-Up** | Asks for registration/chassis details, approximate theft window, and nearby CCTV availability |
| **Actionable Deliverable** | Printable A4 application + **Zero-FIR** reminder + WhatsApp tracking share + **AWS PartyRock** cross-verification |

</details>

<details>
<summary><b>🛡️ Case 3: Threats & Personal Safety</b> — <i>"Repeated intimidation / stalking near workplace"</i></summary>

<br />

| Stage | NyayaAssist Output |
| :--- | :--- |
| **Citizen Input** | Spoken complaint in regional language (e.g., Marathi, Hindi, Tamil, or Urdu with auto-RTL) + chat screenshots |
| **Mapped Statute** | **BNS Section 351** *(Criminal Intimidation — IPC 506)* and/or **BNS Section 78** *(Stalking — IPC 354D)* |
| **Targeted AI Follow-Up** | Preserves chronology of incidents, accused identifiers (if known), and available digital/witness proof |
| **Actionable Deliverable** | Native-script A4 PDF + **Listen Aloud** verification + 1-tap **Emergency `112` / Women Helpline `1091`** |

</details>

---

<a id="architecture"></a>
## 🏗️ System Architecture & AWS Ecosystem

We engineered a **graceful-degradation architecture**: the citizen portal and **AWS PartyRock** verifier are live today with zero cold-start failures, while the `src/services/api.js` integration layer (`5s AbortController` timeout) plugs seamlessly into our FastAPI + AWS cloud pipeline.

```mermaid
flowchart TD
    subgraph Client["🌐 Citizen Portal — Live on Vercel"]
        UI["React + Vite + Tailwind<br/>22 Indic Languages • Voice • A4 Print"]
        Fallback["Local BNS 2023 Fallback Engine<br/>Zero-Failure Offline Triage & Tracker"]
    end

    subgraph AWS_Live["⚡ Live Public AI Verifier"]
        PR["AWS PartyRock<br/>Independent BNS Mapping, Evidence & Rights"]
    end

    subgraph AWS_Cloud["☁️ Production Backend Pipeline (FastAPI + AWS)"]
        API["FastAPI Orchestrator<br/>/analyze • /followup • /finalize • /track"]
        S3["Amazon S3<br/>Audio & Evidence Vault"]
        Extract["Amazon Transcribe & Textract<br/>Multilingual Speech + Bill OCR"]
        Bedrock["Amazon Bedrock<br/>2-Round Fact Q&A + BNS Drafting"]
        Polly["Amazon Polly<br/>Audio FIR Narration"]
        DB["Amazon DynamoDB & SNS<br/>Tracking IDs + Citizen Alerts"]
        Police["Police Station Triage Dashboard<br/>Verify & Investigate"]
    end

    UI -->|"1-Click Summary Launchpad"| PR
    UI -->|"5s Timeout API Contract"| API
    UI -.->|"Automatic Fallback"| Fallback
    API --> S3 --> Extract --> Bedrock
    Bedrock --> Polly
    Bedrock --> DB --> Police

    classDef live fill:#065f46,stroke:#10b981,color:#ffffff,stroke-width:2px;
    classDef aws fill:#92400e,stroke:#f59e0b,color:#ffffff,stroke-width:2px;
    classDef cloud fill:#1e3a8a,stroke:#3b82f6,color:#ffffff,stroke-width:1.5px;

    class UI,Fallback live;
    class PR aws;
    class API,S3,Extract,Bedrock,Polly,DB,Police cloud;
```

### Citizen Flow (4 Steps + Live Tracking)

```mermaid
flowchart LR
    S1["1. Category<br/>Cyber • Theft • Safety"] --> S2["2. Intake<br/>Voice/Text + Evidence"]
    S2 --> S3["3. Legal Draft<br/>BNS + 2-Round Q&A + A4 PDF"]
    S3 --> S4["4. Verify & Act<br/>PartyRock + Rights + Track ID"]

    classDef step fill:#1e293b,stroke:#38bdf8,color:#f8fafc,stroke-width:1.5px;
    class S1,S2,S3,S4 step;
```

---

## 🛠️ Engineering Decisions Worth Noting

- **No Bloated Dependencies:** Built with strictly **3 runtime packages** (`react`, `react-dom`, `lucide-react`) — keeping the production bundle lean (`348 kB` JS, `51 kB` CSS) with pure CSS transitions and zero heavy i18n or animation libraries.
- **Indic-Safe A4 Print Engine:** Native `@media print` stylesheets force clean black-on-white formal SHO formatting across Devanagari, Tamil, Telugu, Bengali, Gurmukhi, Urdu, and all other scripts — avoiding the garbled Indic font bugs common in JS PDF generators, even when triggered from Dark Mode.
- **Zero-Blocker UX for Distressed Citizens:** Sticky top **Back** navigation across desktop and mobile, max 2-round follow-ups with explicit **Skip**, `prefers-reduced-motion` compliance, and a reliable 1-click **PartyRock Launchpad** (cleanly handling `partyrock.aws` iframe security restrictions via auto-copy + `noopener,noreferrer` launch).
- **Resilient API Contract:** Every FastAPI call in `src/services/api.js` enforces a `5s` `AbortController` timeout and falls back silently to the local BNS engine so demos and citizen sessions never crash on network drops.

---

<a id="deep-dive"></a>
## 📂 Technical & Legal Reference (Expandable)

<details>
<summary><b>⚖️ BNS 2023 ↔ Erstwhile IPC Coverage Matrix (21 Offences)</b></summary>

<br />

Implemented in `src/data/bnsDatabase.js` for real-time keyword + category scoring:

| Domain | Offence | BNS, 2023 | Erstwhile IPC, 1860 |
| :--- | :--- | :---: | :---: |
| **Property & Economic** | Theft (Mobile / Vehicle / Property) | **Section 303(2)** | IPC 379 |
| **Property & Economic** | Snatching | **Section 304** | *New Provision* |
| **Property & Economic** | Extortion | **Section 308** | IPC 384 |
| **Property & Economic** | Robbery | **Section 309** | IPC 392 |
| **Property & Economic** | Criminal Breach of Trust | **Section 316** | IPC 406 |
| **Property & Economic** | Cheating & Online / UPI / Cyber Fraud | **Section 318(4)** | IPC 420 |
| **Property & Economic** | Forgery & Fake Documents | **Section 336** | IPC 465 |
| **Property & Economic** | Mischief & Property / Vehicle Damage | **Section 324** | IPC 427 |
| **Property & Economic** | House Trespass & Illegal Entry | **Section 329** | IPC 448 |
| **Body & Road Safety** | Voluntarily Causing Hurt / Assault | **Section 115** | IPC 323 |
| **Body & Road Safety** | Voluntarily Causing Grievous Hurt | **Section 117** | IPC 325 |
| **Body & Road Safety** | Wrongful Restraint | **Section 126** | IPC 341 |
| **Body & Road Safety** | Rash & Negligent Driving | **Section 281** | IPC 279 |
| **Body & Road Safety** | Endangering Life or Safety | **Section 125(a)** | IPC 337 |
| **Women's Safety** | Outraging Woman's Modesty | **Section 74** | IPC 354 |
| **Women's Safety** | Sexual Harassment | **Section 75** | IPC 354A |
| **Women's Safety** | Stalking | **Section 78** | IPC 354D |
| **Women's Safety** | Cruelty by Husband or Relatives | **Section 85** | IPC 498A |
| **Intimidation & Order** | Criminal Intimidation & Threats | **Section 351** | IPC 506 |
| **Intimidation & Order** | Defamation | **Section 356** | IPC 499 |
| **Intimidation & Order** | Public Nuisance | **Section 270** | IPC 268 |

</details>

<details>
<summary><b>🌐 Constitutional Language Support (22 Eighth-Schedule Languages + English)</b></summary>

<br />

English (`en`) ships natively for instant 0ms startup. All 22 official Indian languages use parallel chunk translation with `localStorage` caching and automatic `dir="rtl"` document layout switching:

| Language | Code | Layout | Language | Code | Layout |
| :--- | :---: | :---: | :--- | :---: | :---: |
| English (Default) | `en` | LTR | Manipuri (Meitei) | `mni-Mtei` | LTR |
| Assamese (অসমীয়া) | `as` | LTR | Marathi (मराठी) | `mr` | LTR |
| Bengali (বাংলা) | `bn` | LTR | Nepali (नेपाली) | `ne` | LTR |
| Bodo (बड़ो) | `brx` | LTR | Odia (ଓଡ଼ିଆ) | `or` | LTR |
| Dogri (डोगरी) | `doi` | LTR | Punjabi (ਪੰਜਾਬੀ) | `pa` | LTR |
| Gujarati (ગુજરાતી) | `gu` | LTR | Sanskrit (संस्कृतम्) | `sa` | LTR |
| Hindi (हिन्दी) | `hi` | LTR *(Prefetched)* | Santali (ᱥᱟᱱᱛᱟᱲᱤ) | `sat` | LTR |
| Kannada (ಕನ್ನಡ) | `kn` | LTR | Sindhi (سنڌي) | `sd` | **RTL** |
| Kashmiri (كٲشُر) | `ks` | **RTL** | Tamil (தமிழ்) | `ta` | LTR |
| Konkani (कोंकणी) | `gom` | LTR | Telugu (తెలుగు) | `te` | LTR |
| Maithili (मैथिली) | `mai` | LTR | Urdu (اردو) | `ur` | **RTL** |
| Malayalam (മലയാളം) | `ml` | LTR | | | |

</details>

<details>
<summary><b>🔌 FastAPI + AWS Backend Integration Contract</b></summary>

<br />

| Method & Endpoint | Responsibility | Response Contract |
| :--- | :--- | :--- |
| `POST /api/complaints/analyze` | Accepts intake data, audio blob & evidence; invokes S3, Transcribe, Textract & Bedrock | `{ sessionId, needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/followup` | Processes clarifying answers or skip signal (capped at 2 rounds) | `{ needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/finalize` | Persists confirmed FIR to DynamoDB, triggers SNS alert & synthesizes Polly audio | `{ trackingId, status, audioUrl, timestamp }` |
| `GET /api/complaints/track/:trackingId` | Retrieves live police station triage progress from DynamoDB | `{ found, trackingId, status, currentStageIndex, category, policeStation, updatedAt, latestNote }` |

</details>

<details>
<summary><b>🚀 Local Setup & Environment Variables</b></summary>

<br />

**Prerequisites:** Node.js v18+

```bash
git clone [https://github.com/priyanshu19032007/NyayaAssist.git](https://github.com/priyanshu19032007/NyayaAssist.git)
cd NyayaAssist
npm install
cp .env.example .env
```

Configure `.env`:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_PARTYROCK_URL=[https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier)
```

Run locally or preview the production build:
```bash
npm run dev
npm run build && npm run preview
```

</details>

<details>
<summary><b>📁 Codebase Structure</b></summary>

<br />

```text
NyayaAssist/
├── index.html
├── .env.example
├── src/
│   ├── App.jsx                      # Multi-step state orchestration, routing & toast provider
│   ├── index.css                    # Tailwind setup, GPU transitions & A4 @media print rules
│   ├── components/
│   │   ├── Navbar.jsx               # Navigation, 22+1 language selector, theme toggle & tour
│   │   ├── StepProgress.jsx         # Interactive 4-step workflow indicator
│   │   ├── TutorialTour.jsx         # First-visit 4-step citizen walkthrough
│   │   └── Toast.jsx                # Non-blocking action feedback
│   ├── context/
│   │   └── ThemeContext.jsx         # Persisted Light/Dark accessibility state
│   ├── data/
│   │   └── bnsDatabase.js           # 21 BNS 2023 provisions + keyword/category scoring engine
│   ├── hooks/
│   │   └── useScrollReveal.js       # IntersectionObserver smooth reveal utility
│   ├── i18n/
│   │   ├── languages.js             # 22 Eighth-Schedule languages + English + RTL metadata
│   │   ├── en.js                    # Master English legal & UI dictionary
│   │   └── LanguageContext.jsx      # Parallel batch translation + localStorage cache
│   ├── pages/
│   │   ├── HomePage.jsx             # Step 1: Incident category selection & citizen onboarding
│   │   ├── DetailsPage.jsx          # Step 2: Voice/text intake, evidence, live BNS & Q&A
│   │   ├── DraftPage.jsx            # Step 3: Editable Sec 173 BNSS A4 FIR, audio & PDF
│   │   ├── AwsAnalyzerPage.jsx      # Step 4: PartyRock launchpad, BNSS rights & helplines
│   │   └── TrackPage.jsx            # Live 3-stage complaint status tracker
│   └── services/
│       └── api.js                   # FastAPI client with 5s timeout & offline legal fallback
└── package.json
```

</details>

---

## 🔗 Submission Links

| Resource | Link |
| :--- | :--- |
| **Live Citizen Web App** | [https://nyaya-assist-one.vercel.app/](https://nyaya-assist-one.vercel.app/) |
| **AWS PartyRock Verifier** | [NyayaAssist: BNS Legal Section Verifier](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier) |
| **Demo Video (< 3 mins)** | `[Add YouTube / Loom Demo URL]` |
| **GitHub Repository** | [github.com/priyanshu19032007/NyayaAssist](https://github.com/priyanshu19032007/NyayaAssist) |

---

## ⚠️ Statutory Disclaimer

> [!IMPORTANT]
> **NyayaAssist** is a citizen legal-awareness and FIR drafting assistant built for the **WeMakeDevs AWS Winter Hackathon**. Generated BNS 2023 section mappings and draft applications are informational aids and do **not** constitute formal legal advice or an officially registered FIR until accepted by the competent police authority. Under **Section 173 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023**, citizens have the statutory right to lodge a **Zero-FIR** for a cognizable offence at any police station and receive a free copy immediately.

---

<a id="team"></a>
## 👥 Team NyayaAssist

| Member | Ownership |
| :--- | :--- |
| **[Priyanshu](https://github.com/priyanshu19032007)** | Citizen Frontend, 22-Language i18n, A4 Print Engine & PartyRock Integration |
| **Bhagyashree** | Backend Architecture & FastAPI/AWS Integration |
| **Khushi** | Police Station Triage Dashboard & Alert Workflows |
| **Shreyal** | BNS 2023 Legal Data & Test Scenarios |

---

<div align="center">

Built with legal empathy & lean engineering for the **WeMakeDevs AWS Winter Hackathon**  
**[Launch Live App ↗](https://nyaya-assist-one.vercel.app/)** &nbsp;|&nbsp; **[Open PartyRock Verifier ↗](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier)**

</div>
