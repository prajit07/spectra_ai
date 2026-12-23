# SPECTRA AI — Transaction Graph Module

A standalone, case-scoped transaction intelligence component for SPECTRA AI. This independently implemented Python graph engine accepts authorized transaction exports and supports evidence-linked analysis. No third-party source code, datasets, assets or model weights are redistributed.

## Run locally

From the repository root, with Python 3.11+:

    python -m spectra.transaction_graph examples/synthetic_case.json --account DEMO-A --backend python
    python -m unittest discover -s tests -v

For optional API tests:

    python -m pip install -e '.[api,test]'
    python -m unittest discover -s tests -v

The transaction graph engine and CLI use only the Python standard library. The API is optional. The explicit CLI option --backend python remains supported; auto is a compatibility alias for the same engine.

## Import a JSON account ledger

For the [three-collection JSON format](../../ledger/README.md#import-a-json-dataset), pass the original synthetic file to the same CLI or pass its object to `CaseData.from_dict` or the local analysis route. The CLI accepts a UTF-8 BOM.

    python -m spectra.transaction_graph dataset.json > analysis.json

Each `amount_paise` is already in INR minor units. For these files, the graph includes records without a status as `UNSPECIFIED` and counts them separately in `unspecified_transfers`. Settlement remains unverified. Explicit non-completed statuses are excluded. Each transfer retains all matching complaint IDs, the payment type and source labels. Each complaint creates an account association, including those with a null transfer. The graph uses only account IDs, nonempty device identifiers and complaint IDs for these associations. The separate 50,000-indicator limit applies to device and complaint associations combined. The browser tracker provides the detailed complaint view.

## Normalized input contract

Each request represents exactly one authorized case, using opaque or pseudonymized account IDs, explicit time zones, currency and provenance. Source references should identify locally preserved evidence records rather than embed personally identifiable data.

| Transaction field | Meaning |
|---|---|
| transaction_id | Unique stable transfer ID within case |
| sender_account_id / receiver_account_id | Opaque source and destination account IDs |
| amount | Exact decimal string; converted to integer minor units |
| currency | INR, USD, EUR, GBP or JPY |
| timestamp | ISO 8601 with timezone |
| channel / status | Channel and status; only COMPLETED enters financial edges |
| source_ref | Evidence/provenance identifier |

The indicators array accepts account_id, kind, value and source_ref. Supported kinds: complaint, upi, domain, gateway, device, phone, email, ip, certificate. These create association edges, never transfer edges. Unverified values are not assumed to represent an account holder.

### Transaction CSV ingestion

Export an explicitly authorized subset of transactions to CSV with transaction_id, sender_account_id, receiver_account_id, amount, channel, timestamp and status. Supply currency and source reference explicitly:

    from spectra.transaction_graph import CaseData, Indicator, TransactionGraph, read_transaction_csv

    transfers = read_transaction_csv(
        "authorized_export.csv",
        source_ref="approved-export-evidence-001",
        currency="INR",
        assume_utc=False,
    )
    links = (
        Indicator.from_record({
            "account_id": "DEMO-A",
            "kind": "complaint",
            "value": "DEMO-COMPLAINT",
            "source_ref": "approved-complaint-reference",
        }),
    )
    graph = TransactionGraph(CaseData("AUTHORIZED-CASE-ID", transfers, links))
    result = graph.trace("DEMO-A")

Only use assume_utc=True when the data steward has confirmed naïve timestamps are UTC. For other source timezones, convert to explicit ISO timestamps before import. For multiple currencies, include a currency column rather than applying a default indiscriminately.

Map complaint linked_account_id and complaint_id to a complaint indicator; map UPI account_id and vpa_handle to an authorized UPI indicator; authorized account/device or phone relationships to device/phone indicators. Include source references. Map confirmed joined account identifiers using the same stable pseudonyms used by transactions. Do not ingest customer names, national IDs, addresses or balances unnecessarily.

## Capacity

The included regression suite covers exactly 100,000 transactions, 100,001 accounts in a connected chain, a separate indicator record, CSV boundary handling and API input validation. Large graph outputs can be expensive to render; the frontend should request or display selected subgraphs rather than draw every edge at once.

## Analysis outputs

- Directed transfer multigraph preserving parallel edges and exact monetary values.
- Weak components of eligible transfers and strongly connected groups (structural cycle candidates).
- Bounded, strictly chronological same-currency candidate paths in either direction.
- Per-account fan-in, fan-out, receipt and transfer counts, currency volumes, complaint links, and rapid receipt-to-next-transfer timing features.
- Shared-indicator groups with distinct evidence references per account.
- Cytoscape-compatible nodes and edges with namespaces and provenance.
- API and CLI outputs for agent orchestration and officer review.

A chronological path is not a validated chain of custody for the same funds. Structural cycles are not confirmed circular money flows. Rapid pairs may reuse an outgoing transfer and are timing signals, not reconciled matches. Aggregate distinct transfer amounts may count money at multiple hops, and must not be presented as stolen or recovered amount. Unknown, failed and incomplete transactions are excluded from financial edges. Associations and flags remain pending review.

## Integrate with the SPECTRA AI backend

The package is a pure-Python case-scoped service that can be called directly by a local agent tool. The optional FastAPI router exposes POST /transaction-graph/analyze and returns graph, components, circular_flow_candidates, shared_indicators and optional account profile/trace. It does not start a web service automatically.

    from fastapi import FastAPI, Depends
    from spectra.transaction_graph.api import router

    app = FastAPI()
    # Mount with the host application's verified case-scoped authorization dependency.
    # app.include_router(router, prefix="/api", dependencies=[Depends(require_case_access)])

The router is not an authorization boundary. Before using real records, a host must authenticate users, authorize the specific case, limit request bytes/concurrency, redact logs, encrypt storage, apply retention policy, verify source evidence and audit access. Bind development services to loopback only; use synthetic data for demos. No scraping, payment initiation, external lookup or enforcement is performed.

## Known limits

The module consumes supplied data; it cannot derive transactions from a webpage or validate actual beneficiary ownership. It does not yet implement durable graph persistence, production identity resolution, transaction-level fund allocation, AML model training, or the full SPECTRA AI evidence vault. The analysis is bounded and deterministic. Each case accepts up to **100,000 transaction input rows** and separately up to **50,000 indicator rows** (before deduplication). Larger inputs are rejected rather than silently truncated. The JSON CLI has a 128 MiB input file limit; API hosts must configure request size, concurrency and memory limits appropriate to their deployment. Path exploration remains separately bounded by the configured depth, path and expansion limits. Synthetic capacity tests are not production throughput or accuracy guarantees.
