# SPECTRA AI transaction tracker

Open [the deployed tracker](https://spectra-ai-investigations.vercel.app/ledger/) or visit `/ledger/` on the local Vite server. Use only synthetic identifiers. The **Sample CSV** button downloads the 45 training transfers. Importing a file replaces the working dataset in this tab. **Reset** restores the samples.

## Tracking a transfer

1. Select **ACC-2847** or search for a specific account under **Accounts**.
2. Choose inflow, outbound or both directions. Set one to five layers and an optional minimum transfer amount. **Reconstruct Trail** returns to the timeline.
3. Open an account number for totals or choose **Trace this account** to change the starting point. Linked complaint records come from the current CSV only.
4. Select **Network graph** to inspect accounts, aggregated directed transfers and the sample shared-device connection. Zoom, fit, change layout or select an individual node.
5. **Export trail** downloads the complete filtered result, including layer and elapsed minutes. The separate [analysis JSON viewer](/frontend/README.md) still supports results from the Python graph service.

## Data contract

Use one time-zoned case per CSV, up to 32 MiB and 100,000 rows. Required headers are `transaction_id`, `sender_account_id`, `receiver_account_id`, `amount`, `channel`, `timestamp` and `status`. Optional columns are `currency` (INR default) and `complaint_id`. Use unique IDs, decimal rupee amounts with at most two fractional digits and ISO timestamps such as `2026-12-18T10:15:00+05:30`. Only completed rows enter the graph. For other currencies use the [Python module](../spectra/transaction_graph/README.md).

A bounded breadth-first search expands the first eligible layer per account and direction. Time must advance outward and move backward toward incoming sources. Each transaction ID contributes to gross movement once. Turnaround uses the closest time-compatible parent on the selected path. Temporal adjacency does not demonstrate ownership, intent or that the same funds moved between accounts. The timeline shows 20 rows per page. The graph limits the rendered view to 45 accounts and 85 transfer pairs. Full totals and CSV export use all matched transfers.

## Implementation

The money-trail controls, viewer, graph and type definitions adapt [Prasanna-ETH/alphacoders, revision fc0153c](https://github.com/Prasanna-ETH/alphacoders/tree/fc0153ce3726fc322e121fa221f44ce73ef7611b/frontend/src). The browser port follows its [trail service](https://github.com/Prasanna-ETH/alphacoders/blob/fc0153ce3726fc322e121fa221f44ce73ef7611b/backend/app/services/money_trail.py) and uses fresh synthetic fixtures with the reference routing patterns. It runs on Vite with session-local data, exact paise totals, directional time checks and offline graph rendering. It makes no requests to the original platform or to any financial system.
