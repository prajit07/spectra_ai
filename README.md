# SPECTRA AI

**Investigate a complaint, find related reports and review the underlying evidence.**

[Live demo](https://spectra-ai-investigations.vercel.app/) · [Database check](https://spectra-ai-investigations.vercel.app/#database) · [Social media simulation](https://spectra-ai-investigations.vercel.app/#social-media) · [Transaction tracking](https://spectra-ai-investigations.vercel.app/ledger/) · [Four-minute jury walkthrough](docs/JURY.md) · [Python transaction engine](spectra/transaction_graph/README.md) · [Ledger interface](frontend/README.md)

The working MVP starts on a fictional investment complaint. Follow `orbit47@demo` to two related complaints, compare website and payment risks, verify the image and record an officer decision. The **Demo guide** in the sidebar walks through the case. **Reset demo** restores all six samples.

> **Synthetic demonstration only.** Never use real complaint data or evidence. This browser workspace has no access controls or persistent evidence storage. The prepared website captures, infrastructure records and monitoring changes are simulations. The public domain warning list is real. The app never requests a suspect website, makes a payment, sends a notice or takes enforcement action.

## Run the jury build

Use Node.js 22.12+ or 24 with npm. From the repository root run the following commands.

```sh
npm ci
npm run dev
```

For a local meeting backup, run `npm run build` followed by `npm run preview -- --host 127.0.0.1` and open the displayed local URL. The build copies five OCR datasets and the separate ledger into the static output. The trained data and scripts are served from the same origin. No API keys or model service are required.

**Vercel** uses the repository root, Vite, `npm ci`, `npm run build` and `dist`. The root opens the investigation and `/ledger/` opens the separate transaction tracker. The Python engine runs separately on a local machine. Deployment configuration is in [vercel.json](vercel.json).

## Public domain checks

Open [Database check](https://spectra-ai-investigations.vercel.app/#database) and choose **Show a listed example**. This displays an active listing with dots replaced by `[.]`. It leaves your complaint unchanged. Enter a domain or URL to compare it locally. No website is opened.

- The free [CERT Polska Warning List](https://cert.pl/lista-ostrzezen/) covers phishing and financial deception, with a focus on threats affecting Poland. The [v2 feed](https://hole.cert.pl/schema/certpl_lista_ostrzezen_api_v2.pdf) gives a domain, register ID and dates. A per-incident narrative is unavailable. The UI explains exactly which domain matched, how and when.
- Every extracted complaint domain, profile website and domain read from screenshot text or a web QR code is compared in the browser. Exact matches take precedence over the nearest listed parent. A listed child never flags its parent or siblings. Profile and screenshot findings remain separate from the complaint until an investigator reviews the original evidence.
- The complaint's configurable intelligence rule counts once, with a default weight of 15. **Risk breakdown**, **Activity**, **Ask SPECTRA** and CSV/XLSX show the evidence. Social media JSON contains the observed result. The demo register has its own label. A missing listing supplies no evidence of safety. If the source fails, the app reports **Unavailable** and offers **Retry**.
- No case details are sent to the source. Vercel, Vite dev and preview serve `GET /api/warnings` and numbered parts from a single fixed public feed. The server caches a snapshot for up to five minutes. A visible tab checks every five minutes and reuses unchanged data. Version and row-count checks prevent partial results. Static hosting without the API leaves this check unavailable.
- This list cannot establish account ownership, UPI beneficiary identity or Indian complaint history. It does not grant authority to issue notices or validate a screenshot. Verify the original evidence independently.

## Social media simulation

Open **Social media** or select a contact in the investigation graph and choose **Profile comparison**. Select complaint `NCRP-26041` for a fictional look-alike or `NCRP-26008` for a matching example. Edit the observed profile or change the reference to explore the rules. The **Fake profile check** compares a sample account’s claimed start year with its creation year and flags two or more username changes within 30 days. History is unavailable for uploaded images or manually edited details. Missing fields remain unknown. A similar name or handle combined with other differences can prompt an impersonation review. The app never authenticates an account, identifies its owner or connects to a social platform.

In **Screenshot analysis**, use the training post or choose **Upload screenshot** for a synthetic PNG, JPEG or WebP up to 8 MiB and 16 megapixels. Select an OCR language and choose **Analyze screenshot**. Local OCR reads text and the QR decoder independently extracts the payment ID. Inspect the raw output and the exact complaint matches before using **Compare extracted profile**. Ambiguous values stay blank. **Export JSON** saves the current result locally. The image and its analysis clear when you leave this workspace or change complaints.

The reference directory, profiles and posts are fictional. The comparison uses string similarity and field agreement. Post wording checks are English-language heuristics. OCR can misread punctuation and digits. Matching identifiers and QR codes do not establish fraud or ownership. Attaching screenshot findings reopens the selected review. A profile match cannot authorise a notice.

## Transaction tracking and notices

Open **Transactions** in a second tab to follow the six preset scenarios or choose **Import CSV / JSON** for up to 100,000 synthetic transfers. JSON files with `accounts`, `transactions` and `complaints` open directly in **All transfers**. The [tracker guide](ledger/README.md) explains the controls, data format, source adaptation and limits. The older analysis JSON viewer is still available at `/reports/`.

Open **Notices** to see which cases can be drafted. A confirmed category, verified observation, remarks and a current sample capture are required. Enter issuing officer and recipient details or use the fictional example. The two-page preview updates while you type. The officer’s sign-off stays on the letter. Reviewer identity and time, capture timestamp and evidence digest stay in the investigation workspace. Export an editable DOCX or use print to save a PDF. The form is held in memory for that review. Editing the decision, resetting, reloading or invalidating the review discards the draft. No delivery or signing tools are connected.

## Fit to the problem statement

| Investigator need | Working demonstration | Boundary for operational use |
| --- | --- | --- |
| Daily intake | CSV/XLSX first sheet, case and suspect fields, original narrative, defanged link normalization, deduplication by complaint ID | Up to 2,000 new synthetic rows and 5 MiB per file. Each host or supported platform account gets a review. Up to 40 per complaint and 5,000 imported assessments per workspace. |
| Explainable classification | Local multilingual vocabulary, small Naive Bayes classifier, matched words, conditional evidence checks, structured case questions | No generative model. Scores are uncalibrated. Validate with representative multilingual data. |
| Infrastructure correlation | Interactive graph, exact identifier matches, simple look-alike check against local fixtures, register status, IP, hosting, TLS, registration age | DNS, TLS, hosting history and the training register are simulated. Shared hosting does not establish ownership. |
| Public warning list | CERT Polska record, source, listing date, exact or parent match and scoring explanation | Limited regional coverage. A match requires independent review. |
| Social media | Editable profile comparison, look-alike handles, local screenshot OCR, QR cross-checks, exact complaint links and JSON export | Synthetic profiles and posts. No social platform API, live monitoring or identity verification. |
| Payment evidence | Local Tesseract.js OCR plus jsQR, inert UPI parsing, visible payment mode keywords, QR and text comparison | No beneficiary, merchant status or gateway authorization verification. |
| Evidence | Synthetic PNG, SHA-256 digest and JSON manifest, simulated final URL and capture failures | Session integrity only. Real capture, signing, malware screening and access-controlled custody remain future work. |
| Prioritization | 34 configurable checks, including 16 payment indicators that use text, observations or both, separate weighted scores, coverage and flag percentages | Rule weights and thresholds require validation. Missing evidence is labelled. |
| Officer oversight | Modify, confirm, defer or reject. Confirmed supported observations and remarks gate a training DOCX or print/PDF draft. CSV and XLSX reporting. | Optional browser storage for synthetic work. No legal action, automatic blocking or delivery. |
| Change tracking | Manual replay or 30-second tab timer over prepared changes, invalidated decisions, exportable changes | No live network monitoring or persistent scheduler. |
| Access and scale | Five interface languages for core controls, system/light/dark, reading magnifier and text controls. Python graph supports 100,000 transfers per case. | Technical explanations and guided text remain in English. The Python service and complaint workflow run independently. |

Use **Import complaints → Download sample CSV** to test the schema. Include `Complaint ID`, `Crime Additional Information`, optional `Suspect Details` and `Date`. Imports and policy edits recalculate results and clear prior reviews. Reloading clears case work unless local retention is enabled. Preferences stay on the device.

## Test the review workflow

1. Import the sample below as UTF-8 CSV. The first complaint produces two independent assessments. Its gift-card request stays with the complaint until an officer records the relevant website. The two Telegram channels should have no connection from the platform alone.

   ```csv
   Complaint ID,Crime Additional Information
   TRAIN-1,See alpha.test/offer or beta.test/pay and send a gift card.
   TRAIN-2,Contact https://t.me/alpha_training
   TRAIN-3,Contact https://t.me/beta_training
   ```

2. Open **Site history** on alpha.test. Enable **Remember training workspace** only on a private browser profile using fictional information. Enter a source reference and record a printed ID of `pay1@demo` and QR ID of `other@demo`. Confirm the observed conflict under **Review case**, add remarks and reload. Change the printed ID to `pay2@demo` with a new source reference. The old decision remains in history and the current review is pending. Changes to related identifiers can also reopen linked records.
3. Export the complaint inbox and inspect the assessment IDs, coverage, unweighted percentages, source details and separate review states. Site history also exports revisions. Import is atomic. If a row fails, correct it and retry the file. Existing IDs cannot overwrite earlier complaints. Record corrections through a new observation. Imports retain a filename and digest, so keep the original training file separately.
4. In scoring settings, try the policy below. Saving changes the policy version and clears active decisions. Use **Reapply previous policy** in Site history to revert. This is a local demonstration without administrator approval or access enforcement.

   ```text
   source|Training register|alpha.test
   category|Refund fraud|refund fee
   payment|Advance fee|pay first|12
   website|Misleading promotion|instant doubling|15
   ```

A positive signal is a review lead. For example, conflicting printed and decoded IDs do not establish who owns either account. Unavailable checks are excluded from the denominator. With fewer than three assessed checks and no hits on an imported record, the score is withheld. Imported websites remain incomplete without a prepared capture. Most business, identity and gateway checks require a referenced human observation. No automated bank lookup is performed.

Optional storage is plaintext browser localStorage, subject to quota and removal. Watch for save errors. A second tab cannot silently replace a newer saved revision. Turn off retention to remove the saved copy. Image bytes, original spreadsheets, officer drafts and signing keys are never archived here. The history is editable by anyone with device access. Operational use still requires authenticated roles, protected retention, signed evidence, validated multilingual extraction, authorised integrations and a background scheduler.

## Verification

```sh
npm test
npm run build
node tests/ui_unit.cjs
python -m unittest discover -s tests -v
```

The optional browser test uses Python Playwright. Install it with `python -m pip install playwright` and `python -m playwright install chromium`. With `npm run preview` running in a separate terminal, run `python tests/jury_smoke.py http://127.0.0.1:4173/`. Also run `python tests/site_smoke.py http://127.0.0.1:4173/` for the new workflow. Use `py` in place of `python` on Windows if appropriate.

## Proposed operational architecture

The following proposal describes the longer-term design. The table above defines what runs in the current release.

## The problem

Cybercrime complaints may contain misspelled URLs, mixed-language narratives, defanged links, social media identifiers, phone numbers, payment links and other valuable indicators. Investigators must manually extract these indicators, enrich them, compare them with previous complaints and preserve evidence before it disappears.

SPECTRA AI aims to reduce this repetitive workload through coordinated local AI agents, deterministic analysis tools and a human-in-the-loop investigation workflow.

## Core innovations

| Subsystem | Purpose |
| --- | --- |
| **Fraud Infrastructure Graph** | Case-scoped transaction graph module with shared-indicator correlation; the browser graph shows selected complaint links. |
| **Indian Payment Intelligence Engine** | Extract and correlate publicly visible UPI identifiers, QR codes, payment links and gateway indicators; flag inconsistencies for review. |
| **Tamper-Evident Evidence Vault** | Capture, fingerprint, sign and preserve investigative evidence in a controlled local repository. |
| **Continuous Infrastructure Monitoring** | Schedule periodic authorized checks and generate alerts when monitored infrastructure changes. |
| **Agentic Intelligence Orchestrator** | Plan investigative tasks, delegate to specialized agents, evaluate findings and replan when information is incomplete. |
| **Explainable Risk Assessment** | Calculate configurable, weighted payment and website risk scores backed by specific evidence. |
| **Investigator Decision Support** | Enable officer verification, consolidated case reporting and human-approved draft notices. |

## Architecture

```mermaid
flowchart TD
    A["NCRP complaints<br/>XLSX / CSV"] --> B["Local ingestion and normalization"]
    B --> C["Agentic orchestrator<br/>Plan · Execute · Evaluate · Replan"]

    C --> D["Indicator extraction agent"]
    D --> W["Controlled web evidence agent"]
    D --> E["Domain intelligence agent"]
    D --> P["Payment intelligence agent"]
    D --> T["Threat intelligence agent"]

    W --> V["Tamper-evident evidence vault"]
    E --> G["SPECTRA transaction graph correlation"]
    P --> G
    T --> G
    D --> G
    G --> R["Explainable risk and fraud classification"]
    W --> R
    P --> R
    T --> R
    V --> R

    R --> H{"Authorized officer review"}
    H -->|"Verify further"| C
    H -->|"Confirm / modify"| O["Consolidated record and intelligence report"]
    H -->|"Reject / benign"| F["Record reviewed outcome"]
    O --> N["Draft notice generation"]
    O --> M["Adaptive monitoring scheduler"]
    M -->|"Significant change"| C
```

## 1. NCRP ingestion and contextual extraction

- Import daily complaint files in CSV or XLSX format, including additional crime information and suspect-detail fields.
- Analyze multilingual or mixed-language complaints using a local LLM, NLP, patterns and deterministic validators.
- Identify URLs, domains, social handles, publicly visible profile links, messaging identifiers, email addresses, phone numbers and payment identifiers.
- Normalize defanged, incomplete and misspelled indicators without silently changing their meaning.
- Retain the original text, source complaint ID, extraction confidence and evidence references for review.
- Compare extracted indicators against local intelligence, approved blacklists and previously reported or actioned records.

## 2. Fraud Infrastructure Graph

The SPECTRA AI [transaction graph module](spectra/transaction_graph/README.md) provides a case-scoped financial intelligence engine with transaction CSV ingestion, directed transfer graphs, time-ordered candidate trails, structural cycle detection, account profiles, shared indicator correlation and Cytoscape-compatible output. The browser graph separately correlates complaints and simulated infrastructure. Persistent graph integration remains planned.

**Proposed graph entities:** complaints, URLs, domains, IP addresses, ASNs, certificates, nameservers, payment identifiers, gateways and authorized social-media indicators.

**Proposed analytics:**

- Cross-complaint entity resolution and deduplication.
- Shared payment identifier discovery.
- Look-alike domain and infrastructure correlation.
- Connected-component and strongly connected group analysis using the Python standard library.
- Historical relationship tracking with timestamps and provenance.

Shared infrastructure, such as a CDN, common hosting provider or certificate, does not by itself demonstrate common ownership or fraud. Graph relationships are investigative leads that require verification.

The transaction graph accepts **up to 100,000 transaction rows per case**, plus a separate allowance of 50,000 evidence indicators. See the module documentation for input size and bounded traversal limits.

## 3. Indian Payment Intelligence Engine

The payment intelligence subsystem is designed to avoid a single dependency on an external UPI lookup service.

| Capability | Proposed implementation |
| --- | --- |
| UPI ID and payment link extraction | Deterministic parsing, normalization and local LLM-assisted extraction |
| QR code analysis | OpenCV / ZXing-compatible decoders, without initiating a transaction |
| Image-based payment details | PaddleOCR |
| Payment gateway analysis | Public page and redirect inspection, configurable authorized source lists |
| Repeated identifier detection | SPECTRA graph correlation |
| Beneficiary or merchant verification | Authorized bank/PSP intelligence when available; otherwise unknown or requires verification |
| Payment risk | Configurable weights and evidence-linked red flags |

The engine will recognize supported visible payment modes, including UPI, QR codes, cards, bank transfer, wallets, payment gateways and virtual assets. It will flag signals such as inconsistent business claims, unrelated payment destinations, suspicious redirects and unexplained identifier changes.

A syntactically valid UPI ID or visible QR code does not establish beneficiary ownership or personal-versus-merchant status. No real payment, credential submission or unauthorized account lookup is permitted.

## 4. Tamper-Evident Evidence Vault

A local, forensic-oriented repository inspired by the idea of consolidated security analysis, with a distinct interface and investigation-focused evidence model.

The controlled browser agent will attempt authorized public webpage access and preserve, when available:

- Original URL, final URL, redirect chain, page title and HTTP status.
- Capture timestamp, screenshot, relevant HTML/text and payment evidence.
- Domain, DNS, certificate and intelligence-source references.
- SHA-256 fingerprints for collected artifacts.
- Digitally signed evidence manifests, capture provenance and chain-of-custody events.

**Proposed security components:** ClamAV for local malware screening, YARA rules for file-pattern classification, SHA-256 hashing, Ed25519 manifest signatures, encrypted storage and role-based access control.

Raw evidence should be preserved separately from derived findings. Digital signatures and hash verification provide tamper-evidence, not proof that captured content is true or that storage cannot be modified. Signing keys and access logs require independent protection.

Failed access attempts will be recorded, including login requirements, private profiles, CAPTCHA, access denial, geo-blocking, timeouts and unavailable domains. The application must respect source access restrictions.

## 5. Continuous Infrastructure Monitoring

A persistent scheduler will periodically recheck authorized sources and compare results with historical snapshots.

| Monitoring target | Example change |
| --- | --- |
| DNS / IP / ASN | Hosting migration or changed resolution |
| Registration | Registrar or status change |
| TLS | Certificate replacement or expiration |
| Website content | New claims, forms or significant page changes |
| Payment infrastructure | New UPI identifiers, payment links or gateway changes |
| Threat intelligence | New blacklist status or related infrastructure |
| Availability | Website becomes unavailable or returns online |

Initial proposed scheduling policy:

| Risk level | Polling interval |
| --- | --- |
| Critical | 15 minutes |
| High | 1 hour |
| Medium | 6 hours |
| Low | 24 hours |

Intervals are configurable and subject to authorization, source rate limits, caching, backoff and operational constraints. Changes should be recorded and significant changes routed back to the orchestrator for reassessment, rather than automatically triggering enforcement.

## 6. Explainable risk assessment

SPECTRA AI will maintain separate **payment risk** and **overall website risk** profiles. Each criterion has a configurable weight, assessment state and supporting evidence.

A proposed normalized weighted score:

```text
Risk percentage = 100 × sum(weight of confirmed/observed red flags)
                       / sum(weight of applicable assessed criteria)
```

The output also reports applicable criteria, unassessed criteria, individual reasons, data coverage, risk level and AI classification confidence. If no criteria can be assessed, the risk score is unavailable, not zero. This is a proposed scoring methodology to be calibrated with investigators, not a probability of guilt.

AI recommends website/fraud classifications using complaint narratives, public website content and authorized intelligence. Blacklist matches are indicators rather than conclusive fraud determinations.

## 7. Human verification and reporting

An authorized analyst must be able to accept, modify, reject or escalate classifications, independently confirm red flags, mark false positives and attach remarks or supporting evidence.

The planned consolidated record includes complaint ID, indicators, final URL, website and fraud categories, blacklist source/status, infrastructure, payment details, risk reasons, confidence, evidence references, capture time, reviewer decision and recommended next action.

- **CSV/XLSX:** consolidated intelligence and monitoring exports.
- **DOCX/PDF:** evidence-linked draft notices and investigation reports.
- **Section 79(3)(b) workflow:** prepare draft notices using approved templates and verified evidence for authorized officer review. No notice is automatically issued, transmitted or enforced.

## Proposed technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React and Vite investigation app plus local HTML/CSS/JavaScript ledger |
| Backend | Python, FastAPI |
| Agent orchestration | LangGraph |
| Local inference | Ollama / llama.cpp with a suitable local instruct model |
| Complaint processing | Pandas, spaCy, RapidFuzz |
| Controlled browsing | Playwright in an isolated browser environment |
| Domain intelligence | RDAP, dnspython, authorized intelligence connectors |
| Graph intelligence | SPECTRA Python graph engine |
| Payment and OCR | OpenCV, PaddleOCR, QR decoder |
| Local evidence scanning | ClamAV, YARA |
| Evidence integrity | SHA-256, Ed25519 signed manifests |
| Persistence | PostgreSQL, encrypted local artifact storage |
| Monitoring | APScheduler with persistent job storage |
| Reports | python-docx, ReportLab |

The stack is proposed and subject to implementation testing, hardware constraints and available authorized data sources.

## Development roadmap

- [x] Establish project structure and local deployment configuration.
- [ ] Implement NCRP ingestion and multilingual indicator extraction.
- [x] Implement case-scoped transaction graph service, CLI, optional FastAPI router, synthetic fixture and regression tests.
- [ ] Connect transaction graph service to the complaint and agent orchestration pipeline.
- [ ] Build controlled public-page evidence capture and domain enrichment.
- [ ] Implement the Indian Payment Intelligence Engine.
- [ ] Implement the local evidence vault, integrity checks and audit trail.
- [x] Compare website domains against the public CERT Polska Warning List with a configurable match weight.
- [ ] Add authorized regional intelligence connectors as access becomes available.
- [ ] Implement agent orchestration and officer verification workflow.
- [ ] Add persistent periodic monitoring and change detection.
- [x] Implement consolidated exports and draft-notice generation.
- [ ] Validate with synthetic or properly authorized complaint datasets and security tests.

## Responsible use

SPECTRA AI is intended for authorized defensive cybercrime investigation and decision support. It prioritizes local processing, data minimization, evidence integrity, role-based access, explainability, authorized source access and human accountability.

- Never commit real complaint records, personal information, payment identifiers, credentials, API keys, evidence files or private signing keys to this public repository.
- Keep investigation data within approved storage and retention boundaries.
- Treat retrieved webpage content as untrusted data; isolate browser sessions and prevent external content from instructing agents to use tools.
- Do not bypass authentication, CAPTCHA or access controls, initiate transactions or submit sensitive information.
- Require human verification before final classification or any enforcement action.

## Investigator interface

The [local investigator workspace](frontend/README.md) provides English, Tamil, Hindi, Telugu and Malayalam, light/dark/system appearance, text resizing, reading magnification, high contrast, enhanced keyboard focus, reduced motion and reading spacing. It imports existing transaction analysis JSON, with paginated review and local preference persistence. Case values and evidence are not translated. Browser accessibility and translation review remain pending.

Start the frontend locally (Windows CMD):

```cmd
py -m http.server 8080 --bind 127.0.0.1 --directory frontend
```

Open http://127.0.0.1:8080 and load the bundled synthetic analysis or import a graph result.

## Getting started

Run the transaction graph module locally with Python 3.11+:

```bash
python -m spectra.transaction_graph examples/synthetic_case.json --account DEMO-A --backend python
python -m unittest discover -s tests -v
```

See the [module documentation](spectra/transaction_graph/README.md) for the transaction CSV adapter, the dependency-free graph engine, API mounting and limitations. For the current demo scope, see the table above.

---

**SPECTRA AI** — Transforming scattered cybercrime indicators into actionable, human-verified digital intelligence.
