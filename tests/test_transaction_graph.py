import json
import tempfile
import unittest
from pathlib import Path
from importlib.util import find_spec

from spectra.transaction_graph import CaseData, TransactionGraph, Limits, read_transaction_csv
from spectra.transaction_graph.models import minor_units, MAX_TRANSACTIONS, MAX_INDICATORS


def tx(id, sender, receiver, minute, amount="100.00", currency="INR", status="COMPLETED"):
    return {"transaction_id":id, "sender_account_id":sender, "receiver_account_id":receiver,
            "amount":amount, "currency":currency, "timestamp":f"2026-01-01T10:{minute:02}:00Z",
            "channel":"UPI", "status":status, "source_ref":"synthetic-"+id}


def graph(records=(), indicators=(), **kwargs):
    data = CaseData.from_dict({"case_id":"SYNTHETIC", "transactions":list(records), "indicators":list(indicators)})
    return TransactionGraph(data, **kwargs)


def dataset_fixture():
    return {
        "name": "Training",
        "accounts": [{"id": "A", "device": "D1"}, {"id": "B", "device": "D1"},
                     {"id": "C", "device": None}, {"id": "D", "device": None}],
        "transactions": [
            {"id": "X", "sender": "A", "receiver": "B", "amount_paise": 12345,
             "timestamp": "2026-01-01T05:31:00+05:30", "channel": "UPI", "is_suspicious": True,
             "layering_stage": "Placement", "type": "P2P", "just_below_threshold": True},
            {"id": "Y", "sender": "B", "receiver": "C", "amount_paise": 100,
             "timestamp": "2026-01-01T00:05:00Z", "channel": "IMPS", "status": "FAILED"}],
        "complaints": [{"id": "C1", "account": "A", "transfer": "X"},
                       {"id": "C2", "account": "B", "transfer": "X"},
                       {"id": "C3", "account": "B", "transfer": None}]
    }


class DatasetTests(unittest.TestCase):
    def test_direct_import(self):
        g = TransactionGraph(CaseData.from_dict(dataset_fixture()))
        self.assertEqual(g.accounts, ["A", "B", "C", "D"])
        self.assertEqual(len(g.shared_indicators()), 1)
        self.assertEqual(g.account_profile("B")["complaint_ids"], ["C2", "C3"])
        self.assertEqual(g.trace("A")["unique_transfer_totals_minor"], {"INR": 12345})
        result = g.cytoscape()
        self.assertEqual(result["summary"]["completed_transfers"], 0)
        self.assertEqual(result["summary"]["unspecified_transfers"], 1)
        self.assertEqual(result["summary"]["excluded_noncompleted"], 1)
        edges = [e["data"] for e in result["elements"] if e["data"]["type"] == "transfer"]
        self.assertEqual(len(edges), 1)
        self.assertEqual(edges[0]["complaint_ids"], ["C1", "C2"])
        self.assertTrue(edges[0]["is_suspicious"])
        self.assertEqual(edges[0]["status"], "UNSPECIFIED")
        self.assertEqual(len(graph([tx("X", "A", "B", 0, status="UNSPECIFIED")]).transactions), 0)

    def test_invalid_dataset(self):
        for key, field, value in [("transactions", "amount_paise", 0.1), ("transactions", "sender", "unknown"),
                                  ("transactions", "id", "Y"), ("complaints", "transfer", "unknown"),
                                  ("complaints", "account", "C"), ("transactions", "is_suspicious", 1)]:
            data = dataset_fixture()
            data[key][0][field] = value
            with self.assertRaises(ValueError):
                CaseData.from_dict(data)
        with self.assertRaises(ValueError):
            CaseData.from_dict(dataset_fixture(), max_indicators=4)

    @unittest.skipUnless(find_spec("fastapi") and find_spec("httpx"), "optional API dependencies not installed")
    def test_dataset_api(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from spectra.transaction_graph.api import router
        app = FastAPI()
        app.include_router(router)
        with TestClient(app) as client:
            payload = dict(dataset_fixture(), account_id="A")
            result = client.post("/transaction-graph/analyze", json=payload)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()["trace"]["unique_transfer_totals_minor"], {"INR": 12345})


