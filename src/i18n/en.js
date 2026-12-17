/**
 * Master English dictionary for NyayaAssist | Smart FIR & Legal Helper.
 * All 22 8th-Schedule Indian languages translate dynamically from these keys.
 */
const en = {
  // Brand & Navbar
  brandName: 'NyayaAssist',
  brandTagline: 'Smart FIR & Legal Helper',
  navFileFir: 'File FIR',
  navTrackStatus: 'Track Status',
  awsPowered: 'AWS Powered',
  guideBtn: 'Guide',
  themeToggleLight: 'Switch to Light Mode',
  themeToggleDark: 'Switch to Dark Mode',
  langPickerLabel: 'Language',
  langPickerTitle: 'Choose Your Language',
  langPickerSubtitle: 'English + 22 Official Indian Languages',
  langSearchPlaceholder: 'Search language (e.g. Hindi, தமிழ், বাংলা)...',
  langNoResults: 'No matching language found',
  langRtlBadge: 'RTL',
  translatingBanner: 'Translating interface into {language}...',

  // Step Progress (4 Steps)
  stepProgressAria: 'FIR Filing Progress',
  step1Short: 'Incident Type',
  step1Title: '1. Incident Type',
  step2Short: 'Describe & Evidence',
  step2Title: '2. Describe & Evidence',
  step3Short: 'Official FIR & Finalize',
  step3Title: '3. Official FIR & Finalize',
  step4Short: 'AWS Verify & Rights',
  step4Title: '4. AWS Verify & Rights',
  stepCounterLabel: 'Step {current} of {total}',

  // Step 1: HomePage Hero & 6 Visual Categories
  heroBadge: 'BNS & BNSS 2023 Citizen Portal',
  homeHeroTitle: 'Draft Your Official FIR in 2 Minutes',
  homeHeroSubtitle:
    'Select your incident below to get the right BNS legal sections and a ready-to-submit police application in your language.',
  heroEmergencyPrefix: 'Emergency? Call',
  heroEmergencyPolice: '112 (Police)',
  heroEmergencyOr: 'or',
  heroEmergencyCyber: '1930 (Cyber Fraud)',

  catSectionTitle: 'What happened? Select the closest category',
  catSectionSubtitle:
    'Tap one card below to begin. Every complaint across India is supported.',
  catSelectedBadge: 'Selected',
  catTheftTitle: 'Mobile / Vehicle Theft',
  catTheftSec: 'Sec 303 BNS',
  catTheftDesc: 'Stolen smartphone, bike, car, wallet, purse, or chain snatching.',
  catFraudTitle: 'Cyber Fraud & UPI Scam',
  catFraudSec: 'Sec 318 BNS',
  catFraudDesc: 'Fake UPI payment links, OTP scams, phishing, or bank fraud.',
  catHarassmentTitle: 'Harassment & Women Safety',
  catHarassmentSec: 'Sec 74/78 BNS',
  catHarassmentDesc: 'Stalking, unwelcome contact, workplace harassment, or domestic cruelty.',
  catTrafficTitle: 'Road Accident',
  catTrafficSec: 'Sec 281 BNS',
  catTrafficDesc: 'Rash driving, hit-and-run, vehicle collision, or road injury.',
  catAssaultTitle: 'Threat, Assault & Trespass',
  catAssaultSec: 'Sec 115/351 BNS',
  catAssaultDesc: 'Physical attack, criminal threats, extortion, or illegal house entry.',
  catOtherTitle: 'Custom / Any Other Incident',
  catOtherSec: 'All-India Supported',
  catOtherBadge: 'Any Complaint Across India',
  catOtherDesc:
    'Property damage, neighbour dispute, public nuisance, or any other police complaint.',
  homeAlreadyTracking: 'Already have a Tracking ID? Track Complaint Status',

  // Step 2: DetailsPage Form, Demo Samples, Voice, Upload & Live BNS
  step2Heading: 'Describe What Happened',
  step2Subheading:
    'Fill in what you know. You can also speak in your language or attach photos below.',
  selectedCategoryLabel: 'Category',
  changeCategoryBtn: 'Change Category',
  changeCategoryShortBtn: 'Change',
  trySampleLabel: 'Try Sample:',
  demoSamplesLabel: 'Quick Demo Samples:',
  demoUpiFraud: 'UPI Fraud',
  demoBikeTheft: 'Bike Theft',
  demoThreatTrespass: 'Threat',
  toastDemoLoaded: 'Demo sample loaded. Review or edit any detail below.',

  step2SectionYourDetails: '1. YOUR DETAILS',
  step2SectionIncidentDetails: '2. INCIDENT DETAILS',
  step2SectionComplaintEvidence: '3. COMPLAINT & EVIDENCE',

  reporterNameLabel: 'Full Name',
  reporterNamePlaceholder: 'e.g. Rajesh Kumar Sharma',
  guardianNameLabel: "Father's / Husband's Name",
  guardianNamePlaceholder: 'e.g. Shri Ramesh Chandra Sharma',
  reporterPhoneLabel: '10-Digit Mobile Number',
  reporterPhonePlaceholder: 'e.g. 9876543210',
  reporterAddressLabel: 'Residential Address',
  reporterAddressPlaceholder: 'e.g. House No. 42, Shastri Nagar, Near Central Park',
  incidentDateLabel: 'Date of Incident',
  incidentTimeLabel: 'Time of Incident',
  incidentTimePlaceholder: 'e.g. 07:30 PM',
  locationLabel: 'Place / Landmark',
  locationPlaceholder: 'e.g. Outside Rajiv Chowk Metro Gate 4',
  policeStationLabel: 'Nearest Police Station',
  policeStationPlaceholder: 'e.g. Connaught Place Police Station',
  districtStateLabel: 'District & State',
  districtStatePlaceholder: 'e.g. New Delhi, Delhi',
  accusedLabel: 'Accused / Suspect Details (Optional)',
  accusedPlaceholder:
    'Name, description, bike/car plate, UPI ID, phone number, or write "Unknown"',
  narrativeLabel: 'What Happened (In Your Own Words)',
  narrativePlaceholder:
    'Describe clearly what happened, step by step: what was stolen, damaged, or threatened, and what you observed...',
  narrativeHint:
    'Speak or write naturally in English, Hindi, Hinglish, or any regional language.',
  requiredMark: 'Required',

  // Voice Input
  voiceSectionTitle: 'Voice Complaint Recorder',
  voiceStartBtn: 'Record & Speak',
  voiceStopBtn: 'Stop Recording',
  voiceListeningText: 'Recording & listening in {language}...',
  voiceRecordingTimer: 'Recording {time}',
  voiceRecordedReady: 'Audio recorded & attached for AWS Transcribe',
  voiceLiveTranscriptTag: 'Live speech-to-text active',
  voiceUnsupported:
    'Live browser voice typing is unavailable here, but audio recording or typing works normally.',
  voiceClearAudioBtn: 'Remove Audio',

  // Evidence Upload
  uploadSectionTitle: 'Bills, Screenshots & Evidence Upload',
  uploadDropHint: 'Click or drag & drop photos, UPI screenshots, bills, or PDFs',
  uploadTypesHint: 'Supports images (JPG, PNG) & PDF files (max 5 files)',
  uploadRemoveBtn: 'Remove',
  uploadMaxReached: 'Maximum 5 evidence files allowed.',
  uploadPdfBadge: 'PDF Document',

  // Applicable Legal Sections (BNS 2023)
  bnsDetectorTitle: 'Applicable Legal Sections (BNS 2023)',
  bnsDetectorSubtitle:
    'Matched automatically as you write or speak. Tap × to remove or add another section below.',
  bnsNoMatchYet:
    'Start describing your incident above to see matching BNS 2023 legal sections.',
  bnsSectionPrefix: 'Sec',
  bnsSecFullPrefix: 'BNS Sec',
  bnsOldLabel: 'Old',
  bnsIpcLegacyLabel: 'Erstwhile',
  bnsDirectFirLabel: 'Direct FIR (Cognizable)',
  bnsCognizableShort: 'Cognizable',
  bnsNonCognizableShort: 'Non-Cognizable',
  bnsAddCustomBtn: '+ Add Custom BNS Section',
  bnsSearchPlaceholder: 'Search BNS section, IPC number, or offence...',
  bnsAllAdded: 'All listed BNS sections are already included.',

  // Step 2 Actions & Max-2-Round AI Follow-Ups
  backBtn: 'Back',
  nextBtn: 'Next',
  analyzeAndContinueBtn: 'Analyze & Continue',
  analyzingBtn: 'Analyzing details & BNS sections...',
  followUpBadge: 'AI Clarification',
  followUpTitle: 'Quick Clarifying Questions',
  followUpSubtitle:
    'Adding these quick facts helps police verify your complaint faster. You can skip anytime.',
  followUpRoundBadge: 'Round {round} of 2',
  followUpAnswerPlaceholder: 'Type your answer (or leave blank if unsure)...',
  followUpSubmitAnswersBtn: 'Submit Answers',
  followUpSkipBtn: 'Skip / Info Not Available',
  followUpEditFormBtn: 'Edit Form Details',
  followUpCheckingNext: 'Processing answers...',

  // Step 3: DraftPage Official A4 FIR, Audio & Finalize
  step3Heading: 'Official Police Station FIR Application',
  step3Subheading:
    'Review, listen, edit, print as A4 PDF, or confirm & finalize to get your Tracking ID.',
  draftEditBtn: 'Edit Draft',
  draftPreviewBtn: 'View Formatted Paper',
  draftCopyBtn: 'Copy Application',
  draftPrintBtn: 'Print / Save PDF',
  draftDownloadBtn: 'Download .txt',
  draftConfirmBtn: 'Confirm & Finalize FIR',
  draftConfirmingBtn: 'Finalizing...',

  // Audio Playback Bar
  audioBarTitle: 'Listen to Your FIR Application',
  audioPollyLabel: 'Amazon Polly Voice',
  audioBrowserLabel: 'Browser Speech Readout',
  audioPlayBtn: 'Play Audio',
  audioPauseBtn: 'Pause',
  audioResumeBtn: 'Resume',
  audioStopBtn: 'Stop',
  audioSpeedLabel: 'Speed',
  audioUnsupported: 'Voice readout is not supported in this browser.',

  // Official A4 Police Station Application Paper
  firPaperBadge: 'CITIZEN FIR APPLICATION • BNSS SEC. 173',
  firToLine: 'To,',
  firShoLine: 'The Officer-in-Charge / Station House Officer (SHO),',
  firPoliceStationPrefix: 'Police Station:',
  firPoliceStationFallback: 'Nearest Concerned Police Station (Zero-FIR)',
  firDistrictPrefix: 'District & State:',
  firDistrictFallback: 'Concerned Jurisdiction, India',
  firDatePrefix: 'Date:',
  firSubjectPrefix: 'Subject:',
  firSubjectTemplate:
    'Application for registration of FIR under Section {sections} of Bharatiya Nyaya Sanhita (BNS), 2023 (Erstwhile {ipc})',
  firSubjectGeneric:
    'Application for registration of First Information Report (FIR) under Section 173 of BNSS, 2023',
  firSalutation: 'Respected Sir / Madam,',
  firComplainantIntro:
    'I, {name}, S/o or W/o {guardian}, residing at {address} (Mobile: {phone}), do hereby submit this formal complaint regarding the following incident for immediate registration of an FIR:',
  firGuardianFallback: 'Not specified',
  firAddressFallback: 'Address on record',
  firPhoneFallback: 'Not provided',
  firFactsHeading: 'Chronological Statement of Facts',
  firFactDateTime: 'Date & Time of Incident',
  firFactPlace: 'Place of Occurrence / Landmark',
  firFactCategory: 'Incident Category',
  firFactAccused: 'Suspect / Accused / Vehicle / ID Details',
  firAccusedUnknown: 'Unknown at present',
  firFactEvidence: 'Supporting Evidence Attached',
  firEvidenceCountText: '{count} digital file(s) attached',
  firAudioAttachedText: 'Voice statement recording attached',
  firNoEvidenceText: 'No digital attachments added yet (can be submitted at station)',
  firNarrativeSectionTitle: 'Detailed Statement of Incident',
  firTableTitle: 'Applicable Legal Provisions (BNS 2023)',
  firTableColBns: 'BNS Section',
  firTableColIpc: 'Erstwhile IPC',
  firTableColLaw: 'Legal Applicability',
  firPrayerHeading: 'Prayer',
  firPrayerBody:
    'I therefore humbly request you to kindly register a First Information Report (FIR) under Section 173 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023, investigate the matter promptly, preserve relevant CCTV/digital records, and provide me a free copy of the registered FIR as mandated by law.',
  firThankingYou: 'Thanking you,',
  firYoursFaithfully: 'Yours faithfully,',
  firSignatureLabel: 'Signature / Thumb Impression',
  firContactLabel: 'Mobile Number',
  firEditNotice:
    'Editing full FIR application directly. Changes apply to Copy, Print PDF, .txt Download, and Submission.',
  firResetEditBtn: 'Reset to Auto-Draft',

  // Finalized Tracking Card
  finalizeCardBadge: 'Complaint Logged & Verified',
  finalizeSuccessTitle: 'Official Complaint Finalized!',
  finalizeSuccessSubtitle:
    'Save your Tracking ID below to monitor police station routing and FIR status.',
  trackingIdLabel: 'Tracking ID',
  copyTrackingIdBtn: 'Copy ID',
  shareWhatsappBtn: 'Share on WhatsApp',
  whatsappShareText:
    'NyayaAssist Complaint Registered\nTracking ID: {id}\nStatus: {status}\nDate: {date}',
  submittedAtLabel: 'Timestamp',
  currentStatusLabel: 'Status',
  trackLiveStatusBtn: 'Track Live Status',
  nextVerifyAwsBtn: 'Next: Verify with AWS PartyRock',
  fileAnotherBtn: 'File Another Complaint',

  // Step 4: AWS PartyRock Verification, Architecture, BNSS Rights & Helplines
  step4Heading: 'Verify Legal Accuracy & Know Your Citizen Rights',
  step4Subheading:
    'Double-check your BNS sections with AWS PartyRock and keep essential BNSS 2023 legal rights and helplines handy.',
  awsPoweredBadge: 'Powered by AWS PartyRock',
  awsVerifierTitle: 'AWS PartyRock Deep BNS Verifier',
  awsVerifierInstruction:
    'Copy your incident & BNS summary in one click below and verify it inside our AWS PartyRock AI assistant.',
  awsCopySummaryBtn: 'Copy Incident & BNS Summary for AWS',
  awsOpenLiveBtn: 'Open Live in AWS PartyRock',
  awsIframeLoading: 'Loading AWS PartyRock Verifier...',
  awsIframeFallbackNote:
    'If your browser blocks embedded PartyRock iframes, click "Open Live in AWS PartyRock" above to launch in a new tab.',
  awsIframeTitle: 'AWS PartyRock Legal Verifier',
  toastAwsSummaryCopied: 'Incident & BNS summary copied! Paste it into AWS PartyRock.',
  awsSummaryPromptHeader:
    'Please verify this Indian citizen FIR draft under Bharatiya Nyaya Sanhita (BNS), 2023 and BNSS, 2023, and suggest any missing facts or sections:',
  awsSummaryNoNarrative:
    'No incident narrative provided yet. Please review standard BNS 2023 sections for this category.',
  awsArchHeading: 'End-to-End AWS Hackathon Architecture',
  awsArchSubheading:
    'FastAPI orchestrates cloud AI services while keeping the citizen UI fast and offline-resilient.',
  awsArchPartyRock: 'AWS PartyRock',
  awsArchPartyRockDesc: 'Deep BNS cross-verification',
  awsArchBedrock: 'Amazon Bedrock',
  awsArchBedrockDesc: 'BNS mapping & follow-ups',
  awsArchTranscribe: 'Amazon Transcribe',
  awsArchTranscribeDesc: '22-language voice input',
  awsArchTextract: 'Amazon Textract',
  awsArchTextractDesc: 'Bills & screenshot OCR',
  awsArchPolly: 'Amazon Polly',
  awsArchPollyDesc: 'Natural FIR audio readout',
  awsArchInfra: 'S3, DynamoDB & SNS',
  awsArchInfraDesc: 'Storage, tracking & SMS',

  bnssRightsTitle: 'Know Your Legal Rights (BNSS, 2023)',
  bnssRightsSubtitle:
    'Every Indian citizen is legally protected by these mandatory police rules.',
  bnssRight1Title: 'Zero FIR Right (Section 173 BNSS)',
  bnssRight1Desc:
    'Police cannot refuse to register a cognizable FIR citing jurisdiction. Any police station must record it and transfer it to the right station.',
  bnssRight2Title: 'Free Copy of FIR',
  bnssRight2Desc:
    'As the informant, you are legally entitled to receive a signed copy of the registered FIR immediately and free of cost.',
  bnssRight3Title: "Electronic FIR & Women's Protection",
  bnssRight3Desc:
    'Complaints can be initiated electronically (e-FIR), with mandatory safeguards and woman-officer recording for women-safety cases.',

  helplinesStripTitle: 'Emergency Indian Helplines (24x7 Toll-Free)',
  helplinesStripSubtitle: 'Tap any number below to call directly from your phone.',
  helpline112Title: 'National Emergency',
  helpline112Num: '112',
  helpline1930Title: 'National Cyber Crime Helpline',
  helpline1930Num: '1930',
  helpline1091Title: 'Women Helpline',
  helpline1091Num: '1091',
  dialNowBtn: 'Call Now',
  backToFirDraftBtn: 'Back to FIR Draft',
  startNewComplaintBtn: 'Start New Complaint',

  // Track Status Page
  trackPageTitle: 'Live Complaint Status Tracker',
  trackPageSubtitle:
    'Enter your Tracking ID (e.g. CMP-2026-00123) to check police station verification and investigation status.',
  trackInputLabel: 'Complaint Tracking ID',
  trackInputPlaceholder: 'Enter ID like CMP-2026-00123',
  trackBtnLabel: 'Track Status',
  trackTryDemoChip: 'Try Demo ID (CMP-2026-00123)',
  trackRecentHeading: 'Your Recent Submissions',
  trackCheckingLabel: 'Checking status...',
  trackCategoryLabel: 'Category',
  trackStationLabel: 'Police Station',
  trackLastUpdatedLabel: 'Last Updated',
  trackOfficerNoteHeading: 'Latest Update',
  trackStepperHeading: 'Live Complaint Progress',
  trackStep1Title: 'Submitted',
  trackStep1Desc: 'Complaint registered & saved',
  trackStep2Title: 'Verified by Thane',
  trackStep2Desc: 'Police station verification completed',
  trackStep3Title: 'Under Investigation',
  trackStep3Desc: 'Officer assigned & active',
  trackShareWhatsappBtn: 'Share Status on WhatsApp',
  trackWhatsappStatusText:
    'NyayaAssist Status Update\nTracking ID: {id}\nStatus: {status}\nPolice Station: {station}\nLast Updated: {updated}',
  trackNotFoundTitle: 'Tracking ID Not Found',
  trackNotFoundFriendly:
    'Tracking ID not found. Please check the format (e.g. CMP-2026-00123) and try again.',
  trackFileNewCta: 'File a New Complaint',
  trackOfflineNote: 'Showing saved local / demo status record',
  trackStatusSubmitted: 'Submitted',
  trackStatusVerified: 'Verified by Thane',
  trackStatusInvestigating: 'Under Investigation',
  firComplainantFallback: 'Complainant',
  toastDismissLabel: 'Dismiss notification',
  primaryNavLabel: 'Primary navigation',

  // Tutorial Tour (4 Steps)
  tourStepCounter: 'Guide {current} of {total}',
  tourPrevBtn: 'Previous',
  tourNextBtn: 'Next',
  tourSkipBtn: 'Skip Tour',
  tourFinishBtn: 'Got It',
  tourStep1Title: 'Choose Any of 22 Indian Languages',
  tourStep1Desc:
    'Switch the entire app (labels, legal sections, and FIR text) into Hindi, Tamil, Bengali, Urdu, or 18 other official languages anytime.',
  tourStep2Title: 'Simple 4-Step Citizen Flow',
  tourStep2Desc:
    'Follow four clear steps: pick your incident type, speak or write what happened, review your official FIR, and verify with AWS.',
  tourStep3Title: 'Start With Everyday Categories',
  tourStep3Desc:
    'No legal jargon needed. Tap the card that matches your problem: theft, UPI scam, harassment, road accident, assault, or any custom issue.',
  tourStep4Title: 'AWS Verification & Know Your Rights',
  tourStep4Desc:
    'At the end, cross-check your FIR with AWS PartyRock, review your BNSS Zero-FIR rights, and access 24x7 emergency helplines.',

  // Toast & Status Notices
  toastLanguageChanged: 'Language switched to {language}',
  toastLanguageFallback: 'Using offline English fallback for untranslated labels.',
  toastThemeChangedLight: 'Switched to Light Mode',
  toastThemeChangedDark: 'Switched to Dark Mode',
  toastCopied: 'Copied to clipboard!',
  toastValidationRequired: 'Please enter your Full Name, Place of Occurrence, and Incident Description.',
  toastCategoryRequired: 'Please select an incident category first.',
  toastFollowUpSkipped: 'Skipped clarification. Opening your FIR draft.',
  toastFirSubmitted: 'FIR Complaint Finalized! Tracking ID: {id}',
  toastVoiceStarted: 'Listening... speak naturally in your selected language.',
  toastVoiceError: 'Microphone access unavailable. You can type your complaint directly.',
  toastFileAdded: 'Added {count} evidence file(s).',
  toastFileLimit: 'Maximum 5 evidence files allowed.',
  closeBtn: 'Close',
};

export default en;
