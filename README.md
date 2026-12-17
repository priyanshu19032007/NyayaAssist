<div align="center">

# ⚖️ NyayaAssist
### Smart FIR Drafting & Legal Guidance for Indian Citizens

*Draft police-ready FIR applications under **BNS & BNSS 2023** in under 2 minutes — in **22 official Indian languages and English**.*

<p>
  <a href="https://nyaya-assist-one.vercel.app/">
    <img src="https://img.shields.io/badge/Live_Web_App-nyaya--assist--one.vercel.app-059669?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Web App" />
  </a>
  &nbsp;
  <a href="https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier">
    <img src="https://img.shields.io/badge/AWS_PartyRock-BNS_Legal_Verifier-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" alt="AWS PartyRock Verifier" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Law-BNS_%26_BNSS_2023-1D4ED8?style=flat-square" alt="BNS and BNSS 2023" />
  <img src="https://img.shields.io/badge/Languages-22_Indian_%2B_English-0F766E?style=flat-square" alt="22 Indian Languages and English" />
  <img src="https://img.shields.io/badge/Stack-React_%2B_Vite_%2B_Tailwind-38BDF8?style=flat-square&logo=react&logoColor=white" alt="React Vite Tailwind" />
  <img src="https://img.shields.io/badge/Hackathon-WeMakeDevs_AWS_Winter-232F3E?style=flat-square&logo=amazonaws&logoColor=FF9900" alt="WeMakeDevs AWS Winter Hackathon" />
</p>

<p>
  <a href="#live-links">Links</a> •
  <a href="#key-features">Features</a> •
  <a href="#system-architecture">Architecture</a> •
  <a href="#citizen-workflow">Workflow</a> •
  <a href="#feasibility-viability--scalability">Feasibility & Scalability</a> •
  <a href="#social-impact">Social Impact</a> •
  <a href="#technical-reference">Technical Docs</a> •
  <a href="#team">Team</a>
</p>

</div>

---

<a id="live-links"></a>
## 1. Live Links

