# SPECTRA AI

### Agentic AI for Cyber Patrolling & Digital Intelligence

**Local-first intelligence. Evidence-driven investigations. Human-controlled decisions.**

SPECTRA AI is a proposed agentic cybersecurity investigation platform designed to transform unstructured cybercrime complaints into structured, correlated, explainable and verifiable digital intelligence.

It is designed for authorized Cyber Crime Wing personnel and investigators who need to identify suspicious digital infrastructure, analyze publicly visible payment mechanisms, preserve volatile evidence and prepare actionable intelligence reports.

> **Project status:** Early development. The transaction graph module is implemented and tested with synthetic data. A local multilingual transaction review interface with accessibility preferences is included. Other subsystems remain planned unless explicitly marked implemented.

## The problem

Cybercrime complaints may contain misspelled URLs, mixed-language narratives, defanged links, social media identifiers, phone numbers, payment links and other valuable indicators. Investigators must manually extract these indicators, enrich them, compare them with previous complaints and preserve evidence before it disappears.

SPECTRA AI aims to reduce this repetitive workload through coordinated local AI agents, deterministic analysis tools and a human-in-the-loop investigation workflow.

## Core innovations

| Subsystem | Purpose |
| --- | --- |
| **Fraud Infrastructure Graph** | Case-scoped transaction graph module with shared-indicator correlation; broader infrastructure intelligence remains planned. |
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

The SPECTRA AI [transaction graph module](spectra/transaction_graph/README.md) provides a case-scoped financial intelligence engine with transaction CSV ingestion, directed transfer graphs, time-ordered candidate trails, structural cycle detection, account profiles, shared indicator correlation and Cytoscape-compatible output. The remaining infrastructure correlation and broader agent integration are planned.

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
| Frontend | Local HTML/CSS/JavaScript review workspace; broader frontend integration planned |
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

- [ ] Establish project structure and local deployment configuration.
- [ ] Implement NCRP ingestion and multilingual indicator extraction.
- [x] Implement case-scoped transaction graph service, CLI, optional FastAPI router, synthetic fixture and regression tests.
- [ ] Connect transaction graph service to the complaint and agent orchestration pipeline.
- [ ] Build controlled public-page evidence capture and domain enrichment.
- [ ] Implement the Indian Payment Intelligence Engine.
- [ ] Implement the local evidence vault, integrity checks and audit trail.
- [ ] Add authorized blacklist connectors and configurable risk rules.
- [ ] Implement agent orchestration and officer verification workflow.
- [ ] Add persistent periodic monitoring and change detection.
- [ ] Implement consolidated exports and draft-notice generation.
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

See the [module documentation](spectra/transaction_graph/README.md) for the transaction CSV adapter, the dependency-free graph engine, API mounting and limitations. The remaining platform components are planned.

---

**SPECTRA AI** — Transforming scattered cybercrime indicators into actionable, human-verified digital intelligence.
