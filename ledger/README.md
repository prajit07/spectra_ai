# SPECTRA AI transaction tracker

Open [the deployed tracker](https://spectra-ai-investigations.vercel.app/ledger/) or visit `/ledger/` on the local Vite server. Use only synthetic identifiers. The **Sample CSV** button downloads the 45 training transfers. Importing a file replaces the working dataset in this tab. **Reset** restores the samples.

## Tracking a transfer

1. Select **ACC-2847** or search for a specific account under **Accounts**.
2. Choose inflow, outbound or both directions. Set one to five layers and an optional minimum transfer amount. **Reconstruct Trail** returns to the timeline.
3. Open an account number for totals or choose **Trace this account** to change the starting point. Linked complaint records come from the current dataset.
4. Select **Network graph** to inspect accounts, aggregated directed transfers and the sample shared-device connection. Zoom, fit, change layout or select an individual node.
5. **Export trail** downloads the complete filtered result, including layer and elapsed minutes. The separate [analysis JSON viewer](/frontend/README.md) still supports results from the Python graph service.

## Import a JSON dataset

Choose **Import CSV / JSON** and open a single synthetic JSON file up to 128 MiB. The browser validates the file before replacing the current session. A failed import leaves the previous dataset available. Files stay in the tab and are discarded on reload.

| Collection | Format |
| --- | --- |
| `accounts` | Unique string `id` with optional `name` and `device`. Blank or null device values never create links. |
| `transactions` | Up to 100,000 rows. Provide `id`, `sender`, `receiver`, positive integer `amount_paise`, `channel` and a time-zoned ISO `timestamp`. The tracker reads `type`, `layering_stage`, `is_suspicious` and `just_below_threshold` when present. |
| `complaints` | Provide `id`, `account` and a `transfer` ID or null. A complaint must refer to an existing account. If a transfer is supplied the account must be one of its endpoints. Optional fields include `category`, `timestamp`, `amount_lost_inr`, `platform`, `victim_state`, `status` and `investigating_agency`. Use an empty array when there are no complaints. |

Amounts are summed in paise and displayed in rupees. A transfer of 12,345 paise displays as ₹123.45. Reported losses are already in rupees and are kept separate from gross movement. Transfers without a payment status are included as recorded with `UNSPECIFIED` status. Explicit statuses other than `COMPLETED` are excluded from the trail. Display times use IST and exports use UTC.

1. **All transfers** opens with the full eligible dataset. Search an identifier, name, device, channel or stage. Filter for source flags, near-threshold transfers or linked complaints. Source labels are supplied by the file and require independent verification.
2. Select a transfer ID to inspect the parties and all linked complaints. Multiple complaints never multiply the transfer amount. In **Complaints**, choose **Account only** to inspect reports without a transfer ID.
3. Choose **Trace sender**, **Trace recipient** or **Trace this account**. The selected direction, minimum amount and depth apply to the trail and graph. Shared devices appear when at least two visible accounts reference the same device.
4. **Export results** saves the filtered table as CSV. **Export trail** saves the current trace. Keep the original JSON for re-import to retain account, device and complaint relationships.

## CSV import

Use one time-zoned case per CSV, up to 32 MiB and 100,000 rows. Required headers are `transaction_id`, `sender_account_id`, `receiver_account_id`, `amount`, `channel`, `timestamp` and `status`. Optional columns are `currency` (INR default) and `complaint_id`. Use unique IDs, decimal rupee amounts with at most two fractional digits and ISO timestamps such as `2026-12-18T10:15:00+05:30`. Only completed rows enter the graph. For other currencies use the [Python module](../spectra/transaction_graph/README.md).

A bounded breadth-first search expands the first eligible layer per account and direction. Time must advance outward and move backward toward incoming sources. Each transaction ID contributes to gross movement once. Turnaround uses the closest time-compatible parent on the selected path. Temporal adjacency does not demonstrate ownership, intent or that the same funds moved between accounts. The timeline shows 20 rows per page. The graph limits the rendered view to 45 accounts and 85 transfer pairs. Full totals and CSV export use all matched transfers.

## Implementation

The money-trail controls, viewer, graph and type definitions adapt [Prasanna-ETH/alphacoders, revision fc0153c](https://github.com/Prasanna-ETH/alphacoders/tree/fc0153ce3726fc322e121fa221f44ce73ef7611b/frontend/src). The browser port follows its [trail service](https://github.com/Prasanna-ETH/alphacoders/blob/fc0153ce3726fc322e121fa221f44ce73ef7611b/backend/app/services/money_trail.py) and uses fresh synthetic fixtures with the reference routing patterns. It runs on Vite with session-local data, exact paise totals, directional time checks and offline graph rendering. It makes no requests to the original platform or to any financial system.
