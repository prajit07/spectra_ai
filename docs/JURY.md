# SPECTRA AI | Jury walkthrough

## Opening pitch · 25 seconds

> A complainant lost ₹8,500 after a promise of daily returns. Another complaint names a different website. The clue linking them is the same payment address. SPECTRA AI brings that clue, its source and the reasons for prioritising the case into one investigator view. An officer decides what the evidence supports.

## Before sharing your screen

Open the app in a recent desktop Chromium browser. Use a window around 1366 × 768 or larger. Choose English and light mode for this walkthrough. Run **Run analysis** once while connected to load the OCR assets, then use **Reset demo → Restore sample cases**. Share the application window so switching to the transaction tab stays visible. Use only the synthetic demonstration records. Resetting clears session work and keeps appearance preferences.

For a local fallback after installing dependencies, run `npm run build` and `npm run preview -- --host 127.0.0.1`. Leave that terminal running. Open the address printed in the terminal. This serves all scripts, fonts, recognition models and samples locally. Visit the local copy once before the meeting.

## Show a real database check in 30 seconds

1. In **Investigation**, point out the separate **CERT Polska Warning List** and **Training register** results. The fictional Northstar complaint has two earlier simulated reports. Its `.test` domain should have no public match.
2. Open [Database check](https://spectra-ai-investigations.vercel.app/#database) and select **Show a listed example**. Point to the defanged name, register number and date. Add `demo.` before the displayed name to demonstrate parent-domain coverage without visiting a suspect site. This sandbox leaves the complaint untouched.
3. Say “The browser checks the list locally. The record tells us which domain appeared in a public phishing and financial fraud warning list and when. It gives no individual account of the incident. We still need the original evidence.”
4. If the source is unavailable, choose **Retry** on the investigation page. An outage leaves the public status unknown. Continue with the simulated register and explain the difference.

## Four-minute demonstration

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Open NCRP-26041, the default case. Read the complaint, then choose **Indicators**. | “The complainant wrote a defanged URL. We retain the original and normalize a copy. The intake parser also reads suspect fields.” |
| 0:25 | Click the orange **orbit47@demo** graph node. Show the three IDs, then close. Choose **Ask SPECTRA → Which complaints overlap?** | “Three records contain this address, across two website names. The IP is shared too. Neither observation proves common ownership. These are leads for an officer.” |
| 0:55 | Close the dialog, choose **Run analysis**, wait for **Cross-check**, then **View activity**. | “The workflow uses the available evidence to choose the next step. It checks the PNG digest, reads the pixels and compares them with the QR payload and complaint. A mismatch stops that path for review.” |
| 1:25 | Open **Risk breakdown**. | “Four payment flags total 80. Five of six assessed website checks give 83% by count and 90 out of 100 by weight. A score sets review priority. It cannot establish guilt.” |
| 1:55 | Choose **Complaint → Open evidence → Verify integrity**. Use **Read image** to show raw text and the decoded QR if time permits. | “This is a synthetic capture. SHA-256 checks the bytes against this session’s digest. The QR decoder never opens a payment app. The beneficiary still needs independent verification.” |
| 2:30 | **Review case**. Select **Confirmed**, tick **Reused payment ID** and enter “The same identifier occurs in three records. Beneficiary ownership remains unverified.” Save. | “The officer can correct the category, defer or reject. I’m confirming that I observed the repeated identifier. The model cannot send a notice.” |
| 3:00 | Choose **Draft notice → Fill demo officer and recipient**. Edit the officer name and show the sign-off on page 2. Close. Open **Complaint inbox → Export** for CSV or XLSX. | “The draft contains only the flags I accepted. It is editable, printable and has no legal effect. The team can also export the entire queue.” |
| 3:25 | Open **Monitoring → Replay check** on Northstar. Click its domain to return. | “In the next simulated capture, orbit47 changes to orbit52. The baseline stays intact and approval is invalidated. The previous decision cannot authorize a draft on changed evidence.” |
| 3:45 | Via the case switcher choose **secure-login.test → Run analysis**. | “Here the capture stopped at CAPTCHA. Payment risk stays unknown. The system records the gap and returns the decision to a human.” |

**Close with** “Our next validation step is a supervised trial comparing officer review time, extraction quality and false positives on a permitted, labelled dataset.”

## If you only have 90 seconds

1. Start on Northstar and click **orbit47@demo**. Show the three case IDs.
2. Explain **80 payment**, **90 website** and **5 of 6**. Open **Risk breakdown**.
3. Confirm one documented flag with a remark. Show the draft, then replay the monitored change to show why the prior approval no longer applies.

## Technical questions

**Where is the AI?** A small local multinomial Naive Bayes classifier uses a multilingual synthetic vocabulary. The activity view lists matched terms. A bounded controller calls the available local tools, checks outputs and stops on discrepancies. The answer panel retrieves structured facts using keywords. This build has no generative LLM or autonomous web agent. A validated local language model and a comparison against this baseline are future work.

**Why are there several percentages?** Payment weights are 25 for reuse, 20 for a different destination, 15 for an unverified QR beneficiary and 20 for urgency. The two remaining checks add no points. Website weights are 25 for guaranteed returns, 20 for related complaints, 10 for recent registration, 15 for a register match and 20 for elevated payment risk. Credentials add zero. The classification model has its own uncalibrated output. None of these is a measured fraud probability.

**What runs on Vercel?** Vercel hosts static assets and one read-only function that fetches the free [CERT Polska Warning List](https://cert.pl/lista-ostrzezen/). Every browser receives the same public list. Case details stay on the device. The browser processes inputs, builds the graph, runs OCR and generates files locally. Only interface preferences persist in local storage. Downloaded files remain on the operator's device. This Poland-focused feed cannot verify UPI details, social account ownership or Indian complaints. No live NCRP, bank, payment, law-enforcement or web-capture system is connected. Do not upload real data.

**How can I prove it accepts an unseen complaint?** In **Import complaints**, download the synthetic sample CSV, choose it and open the result. A new ID links through orbit47. No snapshot is invented for the new domain. Restore the sample cases before repeating the main walkthrough.

**Can it scale?** The separate Python engine accepts 100,000 transfers per case. The browser takes 2,000 additional complaints per session, up to 5 MiB per file. These are different workloads. Choose **Transactions** to open the separate tracker with the example already loaded. Avoid claiming a production throughput figure.

**How does the system handle changing evidence?** Replay compares a second prepared payment ID with the baseline. **Start checks** runs this same comparison every 30 seconds while the tab is open. The test has two prepared changes and records each once. A durable scheduler, fresh evidence, protected storage, authorised feeds and a signed audit history are required for an operational rollout.

**How reliable is OCR?** Five language datasets are bundled. The user selects English or an Indic language with English. The independent QR check helps expose transcription errors. Real-world accuracy, handwriting and noisy scans require evaluation. An exact text match still cannot establish ownership.

**What should we measure in a pilot?** Track median review time, precision and recall per indicator type and language, OCR character errors, incorrect links per case, evidence coverage and officer overrides. Start with blinded, labelled synthetic or approved cases and compare against manual review.

## Optional demonstrations

### Social media in one minute

1. Open [Social media](https://spectra-ai-investigations.vercel.app/#social-media) on `NCRP-26041`. Show the identical display names. Point out the extra underscore in `@northstar_desk` and the different website and payment destination. Under **Fake profile check**, the bio claims use since 2019 but the simulated account was created in 2026.
2. Choose **Screenshot analysis → Analyze screenshot**. Explain that the post is fictional and that the browser is actually reading the pixels. Expand **Extracted text and QR**. Compare `orbit47@demo` in the post and the QR payload. A match means the two visible payment instructions agree. Ownership remains unknown.
3. In **Linked complaints**, show how `NCRP-26029` shares the handle and `NCRP-26038` shares the payment ID. Choose **Compare extracted profile**. If OCR missed a character, correct it against the image and show how the result changes.
4. Switch to `NCRP-26008` for the matching Bookshop example. Explain that even matching records require independent verification.

The reference directory is fictional. No platform login, scraping or live account verification occurs. The tool gives investigators leads for review and cannot independently trigger a notice.

### Transaction tracking and notices

**Money trail, 45 seconds.** Open [Transactions](https://spectra-ai-investigations.vercel.app/ledger/) in the second tab. Keep ACC-2847 selected. Choose **Inflow Origin Sources Only** to see six deposits totalling ₹3,20,000. Restore **Bidirectional**, then select **Network graph**. Follow ACC-2847 → ACC-7721 → ACC-1029 → ACC-9904. Select the shared device. A shared fingerprint is a lead for review. The outgoing layers carry ₹3,04,000, ₹2,91,200 and ₹2,81,600. Gross movement of ₹11,96,800 includes the value at each layer. Do not describe that sum as a loss. Use ACC-3106 to show a cycle or ACC-3107 to show a distribution pattern.

**Optional JSON walkthrough.** Choose **Import CSV / JSON** in Transactions. Open **All transfers**, filter for **Linked to a complaint**, then open a transfer and select a complaint. Choose **Trace this account** and open **Network graph**. Under **Complaints**, select **Account only** to show how reports without a transfer reference are kept separate from money movement. Explain that flags were supplied by the dataset and that missing payment status leaves settlement unverified.

**Officer preview, 45 seconds.** Return to the original investigation tab. Choose **Notices → Review case** for Northstar. Confirm a supported observation, enter a remark and save. Open **Draft notice** for that row. Use the fictional details shortcut, change the officer name and inspect both pages. Recipient, subject, reference number, grounds, requested action and per-link remarks remain editable. If you add a third sample link it appears on page two. Choose **Print / Save PDF** to preserve the preview layout or **DOCX** for editing. Close the dialog and reopen the same draft without reloading to show how the session retains edits.

The review gate demonstrates a workflow. The public demonstration has no accounts, dispatch integration, official seal, signing key or operational authority. The template requires independent legal and procedural approval before any operational use.
