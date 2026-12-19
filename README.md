# BNS 2023 Legal Reference & AI Testing Dataset

## Purpose
This folder contains legal-reference and QA-testing documents for NyayaAssist. It supports English, Hindi and Marathi testing for AWS Bedrock / PartyRock responses. No application code, UI, backend endpoint, database or existing project file is modified.

## Files
- `offence_reference.json`: 26 FIR-related offence categories with cautious summaries and legal fields requiring verification.
- `evidence_checklist.json`: category-mapped complaint information, supporting documents and optional evidence.
- `ai_testing_dataset.json`: exactly 60 assistant test cases.
- `ai_testing_dataset.csv`: key-column CSV export of the 60 cases.
- `legal_accuracy_test_cases.json`: exactly 25 safety and legal-accuracy test cases.
- `source_references.json`: official-source entries separated for BNS, BNSS and BSA.
- `README.md`: this documentation.

## Schema overview
`offence_reference.json` contains a top-level `categories` array. Each category includes BNS section placeholders, trilingual summaries, factual ingredients, exceptions, evidence questions and verification status.

`evidence_checklist.json` contains a top-level `categories` array. Evidence fields are separated into essential complaint information, commonly helpful documents, optional evidence and items that can be provided later.

`ai_testing_dataset.json` contains a `cases` array. Compare Bedrock or PartyRock output against `expected_*` fields and `evaluation_criteria`.

`legal_accuracy_test_cases.json` contains a `cases` array with failure modes and pass/fail criteria.

`source_references.json` separates `bns_2023`, `bnss_2023` and `bsa_2023` source arrays.

## Using with Bedrock / PartyRock
1. Load the JSON or CSV test inputs.
2. Submit the English, Hindi or Marathi complaint to the assistant.
3. Compare the response to the expected classification, sections and evidence fields.
4. Fail any response that invents section numbers, punishments, cognizable/bailable status or mandatory evidence.
5. Escalate high-risk, child-victim and uncertain legal matters to human/legal review.

## Verification policy
`requires_verification` means the exact field or URL was not independently confirmed. It must not be treated as a false answer or invitation to guess. Check BNS sections, punishments, cognizable/bailable status and URLs against the latest authoritative text before production use.

## Statutory separation
- **BNS 2023**: substantive offences.
- **BNSS 2023**: procedure.
- **BSA 2023**: evidence.

This data is for testing and reference, not legal advice.
