# SPECTRA AI — Transaction Graph Module

A standalone, case-scoped transaction intelligence component derived from the functional requirements of [MuleX / AlphaCoders](https://github.com/Prasanna-ETH/alphacoders). The upstream project uses NetworkX, SQLAlchemy and Cytoscape; this module is a new implementation, not a copied upstream backend. Its input adapter understands the upstream transaction-export fields. No upstream license was found during review, so no upstream source, datasets, assets or model weights are redistributed.

## Run locally

From the repository root, with Python 3.11+:

    python -m spectra.transaction_graph examples/synthetic_case.json --account DEMO-A --backend python
    python -m unittest discover -s tests -v

For accelerated connected-component and strongly-connected-component analysis:

    python -m pip install -e '.[graph]'
    python -m spectra.transaction_graph examples/synthetic_case.json --account DEMO-A --backend igraph

For optional API tests:

    python -m pip install -e '.[api,test]'
    python -m unittest discover -s tests -v

The CLI is operational using only the standard library; igraph is optional. Backend auto-selection prefers igraph if present. The Python fallback and API were exercised with synthetic records. The igraph parity test requires the optional dependency.

## Input contract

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

### MuleX export bridge

Export an explicitly authorized subset of MuleX transactions to CSV using its existing field names. The original MuleX Transaction ORM exposes transaction_id, sender_account_id, receiver_account_id, amount, channel, timestamp and status. Supply the missing currency and source reference explicitly:

    from spectra.transaction_graph import CaseData, Indicator, TransactionGraph, read_mulex_csv

    transfers = read_mulex_csv(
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

Map MuleX Complaint.linked_account_id + complaint_id to a complaint indicator; UPI.account_id + vpa_handle to an authorized UPI indicator; authorized account/device or phone relationships to device/phone indicators. Include source references. Map confirmed joined account identifiers using the same stable pseudonyms used by transactions. Do not ingest customer names, national IDs, addresses or balances unnecessarily.

## Analysis outputs

- Directed transfer multigraph preserving parallel edges and exact monetary values.
- Weak components of completed transfers and strongly connected groups (structural cycle candidates).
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

The module consumes supplied data; it cannot derive transactions from a webpage or validate actual beneficiary ownership. It does not yet implement durable graph persistence, production identity resolution, transaction-level fund allocation, AML model training, or the full SPECTRA AI evidence vault. The default analysis is bounded and deterministic; the maximum input record count is 50,000 and paths are bounded by explicit limits. No benchmark or production accuracy claim is made.