| Resource | Link |
| :--- | :--- |
| **Live Citizen Web App** | [https://nyaya-assist-one.vercel.app/](https://nyaya-assist-one.vercel.app/) |
| **AWS PartyRock BNS Verifier** | [NyayaAssist: BNS Legal Section Verifier](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier) |
| **Demo Video (< 3 mins)** | `[Add YouTube / Loom Demo URL]` |
| **GitHub Repository** | [github.com/priyanshu19032007/NyayaAssist](https://github.com/priyanshu19032007/NyayaAssist) |

---

<a id="key-features"></a>
## 2. Key Features

| Feature | Description |
| :--- | :--- |
| **22 Official Indian Languages + English** | Full UI and legal draft translation with `localStorage` caching and automatic **RTL layout** for Urdu, Kashmiri, and Sindhi. |
| **Live BNS 2023 Legal Mapping** | Matches spoken or written complaints against 21 major **BNS 2023** offences, showing old IPC equivalents and **Direct FIR (Cognizable)** status. |
| **Voice Input & Evidence Upload** | Browser-based voice capture with speech-to-text, plus photo, bill, and PDF attachments for AWS S3 and Textract extraction. |
| **Bounded 2-Round AI Follow-Ups** | Asks at most 2 short clarifying rounds when key facts are missing, with an always-available **Skip / Info Not Available** option. |
| **Official A4 FIR Draft, Audio & PDF** | Editable SHO application citing **Section 173 BNSS, 2023**, with **Listen Aloud** audio playback, WhatsApp share, and clean white-paper A4 print CSS even in Dark Mode. |
| **AWS PartyRock Verifier & BNSS Rights** | One-click summary copy and launchpad into AWS PartyRock, paired with BNSS 2023 citizen rights (Zero-FIR, e-FIR, Free Copy) and direct emergency helplines (`112`, `1930`, `1091`). |
| **Complaint Status Tracking** | Unique Tracking ID (e.g., `CMP-2026-00123`) linked to a 3-stage progress view: `Submitted` -> `Verified by Thana` -> `Under Investigation`. |
| **Offline-Safe Fallback** | Includes a local BNS engine so the full citizen workflow continues to work smoothly even when the backend server is unreachable. |

---

<a id="system-architecture"></a>
## 3. System Architecture

```mermaid
flowchart TD
    A["Citizen Frontend<br/>React + Vite + 22 Indian Languages"] --> B["FastAPI Backend<br/>/analyze • /followup • /finalize • /track"]
    A -.->|Offline Fallback| C["Local BNS 2023 Engine<br/>A4 PDF + Audio + Mock Tracker"]
    B --> D["Amazon S3<br/>Audio & Evidence Storage"]
    D --> E["Amazon Transcribe & Textract<br/>Voice-to-Text + Bill OCR"]
    E --> F["Amazon Bedrock<br/>2-Round Q&A + BNS Mapping + FIR Draft"]
    F --> G["Amazon Polly<br/>Audio FIR Playback"]
    F --> H["Amazon DynamoDB & SNS<br/>Tracking ID + SMS/Email Alerts"]
    H --> I["Police Triage Dashboard<br/>Verify & Investigate"]
    A --> J["AWS PartyRock<br/>Public Deep BNS Verifier"]
```

<a id="citizen-workflow"></a>
## 4. Citizen Workflow

```mermaid
flowchart TD
    S1["1. Select Incident Category"] --> S2["2. Describe via Voice / Text + Upload Evidence"]
    S2 --> S3["3. Live BNS 2023 Mapping & Max 2-Round AI Q&A"]
    S3 --> S4["4. Official A4 FIR Draft, Audio & PDF Export"]
    S4 --> S5["5. Confirm & Get Tracking ID + WhatsApp Share"]
    S5 --> S6["6. AWS PartyRock Deep Verify & Live Status Tracker"]
```

---

<a id="feasibility-viability--scalability"></a>
## 5. Feasibility, Viability & Scalability

<details open>
<summary><b>A. Feasibility — Practical to Build & Deploy Today</b></summary>

<br />

- **Ultra-Light Frontend Stack:** Built with only <u><b>3 runtime dependencies</b></u> (`react`, `react-dom`, `lucide-react`) and a lean <u><b>~348 kB JS bundle</b></u>, ensuring fast load times on budget smartphones and low-bandwidth networks.
- **Zero App Installation:** Runs directly inside any mobile or desktop browser using standard Web APIs (`MediaRecorder`, `SpeechSynthesis`, `@media print`), removing <u><b>download friction</b></u> for everyday citizens.
- **Resilient Offline Architecture:** Enforces a strict <u><b>5-second timeout fallback</b></u> (`AbortController`) to a local BNS engine so citizens can still draft and print valid applications during network drops or server downtime.
- **Indic-Safe Document Export:** Uses a <u><b>native A4 print engine</b></u> (`@media print`) instead of heavy JS PDF generators, preventing broken fonts across Devanagari, Tamil, Telugu, Bengali, Urdu, and other Indian scripts.

</details>

<details open>
<summary><b>B. Viability — Sustainable Civic Utility</b></summary>

<br />

- **Direct Legal Relevance:** Solves a live nationwide need created by India's shift from IPC/CrPC to <u><b>BNS & BNSS 2023</b></u>, directly supporting digital complaints under <u><b>Section 173 BNSS</b></u>.
- **Low Operating Cost:** Relies on <u><b>pay-as-you-go serverless AWS services</b></u> (S3, DynamoDB, Bedrock, Polly, SNS) combined with `localStorage` translation caching to keep per-case cost minimal.
- **Clear Adoption Channels:** Ready to operate as a public citizen portal, plug into state police <u><b>CCTNS / e-FIR portals</b></u>, or be deployed at <u><b>Common Service Centres (CSCs)</b></u>, NGOs, and district legal aid desks.
- **Zero-Intermediary Access:** Plain language prompts and voice input let citizens prepare structured police applications on their own, removing dependence on <u><b>paid middlemen</b></u>.

</details>

<details open>
<summary><b>C. Scalability — Built for National Reach</b></summary>

<br />

- **Global Edge Delivery:** Stateless Vite frontend hosted on <u><b>CDN edge networks</b></u> (Vercel / Cloudflare Pages) handles sudden traffic spikes with near-zero latency.
- **Auto-Scaling Cloud Pipeline:** Managed AWS services (S3, DynamoDB, Bedrock, SNS) deliver <u><b>horizontal serverless scaling</b></u> without manual server provisioning or infrastructure overhead.
- **Modular Legal Knowledge Base:** Decoupled `bnsDatabase.js` and prompt templates enable <u><b>rapid statutory expansion</b></u> to cover special laws (IT Act, POCSO, Motor Vehicles Act, Domestic Violence Act) and state-specific SHO formats.
- **Multi-Station Triage Ready:** Unique tracking IDs and structured JSON contracts support <u><b>multi-station triage routing</b></u> across local police stations, cyber cells, and district-level dashboards.

</details>

---

<a id="social-impact"></a>
## 6. Social Impact

| Impact Area | Outcome for Citizens & Police |
| :--- | :--- |
| **Language & Literacy Inclusion** | Supports all **22 Eighth-Schedule Indian languages** with voice input and **Listen Aloud** playback so citizens with limited literacy can verify every line before submitting. |
| **Procedural Rights Awareness** | Educates citizens on **Zero-FIR (`Sec 173(1)`)**, **e-FIR**, **Free FIR Copy (`Sec 173(2)`)**, and **SP Escalation (`Sec 173(4)`)** under BNSS 2023, curbing unlawful refusal at stations. |
| **Faster Emergency Response** | Structured incident summaries paired with 1-tap helplines (`1930` cyber fraud, `112` emergency, `1091` women's safety) help citizens act quickly during critical first hours. |
| **Reduced Police Intake Load** | Pre-organized applications with clear timelines, evidence checklists, and mapped BNS sections cut manual desk effort at the *Thana* and improve triage accuracy. |

---

<a id="technical-reference"></a>
## 7. Technical Reference

<details>
<summary><b>BNS 2023 to Old IPC Legal Coverage (21 Offences)</b></summary>

<br />

| Offence | BNS 2023 Section | Old IPC |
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
<summary><b>Supported Languages (22 Eighth-Schedule Languages + English)</b></summary>

<br />

| Language | Code | Layout | Language | Code | Layout |
| :--- | :---: | :--- | :--- | :---: | :--- |
| English (Default) | `en` | LTR | Manipuri (Meitei) | `mni-Mtei` | LTR |
| Assamese (অসমীয়া) | `as` | LTR | Marathi (मराठी) | `mr` | LTR |
| Bengali (বাংলা) | `bn` | LTR | Nepali (नेपाली) | `ne` | LTR |
| Bodo (बड़ो) | `brx` | LTR | Odia (ଓଡ଼ିଆ) | `or` | LTR |
| Dogri (डोगरी) | `doi` | LTR | Punjabi (ਪੰਜਾਬੀ) | `pa` | LTR |
| Gujarati (ગુજરાતી) | `gu` | LTR | Sanskrit (संस्कृतम्) | `sa` | LTR |
| Hindi (हिन्दी) | `hi` | LTR | Santali (ᱥᱟᱱᱛᱟᱲᱤ) | `sat` | LTR |
| Kannada (ಕನ್ನಡ) | `kn` | LTR | Sindhi (سنڌي) | `sd` | **RTL** |
| Kashmiri (كٲشُر) | `ks` | **RTL** | Tamil (தமிழ்) | `ta` | LTR |
| Konkani (कोंकणी) | `gom` | LTR | Telugu (తెలుగు) | `te` | LTR |
| Maithili (मैथिली) | `mai` | LTR | Urdu (اردو) | `ur` | **RTL** |
| Malayalam (മലയാളം) | `ml` | LTR | | | |

</details>

<details>
<summary><b>API Contract (FastAPI + AWS Backend)</b></summary>

<br />

| Method & Endpoint | Purpose | Expected Response Shape |
| :--- | :--- | :--- |
| `POST /api/complaints/analyze` | Receives form data, audio blob & evidence; invokes S3, Transcribe, Textract & Bedrock | `{ sessionId, needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/followup` | Submits clarifying answers or skip signal (max 2 rounds) | `{ needsFollowUp, questions[], refinedNarrative, detectedSections[] }` |
| `POST /api/complaints/finalize` | Saves verified FIR to DynamoDB, triggers SNS alert & generates Polly audio | `{ trackingId, status, audioUrl, timestamp }` |
| `GET /api/complaints/track/:trackingId` | Fetches live police station triage status from DynamoDB | `{ found, trackingId, status, currentStageIndex, category, policeStation, updatedAt, latestNote }` |

</details>

<details>
<summary><b>Local Setup & Project Structure</b></summary>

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

```text
NyayaAssist/
├── index.html
├── .env.example
├── src/
│   ├── App.jsx
│   ├── index.css
│   ├── components/    # Navbar, StepProgress, TutorialTour, Toast
│   ├── context/       # ThemeContext
│   ├── data/          # bnsDatabase.js (21 BNS 2023 provisions)
│   ├── hooks/         # useScrollReveal.js
│   ├── i18n/          # languages.js, en.js, LanguageContext.jsx
│   ├── pages/         # HomePage, DetailsPage, DraftPage, AwsAnalyzerPage, TrackPage
│   └── services/      # api.js (FastAPI client + 5s timeout fallback)
└── package.json
```

</details>

---

## Legal Disclaimer

> [!NOTE]
> NyayaAssist is a citizen legal awareness and FIR drafting assistant built for the **WeMakeDevs AWS Winter Hackathon**. Generated drafts and BNS 2023 section suggestions are for informational support and do not constitute formal legal advice. Under **Section 173 of BNSS, 2023**, citizens have the right to register a Zero-FIR for cognizable offences at any police station and receive a free copy immediately.

---

<a id="team"></a>
## Team

| Member | Responsibility |
| :--- | :--- |
| **[Priyanshu](https://github.com/priyanshu19032007)** | Frontend |
| **Bhagyashree** | Backend |
| **Khushi** | Police Station Triage Dashboard & Alerts |
| **Shreyal** | BNS Legal Data for Testing |

---

<div align="center">

Built by **Team Nexora** for the **WeMakeDevs AWS Winter Hackathon**

</div>
