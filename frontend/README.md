# SPECTRA AI investigator interface

A local, dependency-free browser workspace for reviewing transaction graph analysis output and configuring language, appearance, and accessibility preferences.

## Open the workspace

From the repository root on Windows:

    py -m http.server 8080 --bind 127.0.0.1 --directory frontend

On Linux/macOS, use python3 in place of py. Open http://127.0.0.1:8080 in your browser. The server serves only the frontend folder. No external APIs, CDN, fonts, tracking, or network calls are needed.

**Import analysis JSON** also accepts a raw synthetic file with `accounts`, `transactions` and `complaints`. The read-only viewer shows transfers and shared identifiers. Use the [transaction tracker](../ledger/README.md) to inspect individual complaints, source flags and time-ordered trails.

Choose **Load synthetic example** to explore the demonstration. To view your own authorized analysis, first generate the graph result:

    py -m spectra.transaction_graph examples/synthetic_case.json --account DEMO-A > analysis.json

In Windows PowerShell, use **cmd.exe** for this redirection or save output with UTF-8 encoding. The interface expects UTF-8 JSON. Select **Import analysis JSON** in the browser and choose the generated file. The ledger displays 25 rows per page and supports filtering by account or transaction ID rather than rendering all transactions at once. The backend supports 100,000 transaction rows per case. A synthetic result is bundled; no real complaint or payment information is included.

## Interface preferences

- English, தமிழ் (Tamil), हिन्दी (Hindi), తెలుగు (Telugu), മലയാളം (Malayalam).
- Light, dark and system appearance.
- Text scaling from 100% to 200%, increased reading spacing.
- Reading magnifier with 150%, 200%, 250% and 300% enlarged text. Hover on text, tab to a labelled control, or select text to display it in the reading panel. Close the panel using its keyboard-accessible button.
- High-contrast palettes, enhanced focus outlines, reduced motion and underlined links.
- Native semantic controls, labels, table headers, keyboard skip link, status announcements, responsive layout and reset.

The interface language changes visible controls and messages, document language and number formatting. Case data, transaction identifiers, source references and evidence content are intentionally not translated or modified. The five UI translations are draft translations and should receive native-speaker review before operational deployment.

Only display preferences are saved in localStorage. Imported analysis data is held in the browser session, not uploaded or persisted by this frontend. Clearing a case drops the application's references; it is not a secure OS-level erasure. The reading magnifier enlarges text within the interface, not the operating-system desktop or raster evidence. Use the OS magnifier and assistive technologies for full-screen magnification.

## Testing

Logic tests require Node.js but no package installation:

    node tests/ui_unit.cjs

For browser smoke testing, install Playwright, install its Chromium browser, run the local HTTP server on port 8080, and set SPECTRA_UI_URL to http://127.0.0.1:8080 before running:

    python -m pip install playwright
    python -m playwright install chromium
    python tests/ui_smoke.py

The smoke script defaults to port 8765; use the environment variable when the server uses another port. On Windows CMD, enter set SPECTRA_UI_URL=http://127.0.0.1:8080. Browser integration and assistive-technology testing must be completed before claiming accessibility conformance. The dependency-free logic test does not certify visual layout, contrast ratios, translations, or screen-reader compatibility.

## Scope

This is a transaction analysis review interface with local preferences, not the full SPECTRA AI investigation application. It imports existing graph results instead of executing a backend investigation or writing to an evidence vault. Production authentication, case access enforcement, role-specific permissions, and all other modules remain integration work.