class TransactionTests(unittest.TestCase):
    def test_exact_money(self):
        self.assertEqual(minor_units("0.10", "INR"), 10)
        for bad in ["0", "-1", "NaN", "Infinity", "1.001", "1e999"]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                minor_units(bad, "INR")

    def test_timezone_required(self):
        row = tx("1", "A", "B", 0)
        row["timestamp"] = "2026-01-01T10:00:00"
        with self.assertRaises(ValueError): graph([row])

    def test_duplicate_identical(self):
        row = tx("1", "A", "B", 0)
        self.assertEqual(len(graph([row,row]).transactions), 1)

    def test_conflicting_duplicate(self):
        with self.assertRaises(ValueError):
            graph([tx("1","A","B",0),tx("1","A","C",0)])

    def test_excluded_status(self):
        g = graph([tx("1","A","B",0),tx("2","B","C",1,status="FAILED")])
        self.assertEqual(g.cytoscape()["summary"]["excluded_noncompleted"], 1)
        self.assertEqual(g.components(), [["A","B"],["C"]])

    def test_chronology_and_currency(self):
        g = graph([tx("1","A","B",4),tx("2","B","C",1),tx("3","B","D",8),
                   tx("4","B","E",9,currency="USD"),tx("5","B","F",4)])
        paths = g.trace("A")["paths"]
        self.assertEqual([[t["transaction_id"] for t in p] for p in paths], [["1"],["1","3"]])

    def test_inbound_chronological_order(self):
        g = graph([tx("1","A","B",1),tx("2","B","C",5)])
        self.assertIn(["1","2"],[[t["transaction_id"] for t in p] for p in g.trace("C",direction="inbound")["paths"]])

    def test_cycle_candidates(self):
        g = graph([tx("1","A","B",0),tx("2","B","A",1),tx("3","C","D",2)],backend="python")
        self.assertEqual(g.circular_flow_candidates(), [["A","B"]])
        self.assertEqual(len(g.trace("A")["paths"]), 1)

    def test_limit(self):
        g = graph([tx("1","A","B",0),tx("2","A","C",1)],limits=Limits(max_paths=1))
        result = g.trace("A")
        self.assertTrue(result["truncated"])
        self.assertEqual(len(result["paths"]), 1)

    def test_currency_separate_totals(self):
        g = graph([tx("1","A","B",0),tx("2","A","C",1,currency="USD")])
        self.assertEqual(g.trace("A")["unique_transfer_totals_minor"], {"INR":10000,"USD":10000})

    def test_rapid_forward_only(self):
        g = graph([tx("1","A","B",5),tx("2","B","C",1),tx("3","B","D",7)])
        p = g.account_profile("B")
        self.assertEqual(p["rapid_receipt_count"],1)
        self.assertEqual(p["rapid_pairs"][0]["next_transfer"],"3")
        self.assertEqual(p["fan_out"],2)

    def test_shared_association_distinct(self):
        rows = [{"account_id":a,"kind":"domain","value":"DEMO.INVALID","source_ref":a} for a in ["A","B"]]
        g=graph([],rows)
        self.assertEqual(g.shared_indicators()[0]["accounts"],["A","B"])
        self.assertEqual(g.components(),[["A"],["B"]])
        self.assertEqual(g.cytoscape()["summary"]["edges"],2)

    def test_case_isolation(self):
        a,b=graph([tx("1","A","B",0)]),graph([tx("1","C","D",0)])
        self.assertNotIn("A",b.accounts)
        self.assertNotIn("C",a.accounts)

    def test_csv_adapter(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"transactions.csv"
            path.write_text("transaction_id,sender_account_id,receiver_account_id,amount,timestamp,channel,status\n"
                            "DEMO-1,A,B,1.25,2026-01-01T10:00:00,UPI,COMPLETED\n")
            with self.assertRaises(ValueError): read_transaction_csv(path,source_ref="demo",currency="INR")
            values=read_transaction_csv(path,source_ref="demo",currency="INR",assume_utc=True)
            self.assertEqual(values[0].amount_minor,125)

    def test_empty_and_unknown(self):
        g=graph()
        self.assertEqual(g.components(),[])
        with self.assertRaises(ValueError):g.trace("UNKNOWN")

    def test_converging_paths_do_not_double_count(self):
        g=graph([tx("1","A","B",0),tx("2","A","C",1),tx("3","B","D",2),
                 tx("4","C","D",3),tx("5","D","E",4)])
        self.assertEqual(g.trace("A")["unique_transfer_totals_minor"]["INR"],50000)

    def test_python_is_only_backend(self):
        rows = [tx("1","A","B",0), tx("2","B","A",1)]
        default = graph(rows)
        explicit = graph(rows, backend="python")
        self.assertEqual(default.backend, "python")
        self.assertEqual(default.components(), explicit.components())
        self.assertEqual(default.circular_flow_candidates(), [["A","B"]])
        self.assertEqual(graph(rows, backend="auto").backend, "python")
        with self.assertRaises(ValueError):
            graph(rows, backend="unsupported")

    def test_100000_transactions_with_indicators(self):
        # Long chain exercises the iterative graph routines, not recursion.
        records = [tx(str(i), f"A{i}", f"A{i+1}", i % 60) for i in range(MAX_TRANSACTIONS)]
        indicators = [{"account_id":"A0", "kind":"complaint", "value":"DEMO-1", "source_ref":"synthetic"}]
        g = graph(records, indicators)
        self.assertEqual(len(g.transactions), 100000)
        self.assertEqual(len(g.components()[0]), 100001)
        self.assertEqual(g.circular_flow_candidates(), [])
        summary = g.cytoscape()["summary"]
        self.assertEqual(summary["completed_transfers"], 100000)
        self.assertEqual(summary["edges"], 100001)
        self.assertEqual(summary["nodes"], 100002)
        self.assertEqual(g.account_profile("A0")["outbound_count"], 1)
        with self.assertRaisesRegex(ValueError, "transaction limit"):
            graph(records + [records[0]], indicators)

    def test_100000_csv_rows_and_over_limit(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "large.csv"
            with path.open("w", encoding="utf-8") as file:
                file.write("transaction_id,sender_account_id,receiver_account_id,amount,timestamp,channel,status\n")
                for i in range(MAX_TRANSACTIONS):
                    file.write(f"T{i},A,B,1.00,2026-01-01T10:00:00Z,UPI,COMPLETED\n")
            self.assertEqual(len(read_transaction_csv(path, source_ref="synthetic", currency="INR")), 100000)
            with path.open("a", encoding="utf-8") as file:
                file.write("EXTRA,A,B,1.00,2026-01-01T10:00:00Z,UPI,COMPLETED\n")
            with self.assertRaisesRegex(ValueError, "CSV record limit"):
                read_transaction_csv(path, source_ref="synthetic", currency="INR")

    def test_separate_indicator_limit(self):
        row = {"account_id": "A", "kind": "complaint", "value": "DEMO", "source_ref": "synthetic"}
        with self.assertRaisesRegex(ValueError, "indicator limit"):
            graph([], [row] * (MAX_INDICATORS + 1))

    @unittest.skipUnless(find_spec("fastapi"), "optional API dependency not installed")
    def test_api_100000_transaction_validation(self):
        from pydantic import ValidationError
        from spectra.transaction_graph.api import AnalysisRequest
        row = tx("1", "A", "B", 0)
        request = AnalysisRequest(case_id="SYNTHETIC", transactions=[row] * MAX_TRANSACTIONS)
        self.assertEqual(len(request.transactions), 100000)
        with self.assertRaises(ValidationError):
            AnalysisRequest(case_id="SYNTHETIC", transactions=[row] * (MAX_TRANSACTIONS + 1))

    @unittest.skipUnless(find_spec("fastapi") and find_spec("httpx"),"optional API dependencies not installed")
    def test_api(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from spectra.transaction_graph.api import router
        app=FastAPI()
        app.include_router(router)
        with TestClient(app) as client:
            payload=json.loads(Path("examples/synthetic_case.json").read_text())
            payload["account_id"]="DEMO-A"
            r=client.post("/transaction-graph/analyze",json=payload)
            self.assertEqual(r.status_code,200)
            self.assertEqual(len(r.json()["trace"]["paths"]),3)
            payload["account_id"]="not-in-case"
            self.assertEqual(client.post("/transaction-graph/analyze",json=payload).status_code,422)


if __name__ == "__main__":
    unittest.main()
