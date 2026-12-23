"""Import a JSON account ledger without assigning settlement status to reported transfers."""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Mapping

from .models import (CaseData, Indicator, Transaction, MAX_INDICATORS, MAX_TRANSACTIONS,
                     identifier, timestamp)


@dataclass(frozen=True)
class DatasetTransfer(Transaction):
    status_supplied: bool
    complaint_ids: tuple[str, ...]
    payment_type: str | None
    layering_stage: str | None
    is_suspicious: bool | None
    just_below_threshold: bool | None

    def source_fields(self) -> dict:
        return {"status": self.status, "channel": self.channel,
                "complaint_ids": list(self.complaint_ids), "payment_type": self.payment_type,
                "layering_stage": self.layering_stage, "is_suspicious": self.is_suspicious,
                "just_below_threshold": self.just_below_threshold}


def _flag(row, key):
    value = row.get(key)
    if value is not None and not isinstance(value, bool):
        raise ValueError(f"expected a boolean for {key}")
    return value


def _text(row, key):
    value = row.get(key)
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    return identifier(value, key)


def _collection(payload, key, limit):
    rows = payload.get(key)
    if not isinstance(rows, list) or len(rows) > limit:
        raise ValueError(f"expected up to {limit} {key}")
    unique = {}
    for row in rows:
        if not isinstance(row, Mapping):
            raise ValueError(f"invalid {key} record")
        item_id = identifier(row.get("id"), "id")
        if item_id in unique:
            raise ValueError(f"duplicate ID in {key}")
        unique[item_id] = row
    return unique


def read_dataset(payload: Mapping[str, Any], *, max_records=MAX_TRANSACTIONS,
                 max_indicators=MAX_INDICATORS) -> CaseData:
    """Map device and complaint references to indicators. Do not export account names."""
    case_id = _text(payload, "case_id") or _text(payload, "name") or "Imported dataset"
    rows = _collection(payload, "transactions", min(max_records, MAX_TRANSACTIONS))
    if not rows:
        raise ValueError("expected at least one transfer")
    accounts = _collection(payload, "accounts", 2 * MAX_TRANSACTIONS)
    limit = min(max_indicators, MAX_INDICATORS)
    complaints = _collection(payload, "complaints", limit)
    indicators = []
    for account, record in accounts.items():
        device = _text(record, "device")
        if device:
            indicators.append(Indicator(account, "device", device, "account:" + account))
    if len(indicators) + len(complaints) > limit:
        raise ValueError("case indicator limit exceeded")

    links = defaultdict(list)
    for ref, record in complaints.items():
        account = identifier(record.get("account"), "account")
        if account not in accounts:
            raise ValueError("unknown complaint account")
        if record.get("transfer") is not None:
            transfer = identifier(record["transfer"], "transfer")
            row = rows.get(transfer)
            if row is None or account not in (_text(row, "sender"), _text(row, "receiver")):
                raise ValueError("invalid complaint transfer reference")
            links[transfer].append(ref)
        indicators.append(Indicator(account, "complaint", ref, "complaint:" + ref))

    transactions = []
    for ref, row in rows.items():
        sender = identifier(row.get("sender"), "sender")
        receiver = identifier(row.get("receiver"), "receiver")
        if sender not in accounts or receiver not in accounts:
            raise ValueError("unknown transfer account")
        paise = row.get("amount_paise")
        if type(paise) is not int or not 0 < paise <= 2**53 - 1 or row.get("currency", "INR") != "INR":
            raise ValueError("expected a positive integer INR amount in paise")
        status = _text(row, "status")
        transactions.append(DatasetTransfer(
            id=ref, sender=sender, receiver=receiver, amount_minor=paise, currency="INR",
            timestamp=timestamp(row.get("timestamp")), channel=identifier(row.get("channel"), "channel"),
            status=status.upper() if status else "UNSPECIFIED", status_supplied=status is not None,
            source_ref="transaction:" + ref, complaint_ids=tuple(links.get(ref, ())),
            payment_type=_text(row, "type"), layering_stage=_text(row, "layering_stage"),
            is_suspicious=_flag(row, "is_suspicious"), just_below_threshold=_flag(row, "just_below_threshold")))
    return CaseData(case_id, tuple(transactions), tuple(indicators), tuple(accounts))
