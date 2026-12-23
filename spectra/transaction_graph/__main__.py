"""Local JSON analysis CLI; writes to stdout for the calling investigator."""
import argparse
import json
import sys
from pathlib import Path
from . import CaseData, Limits, TransactionGraph


def main():
    parser = argparse.ArgumentParser(description="Analyze an authorized, case-scoped transaction JSON export.")
    parser.add_argument("input", type=Path)
    parser.add_argument("--account")
    parser.add_argument("--direction", choices=["outbound", "inbound"], default="outbound")
    parser.add_argument("--depth", type=int, default=4)
    parser.add_argument("--backend", choices=["python", "auto"], default="python")
    args = parser.parse_args()
    try:
        if args.input.stat().st_size > 128 * 1024 * 1024:
            raise ValueError("input exceeds 128 MiB")
        data = CaseData.from_dict(json.loads(args.input.read_text(encoding="utf-8-sig")))
        graph = TransactionGraph(data, backend=args.backend, limits=Limits(max_depth=args.depth))
        output = {"graph": graph.cytoscape(), "components": graph.components(), "circular_flow_candidates": graph.circular_flow_candidates(), "shared_indicators": graph.shared_indicators()}
        if args.account:
            output["profile"] = graph.account_profile(args.account)
            output["trace"] = graph.trace(args.account, direction=args.direction)
        json.dump(output, sys.stdout, indent=2)
        sys.stdout.write("\n")
    except (ValueError, TypeError, OSError, RuntimeError) as exc:
        parser.exit(2, f"Analysis failed: {type(exc).__name__}. Check the input contract and backend.\n")


if __name__ == "__main__":
    main()
