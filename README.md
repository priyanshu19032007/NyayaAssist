<div align="center">

# ⚖️ NyayaAssist
### Smart FIR & Legal Helper for Indian Citizens

*Draft police-ready FIR applications under BNS & BNSS 2023 in 2 minutes — in 22 official Indian languages and English, powered by AWS.*

<p>
  <img src="https://img.shields.io/badge/Hackathon-WeMakeDevs_AWS_Winter-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" alt="WeMakeDevs AWS Winter Hackathon" />
  <img src="https://img.shields.io/badge/React-Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React + Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-Light_%26_Dark-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Languages-22_Indic_%2B_EN-10B981?style=for-the-badge" alt="22 Official Indian Languages" />
  <img src="https://img.shields.io/badge/Law-BNS_%26_BNSS_2023-1D4ED8?style=for-the-badge" alt="BNS 2023" />
</p>

<p>
  <a href="#-live-links">Live Demo</a> •
  <a href="#-key-features">Features</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-citizen-workflow">User Flow</a> •
  <a href="#-interactive-technical-details">API & Docs</a> •
  <a href="#-team">Team</a>
</p>

</div>

---

## 🔗 Live Links

| Resource | Link |
| :--- | :--- |
| **Live Citizen Web App** | `[Add Cloudflare Pages / Vercel URL]` |
| **AWS PartyRock BNS Verifier** | `[Add Public PartyRock App URL]` |
| **Demo Video (< 3 mins)** | `[Add YouTube / Loom Demo URL]` |
| **Repository** | [github.com/priyanshu19032007/NyayaAssist](https://github.com/priyanshu19032007/NyayaAssist) |

> [!TIP]
> **Instant Judge Test Drive (Zero Setup Needed):**
> 1. Click any incident category on **Step 1** and tap a 1-click **Demo Sample** (`UPI Fraud`, `Bike Theft`, or `Threat`) on **Step 2** to test live BNS 2023 mapping and AI follow-up cards.
> 2. Open **Track Status** in the navbar and enter Demo ID **`CMP-2026-00123`** to preview the live 3-stage complaint progress stepper.
> 3. Built with a **Zero-Failure Offline Fallback** — even if the local FastAPI server is offline, the entire citizen flow runs smoothly end-to-end.

---

## 🎯 Why NyayaAssist?

Filing a First Information Report (FIR) in India is intimidating for everyday citizens due to legal jargon, language barriers, and the transition from the Indian Penal Code (IPC) to the **Bharatiya Nyaya Sanhita (BNS), 2023** and **Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023**.

**NyayaAssist** removes that friction with an ultra-simple, mobile-first citizen portal that converts plain speech, text, or uploaded bills/evidence into a legally structured SHO application complete with exact BNS sections, erstwhile IPC references, audio narration, A4 PDF print output, WhatsApp tracking shares, and **AWS PartyRock** cross-verification.

---

## ✨ Key Features

| Capability | What It Does for Citizens |
| :--- | :--- |
| **22 Official Indian Languages + English** | Full-app translation (static UI + dynamic BNS laws, AI questions & FIR content) with smooth fade transitions, `localStorage` caching, and automatic **RTL layout** for Urdu, Kashmiri & Sindhi. |
| **Real-Time BNS 2023 Legal Mapping** | Scans incident text/speech live against 20+ major BNS 2023 offences, showing erstwhile IPC equivalents and plain-language **Direct FIR (Cognizable)** status. |
| **Voice Input & Evidence Upload** | Record spoken complaints via browser `MediaRecorder` + live multilingual speech-to-text, and attach bills/photos/PDFs for AWS S3 & Textract extraction. |
| **Smart 2-Round AI Follow-Ups** | Asks up to 2 concise clarifying rounds when critical details are missing — with an always-available **Skip / Info Not Available** action so citizens are never blocked. |
| **Official A4 FIR Draft, Audio & PDF** | Generates a police-ready SHO application citing **Section 173 BNSS, 2023**, with inline editing, **Listen Aloud** playback (Amazon Polly / SpeechSynthesis), WhatsApp share (`wa.me`), and crisp white-paper A4 print CSS even in Dark Mode. |
| **AWS PartyRock Deep Verifier & Rights** | One-click summary copy + launchpad into the live AWS PartyRock verifier, paired with BNSS 2023 Citizen Rights (Zero-FIR, Free Copy, Electronic FIR) and clickable emergency helplines (`112`, `1930`, `1091`). |
| **Live Complaint Tracking** | Unique Tracking IDs (e.g., `CMP-2026-00123`) linked to a clean 3-stage stepper: `Submitted` → `Verified by Thane` → `Under Investigation`. |
| **Lean, Zero-Bloat Frontend** | Built with only **3 runtime dependencies** (`react`, `react-dom`, `lucide-react`), pure CSS GPU scroll-reveal animations, and full Light/Dark theme support. |

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Citizen["Citizen Frontend (React + Vite + Tailwind)"]
        UI["4-Step Citizen UI + 22 Indian Languages"]
        Voice["Voice Recorder & Evidence Upload"]
        LocalBNS["Local BNS 2023 Engine & Offline Fallback"]
        Print["A4 Print/PDF + Audio Playback + WhatsApp Share"]
        TrackUI["Live Status Tracker Stepper"]
    end

    subgraph Backend["Backend API Layer (FastAPI)"]
        API["FastAPI Orchestrator\n/analyze • /followup • /finalize • /track"]
    end

    subgraph AWS["AWS Cloud & AI Pipeline"]
        S3["Amazon S3\nAudio & Evidence Storage"]
        Transcribe["Amazon Transcribe\nMultilingual Speech-to-Text"]
        Textract["Amazon Textract\nBill / IMEI / Serial OCR"]
        Bedrock["Amazon Bedrock\nCompleteness Check, BNS Mapping & FIR Drafting"]
        Polly["Amazon Polly\nAudio FIR Readout"]
        DDB["Amazon DynamoDB\nComplaint Records & Tracking ID"]
        SNS["Amazon SNS\nSMS / Email Status Alerts"]
        PartyRock["AWS PartyRock\nPublic Deep BNS Verifier"]
    end

    subgraph Police["Police Station Triage"]
        Dash["Station Triage Dashboard\nUrgency Sorting & Status Updates"]
    end

    UI --> Voice --> API
    UI -.->|Backend Offline Fallback| LocalBNS
    API --> S3
    S3 --> Transcribe & Textract
    Transcribe & Textract --> Bedrock
    Bedrock -->|Max 2 Follow-Up Rounds / Draft| Print
    Print -->|Confirm & Finalize| API
    API --> Polly --> Print
    API --> DDB --> SNS
    DDB --> Dash --> DDB
    DDB --> TrackUI
    UI -->|Step 4 Cross-Verification| PartyRock
```

---

## 🧭 Citizen Workflow

```mermaid
graph LR
    S1["1. Select Incident\n6 Visual Categories"] --> S2["2. Describe & Attach\nVoice, Photo, Live BNS\n& Max 2-Round Q&A"]
    S2 --> S3["3. Official A4 FIR\nEdit, Listen, Save PDF,\nFinalize & Get ID"]
    S3 --> S4["4. AWS PartyRock\nDeep BNS Verify &\nBNSS 2023 Rights"]
    S3 --> TR["Track Status\nLive 3-Stage Stepper\n+ WhatsApp Share"]
```

---

## 📂 Interactive Technical Details

<details>
<summary><b>🌐 Supported Languages (22 8th-Schedule Indian Languages + English)</b></summary>

<br />

English (`en`) is bundled natively for instant 0ms loading. All 22 official Indian languages use parallelized chunk translation with `localStorage` caching and automatic document direction switching (`dir="rtl"` for Kashmiri, Sindhi, and Urdu):

| Language | Code | Script / Layout | Language | Code | Script / Layout |
| :--- | :---: | :--- | :--- | :---: | :--- |
| English (Default) | `en` | LTR | Manipuri (Meitei) | `mni-Mtei` | LTR |
| Assamese (অসমীয়া) | `as` | LTR | Marathi (मराठी) | `mr` | LTR |
| Bengali (বাংলা) | `bn` | LTR | Nepali (नेपाली) | `ne` | LTR |
| Bodo (बड़ो) | `brx` | LTR | Odia (ଓଡ଼ିଆ) | `or` | LTR |
| Dogri (डोगरी) | `doi` | LTR | Punjabi (ਪੰਜਾਬੀ) | `pa` | LTR |
| Gujarati (ગુજરાતી) | `gu` | LTR | Sanskrit (संस्कृतम्) | `sa` | LTR |
| Hindi (हिन्दी) | `hi` | LTR (Prefetched) | Santali (ᱥᱟᱱᱛᱟᱲᱤ) | `sat` | LTR |
| Kannada (ಕನ್ನಡ) | `kn` | LTR | Sindhi (سنڌي) | `sd` | **RTL** |
| Kashmiri (كٲشُر) | `ks` | **RTL** | Tamil (தமிழ்) | `ta` | LTR |
| Konkani (कोंकणी) | `gom` | LTR | Telugu (తెలుగు) | `te` | LTR |
| Maithili (मैथिली) | `mai` | LTR | Urdu (اردو) | `ur` | **RTL** |
| Malayalam (മലയാളം) | `ml` | LTR | | | |

</details>

<details>
<summary><b>⚖️ BNS 2023 → Erstwhile IPC Legal Coverage (20+ Major Offences)</b></summary>

<br />

Built into `src/data/bnsDatabase.js` for real-time keyword + category scoring:

| Offence | BNS 2023 Section | Erstwhile IPC |
| :--- | :--- | :--- |
| Theft (Mobile / Vehicle / Property) | Section 303(2) | IPC 379 |
| Snatching | Section 304 | New Provision |
| Extortion | Section 308 | IPC 384 |
| Robbery | Section 309 | IPC 392 |
| Criminal Breach of Trust | Section 316 | IPC 406 |
| Cheating & Online / UPI / Cyber Fraud | Section 318(4) | IPC 420 |
| Forgery & Fake Documents | Section 336 | IPC 465 |
| Defamation | Section 356 | IPC 499 |
| Criminal Intimidation & Threats | Section 351 | IPC 506 |
| Voluntarily Causing Hurt / Assault | Section 115 | IPC 323 |
| Voluntarily Causing Grievous Hurt | Section 117 | IPC 325 |
| Wrongful Restraint | Section 126 | IPC 341 |
| Rash & Negligent Driving | Section 281 | IPC 279 |
| Endangering Life or Safety | Section 125(a) | IPC 337 |
| Cruelty by Husband or Relatives | Section 85 | IPC 498A |
| Outraging Woman's Modesty | Section 74 | IPC 354 |
| Sexual Harassment | Section 75 | IPC 354A |
| Stalking | Section 78 | IPC 354D |
| House Trespass & Illegal Entry | Section 329 | IPC 448 |
| Mischief & Property / Vehicle Damage | Section 324 | IPC 427 |
| Public Nuisance | Section 270 | IPC 268 |

</details>

<details>
<summary><b>🔌 API Integration Contract (FastAPI + AWS Backend)</b></summary>

<br />

All backend calls live cleanly inside `src/services/api.js` with a strict `5s` `AbortController` timeout and silent offline fallback:

| Method & Endpoint | Purpose | Expected Response Shape |
| :--- | :--- | :--- |
| `POST /api/complaints/analyze` | Receives form data, audio blob & evidence photos; invokes S3, Transcribe, Textract & Bedrock | `{ sessionId, needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/followup` | Submits clarifying answers or skip signal (max 2 rounds) | `{ needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/finalize` | Saves verified FIR to DynamoDB, triggers SNS alert & generates Polly audio | `{ trackingId, status, audioUrl, timestamp }` |
| `GET /api/complaints/track/:trackingId` | Fetches live police station triage status from DynamoDB | `{ found, trackingId, status, currentStageIndex, category, policeStation, updatedAt, latestNote }` |

</details>

<details>
<summary><b>🚀 Quick Start & Environment Variables</b></summary>

<br />

**Prerequisites:** Node.js v18+

```bash
# 1. Clone the repository
git clone [https://github.com/priyanshu19032007/NyayaAssist.git](https://github.com/priyanshu19032007/NyayaAssist.git)
cd NyayaAssist

# 2. Install dependencies (only 3 runtime packages)
npm install

# 3. Configure environment variables
cp .env.example .env
```

Update `.env` with your endpoints:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_PARTYROCK_URL=[https://partyrock.aws/u/YOUR_PUBLIC_PARTYROCK_APP](https://partyrock.aws/u/YOUR_PUBLIC_PARTYROCK_APP)
```

```bash
# 4. Run locally
npm run dev

# 5. Production build
npm run build
```

</details>

<details>
<summary><b>📁 Project Structure</b></summary>

<br />

```text
NyayaAssist/
├── index.html
├── .env.example
├── src/
│   ├── App.jsx                      # Central multi-step state, routing & toast provider
│   ├── index.css                    # Tailwind setup, GPU animations & A4 @media print rules
│   ├── components/
│   │   ├── Navbar.jsx               # View switcher, 22+1 language picker, theme toggle & guide
│   │   ├── StepProgress.jsx         # Clickable 4-step progress indicator
│   │   ├── TutorialTour.jsx         # First-visit 4-step spotlight walkthrough
│   │   └── Toast.jsx                # Lightweight non-blocking notifications
│   ├── context/
│   │   └── ThemeContext.jsx         # Persisted Light/Dark theme state
│   ├── data/
│   │   └── bnsDatabase.js           # 20+ BNS 2023 sections + keyword scoring engine
│   ├── hooks/
│   │   └── useScrollReveal.js       # IntersectionObserver smooth reveal hook
│   ├── i18n/
│   │   ├── languages.js             # 22 8th-Schedule languages + English + RTL metadata
│   │   ├── en.js                    # Master English UI dictionary
│   │   └── LanguageContext.jsx      # Parallel batch translator + localStorage cache
│   ├── pages/
│   │   ├── HomePage.jsx             # Step 1: Citizen onboarding & 6-card incident grid
│   │   ├── DetailsPage.jsx          # Step 2: Form, voice, evidence, live BNS & 2-round Q&A
│   │   ├── DraftPage.jsx            # Step 3: Editable A4 FIR, audio player, PDF & finalize
│   │   ├── AwsAnalyzerPage.jsx      # Step 4: AWS PartyRock verifier, BNSS rights & helplines
│   │   └── TrackPage.jsx            # Live 3-stage complaint status tracker
│   └── services/
│       └── api.js                   # FastAPI connector with 5s timeout & offline mock engine
└── package.json
```

</details>

---

## 📊 Performance & Engineering Highlights

- **Ultra-Lean Bundle:** Only 3 runtime dependencies (`react`, `react-dom`, `lucide-react`) — production JS bundle stays under **310 kB** with zero animation or i18n library bloat.
- **Universal Script PDF Export:** Native `@media print` A4 stylesheet renders crisp black-on-white police applications across Devanagari, Tamil, Telugu, Bengali, Gurmukhi, Urdu, and all other Indic scripts without font corruption.
- **Accessible by Design:** Respects `prefers-reduced-motion`, full Light/Dark contrast compliance, voice input for low-literacy accessibility, and one-tap emergency helpline links (`112`, `1930`, `1091`).

---

## ⚠️ Legal Disclaimer

> [!NOTE]
> NyayaAssist is a citizen legal awareness and FIR drafting assistant built for the **WeMakeDevs AWS Winter Hackathon**. Generated drafts and BNS 2023 section suggestions are for informational assistance and do not constitute formal legal advice. Under **Section 173 of BNSS, 2023**, citizens have the right to register a Zero-FIR for cognizable offences at any police station and receive a free copy immediately.

---

## 👥 Team

| Member | Responsibility |
| :--- | :--- |
| **Shreyal** | BNS Legal Data for Testing |
| **Khushi** | Police Station Triage Dashboard & Alerts |
| **Bhagyashree** | Backend |
| **[Priyanshu](https://github.com/priyanshu19032007)** | Frontend |

---

<div align="center">

Built by **Team NyayaAssist** for the **WeMakeDevs AWS Winter Hackathon**

</div>
