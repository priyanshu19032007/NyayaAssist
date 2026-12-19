<div align="center">

# ${\color{#2F81F7}\textbf{Nyaya⚖️Assist}}$

### ${\color{#0D9488}\textbf{Smart FIR Drafting and Legal Guidance for Indian Citizens}}$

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
## ${\color{#2F81F7}\textbf{1. Live Links}}$

| Resource | Link |
| :--- | :--- |
| Live Citizen Web App | [https://nyaya-assist-one.vercel.app/](https://nyaya-assist-one.vercel.app/) |
| AWS PartyRock BNS Verifier | [NyayaAssist: BNS Legal Section Verifier](https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier) |
| Demo Video (< 3 mins) | [Watch Demo on YouTube](https://www.youtube.com/watch?v=sluEdDYh5lQ) |
| GitHub Repository | [github.com/priyanshu19032007/NyayaAssist](https://github.com/priyanshu19032007/NyayaAssist) |

---

<a id="key-features"></a>
## ${\color{#2F81F7}\textbf{2. Key Features}}$

| Feature | Description |
| :--- | :--- |
| Multilingual Access | Full UI and legal draft translation across ${\color{#16A34A}\textbf{22 Official Indian Languages + English}}$ with `localStorage` caching and automatic ${\color{#8B5CF6}\textbf{RTL layout}}$ for Urdu, Kashmiri, and Sindhi. |
| Live Legal Mapping | Matches spoken or written complaints against ${\color{#E11D48}\textbf{21 major BNS 2023 offences}}$, showing old IPC equivalents and ${\color{#EA580C}\textbf{Direct FIR (Cognizable)}}$ status. |
| Voice & Evidence Intake | Browser-based ${\color{#8B5CF6}\textbf{voice capture + speech-to-text}}$ alongside photo, bill, and PDF attachments for AWS S3 and Textract extraction. |
| Smart Clarifying Q&A | Asks ${\color{#EA580C}\textbf{max 2 short follow-up rounds}}$ only when key facts are missing, with an always-available ${\color{#16A34A}\textbf{Skip / Info Not Available}}$ option. |
| A4 FIR Draft & Audio | Editable SHO application citing ${\color{#E11D48}\textbf{Section 173 BNSS, 2023}}$, with ${\color{#8B5CF6}\textbf{Listen Aloud}}$ playback, WhatsApp share, and clean white-paper A4 print CSS even in Dark Mode. |
| Verifier & Citizen Rights | One-click summary copy and launchpad into ${\color{#EA580C}\textbf{AWS PartyRock}}$, paired with BNSS rights (Zero-FIR, e-FIR, Free Copy) and direct emergency helplines (`112`, `1930`, `1091`). |
| Live Status Tracking | Generates a unique Tracking ID (`CMP-2026-00123`) linked to a ${\color{#16A34A}\textbf{3-stage progress tracker}}$: `Submitted` -> `Verified by Thana` -> `Under Investigation`. |
| Offline-Safe Fallback | Includes a ${\color{#8B5CF6}\textbf{local BNS fallback engine}}$ so the full citizen workflow continues smoothly even if the backend server is unreachable. |

---

<a id="system-architecture"></a>
## ${\color{#2F81F7}\textbf{3. System Architecture}}$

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
---

<a id="feasibility-viability--scalability"></a>
## ${\color{#2F81F7}\textbf{4. Feasibility, Viability, and Scalability}}$

### ${\color{#0D9488}\textbf{A. Feasibility - Practical to Build and Deploy Today}}$

<details open>
<summary>Toggle Feasibility Details</summary>

<br />

- Built with only ${\color{#16A34A}\underline{\textbf{3 runtime dependencies}}}$ (`react`, `react-dom`, `lucide-react`) and a lean ${\color{#EA580C}\underline{\textbf{348 kB JS bundle}}}$, ensuring fast load times on budget smartphones and low-bandwidth networks.
- Runs directly inside any mobile or desktop browser using standard Web APIs (`MediaRecorder`, `SpeechSynthesis`, `@media print`), delivering ${\color{#8B5CF6}\underline{\textbf{zero download friction}}}$ for everyday citizens.
- Enforces a strict ${\color{#E11D48}\underline{\textbf{5-second timeout fallback}}}$ (`AbortController`) to a local BNS engine so citizens can still draft and print valid applications during network drops or server downtime.
- Uses a ${\color{#16A34A}\underline{\textbf{native A4 print engine}}}$ (`@media print`) instead of heavy JS PDF libraries, preventing broken fonts across Devanagari, Tamil, Telugu, Bengali, Urdu, and other Indian scripts.

</details>

### ${\color{#0D9488}\textbf{B. Viability - Sustainable Civic Utility}}$

<details open>
<summary>Toggle Viability Details</summary>

<br />

- Directly solves a live nationwide need created by India's transition from IPC/CrPC to ${\color{#E11D48}\underline{\textbf{BNS and BNSS 2023}}}$, supporting electronic complaints under ${\color{#8B5CF6}\underline{\textbf{Section 173 BNSS}}}$.
- Relies on ${\color{#EA580C}\underline{\textbf{pay-as-you-go serverless AWS services}}}$ (S3, DynamoDB, Bedrock, Polly, SNS) combined with `localStorage` translation caching to keep per-case operating cost minimal.
- Ready to run as a public citizen portal, plug into state police ${\color{#16A34A}\underline{\textbf{CCTNS / e-FIR portals}}}$, or deploy at ${\color{#8B5CF6}\underline{\textbf{Common Service Centres (CSCs)}}}$, NGOs, and district legal aid desks.
- Plain language guidance and voice intake let citizens prepare structured police applications independently, eliminating dependence on ${\color{#E11D48}\underline{\textbf{paid middlemen}}}$.

</details>

### ${\color{#0D9488}\textbf{C. Scalability - Built for National Reach}}$

<details open>
<summary>Toggle Scalability Details</summary>

<br />

- Stateless Vite frontend hosted on ${\color{#EA580C}\underline{\textbf{CDN edge networks}}}$ (Vercel / Cloudflare Pages) absorbs sudden traffic spikes with near-zero latency across India.
- Managed AWS services (S3, DynamoDB, Bedrock, SNS) provide ${\color{#16A34A}\underline{\textbf{horizontal serverless scaling}}}$ without manual server provisioning or infrastructure maintenance.
- Decoupled `bnsDatabase.js` and prompt templates enable ${\color{#8B5CF6}\underline{\textbf{rapid statutory expansion}}}$ to cover special laws (IT Act, POCSO, Motor Vehicles Act, Domestic Violence Act) and state-specific SHO formats.
- Unique tracking IDs and structured JSON contracts enable ${\color{#E11D48}\underline{\textbf{multi-station triage routing}}}$ across local police stations, cyber cells, and district-level dashboards.

</details>
