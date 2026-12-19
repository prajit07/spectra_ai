"""Directed, case-local transaction graph and explainable investigative leads."""
from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import timedelta
import hashlib

from .models import CaseData, Transaction


@dataclass(frozen=True)
class Limits:
    max_depth: int = 5
    max_paths: int = 200
    max_expansions: int = 10000
    rapid_minutes: int = 30

    def __post_init__(self):
        if not (1 <= self.max_depth <= 8 and 1 <= self.max_paths <= 1000
                and 1 <= self.max_expansions <= 100000 and 1 <= self.rapid_minutes <= 1440):
            raise ValueError("invalid graph analysis limits")


def tx_record(t: Transaction) -> dict:
    return {"transaction_id": t.id, "source": t.sender, "target": t.receiver,
            "amount_minor": t.amount_minor, "currency": t.currency, "timestamp": t.timestamp.isoformat(),
            "channel": t.channel, "status": t.status, "source_ref": t.source_ref}


def node_id(kind: str, value: str) -> str:
    return f"{kind}:{value}"


class TransactionGraph:
    """One graph per authorized case; no global mutable state or external requests."""

    def __init__(self, data: CaseData, *, backend: str = "auto", limits: Limits | None = None):
        if backend not in {"auto", "igraph", "python"}:
            raise ValueError("backend must be auto, igraph or python")
        self.data, self.limits = data, limits or Limits()
        self.transactions = tuple(sorted((t for t in data.transactions if t.status == "COMPLETED"),
                                         key=lambda t: (t.timestamp, t.id)))
        self.accounts = sorted({a for t in data.transactions for a in (t.sender, t.receiver)}
                               | {i.account_id for i in data.indicators})
        self.outgoing: dict[str, list[Transaction]] = defaultdict(list)
        self.incoming: dict[str, list[Transaction]] = defaultdict(list)
        for t in self.transactions:
            self.outgoing[t.sender].append(t)
            self.incoming[t.receiver].append(t)
        self.backend = "python"
        self._ig = None
        if backend != "python":
            try:
                import igraph as ig
            except ImportError:
                if backend == "igraph":
                    raise RuntimeError("install the igraph optional dependency") from None
            else:
                index = {name: i for i, name in enumerate(self.accounts)}
                self._ig = ig.Graph(n=len(index), edges=[(index[t.sender], index[t.receiver]) for t in self.transactions], directed=True)
                self._ig.vs["name"] = self.accounts
                self.backend = "igraph"

    def components(self) -> list[list[str]]:
        """Weakly connected components of completed money transfers only."""
        if self._ig is not None:
            groups = [[self.accounts[i] for i in group] for group in self._ig.connected_components(mode="weak")]
        else:
            visited, groups = set(), []
            for root in self.accounts:
                if root in visited:
                    continue
                group, queue = [], deque([root])
                visited.add(root)
                while queue:
                    a = queue.popleft()
                    group.append(a)
                    for b in [t.receiver for t in self.outgoing[a]] + [t.sender for t in self.incoming[a]]:
                        if b not in visited:
                            visited.add(b)
                            queue.append(b)
                groups.append(group)
        return sorted((sorted(g) for g in groups), key=lambda g: (-len(g), g))

    def circular_flow_candidates(self) -> list[list[str]]:
        """Strongly connected account groups: structural cycles, not proof of circular money flow."""
        if self._ig is not None:
            groups = [[self.accounts[i] for i in g] for g in self._ig.connected_components(mode="strong")]
        else:
            # Iterative two-pass SCC algorithm avoids Python recursion limits.
            visited, finished = set(), []
            for root in self.accounts:
                if root in visited:
                    continue
                visited.add(root)
                stack = [(root, iter(self.outgoing[root]))]
                while stack:
                    node, edges = stack[-1]
                    tx = next(edges, None)
                    if tx is None:
                        finished.append(node)
                        stack.pop()
                    elif tx.receiver not in visited:
                        visited.add(tx.receiver)
                        stack.append((tx.receiver, iter(self.outgoing[tx.receiver])))
            visited, groups = set(), []
            for root in reversed(finished):
                if root in visited:
                    continue
                group, stack = [], [root]
                visited.add(root)
                while stack:
                    node = stack.pop()
                    group.append(node)
                    for tx in self.incoming[node]:
                        if tx.sender not in visited:
                            visited.add(tx.sender)
                            stack.append(tx.sender)
                groups.append(group)
        self_loops = {t.sender for t in self.transactions if t.sender == t.receiver}
        return sorted((sorted(g) for g in groups if len(g) > 1 or g[0] in self_loops),
                      key=lambda g: (-len(g), g))

    def trace(self, root: str, *, direction: str = "outbound") -> dict:
        """Bounded time-ordered candidate paths; no claim that the same funds traversed each hop."""
        if root not in self.accounts:
            raise ValueError("unknown account in case")
        if direction not in {"inbound", "outbound"}:
            raise ValueError("direction must be inbound or outbound")
        outward = direction == "outbound"
        adjacency = self.outgoing if outward else self.incoming
        stack = [(root, (), frozenset({root}))]
        paths, expansions, truncated = [], 0, False
        while stack:
            account, path, visited = stack.pop()
            if len(path) == self.limits.max_depth:
                continue
            previous = path[-1] if path else None
            candidates = adjacency[account] if outward else reversed(adjacency[account])
            for tx in candidates:
                expansions += 1
                if expansions > self.limits.max_expansions or len(paths) >= self.limits.max_paths:
                    truncated = True
                    break
                other = tx.receiver if outward else tx.sender
                if other in visited:
                    continue
                if previous is not None:
                    if tx.currency != previous.currency:
                        continue
                    if outward and tx.timestamp <= previous.timestamp:
                        continue
                    if not outward and tx.timestamp >= previous.timestamp:
                        continue
                next_path = path + (tx,)
                chronological = next_path if outward else tuple(reversed(next_path))
                paths.append([tx_record(t) for t in chronological])
                if len(next_path) < self.limits.max_depth:
                    stack.append((other, next_path, visited | {other}))
            if truncated:
                break
        unique = {t["transaction_id"]: t for path in paths for t in path}
        amounts: dict[str, int] = defaultdict(int)
        for t in unique.values():
            amounts[t["currency"]] += t["amount_minor"]
        return {"case_id": self.data.case_id, "account_id": root, "direction": direction, "paths": paths,
                "unique_transfer_totals_minor": dict(amounts), "truncated": truncated,
                "note": "Candidate chronological paths, not proof of fund allocation. Totals count distinct transfers, not recovered funds."}

    def shared_indicators(self) -> list[dict]:
        groups = defaultdict(lambda: defaultdict(set))
        for item in self.data.indicators:
            groups[item.kind, item.value][item.account_id].add(item.source_ref)
        return [{"kind": kind, "value": value, "accounts": sorted(accounts),
                 "sources": {a: sorted(refs) for a, refs in sorted(accounts.items())},
                 "review": "pending", "note": "Shared identifier is a lead, not proof of common ownership."}
                for (kind, value), accounts in sorted(groups.items()) if len(accounts) > 1]

    def account_profile(self, account: str) -> dict:
        if account not in self.accounts:
            raise ValueError("unknown account in case")
        incoming, outgoing = self.incoming[account], self.outgoing[account]
        volumes = defaultdict(lambda: {"inbound_minor": 0, "outbound_minor": 0})
        for t in incoming:
            volumes[t.currency]["inbound_minor"] += t.amount_minor
        for t in outgoing:
            volumes[t.currency]["outbound_minor"] += t.amount_minor
        # Match each receipt to the next later same-currency outgoing transfer.
        from bisect import bisect_right
        outgoing_by_currency = defaultdict(list)
        for t in outgoing:
            outgoing_by_currency[t.currency].append(t)
        times = {c: [t.timestamp for t in txs] for c, txs in outgoing_by_currency.items()}
        rapid = []
        for receipt in incoming:
            candidates = outgoing_by_currency[receipt.currency]
            position = bisect_right(times.get(receipt.currency, []), receipt.timestamp)
            if position < len(candidates):
                transfer = candidates[position]
                if transfer.timestamp - receipt.timestamp <= timedelta(minutes=self.limits.rapid_minutes):
                    rapid.append({"receipt": receipt.id, "next_transfer": transfer.id,
                                  "source_refs": [receipt.source_ref, transfer.source_ref]})
        reported = sorted({i.value for i in self.data.indicators if i.account_id == account and i.kind == "complaint"})
        return {"account_id": account, "volumes": dict(volumes), "fan_in": len({t.sender for t in incoming}),
                "fan_out": len({t.receiver for t in outgoing}), "inbound_count": len(incoming),
                "outbound_count": len(outgoing), "rapid_receipt_count": len(rapid),
                "rapid_receipt_ratio": len(rapid) / len(incoming) if incoming else None,
                "rapid_pairs": rapid, "complaint_ids": reported, "review": "pending",
                "note": "Timing and volume features are observations, not fraud determinations."}

    def cytoscape(self) -> dict:
        """Namespaced graph elements: transaction and association edges remain distinct."""
        nodes = {node_id("account", a): {"id": node_id("account", a), "label": a, "type": "account"}
                 for a in self.accounts}
        edges = []
        for tx in self.transactions:
            edges.append({"id": node_id("transfer", tx.id), "source": node_id("account", tx.sender),
                          "target": node_id("account", tx.receiver), "type": "transfer",
                          "amount_minor": tx.amount_minor, "currency": tx.currency,
                          "timestamp": tx.timestamp.isoformat(), "source_ref": tx.source_ref})
        for item in sorted(self.data.indicators, key=lambda i: (i.kind, i.value, i.account_id, i.source_ref)):
            target = node_id(item.kind, item.value)
            nodes[target] = {"id": target, "label": item.value, "type": item.kind}
            token = hashlib.sha256(repr(item).encode()).hexdigest()
            edges.append({"id": node_id("association", token), "source": node_id("account", item.account_id),
                          "target": target, "type": "association", "source_ref": item.source_ref})
        return {"case_id": self.data.case_id, "elements": [{"data": n} for n in nodes.values()] + [{"data": e} for e in edges],
                "summary": {"nodes": len(nodes), "edges": len(edges), "completed_transfers": len(self.transactions),
                            "excluded_noncompleted": len(self.data.transactions) - len(self.transactions), "backend": self.backend}}
