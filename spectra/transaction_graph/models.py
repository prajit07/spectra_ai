"""Validated input contracts; money is stored as integer minor units."""
from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Mapping, Any

KINDS = frozenset({"complaint", "upi", "domain", "gateway", "device", "phone", "email", "ip", "certificate"})
CURRENCIES = {"INR": 2, "USD": 2, "EUR": 2, "GBP": 2, "JPY": 0}
MAX_TRANSACTIONS = 100_000
MAX_INDICATORS = 50_000


def identifier(value: Any, field: str) -> str:
    if not isinstance(value, str) or not value.strip() or len(value) > 256:
        raise ValueError(f"{field} must be a nonempty string of at most 256 characters")
    if any(ord(c) < 32 for c in value):
        raise ValueError(f"{field} contains control characters")
    return value.strip()


def timestamp(value: str, *, assume_utc: bool = False) -> datetime:
    if not isinstance(value, str):
        raise ValueError("timestamp must be an ISO-8601 string")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        if not assume_utc:
            raise ValueError("timestamp requires an explicit timezone")
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def minor_units(value: Any, currency: str) -> int:
    if currency not in CURRENCIES:
        raise ValueError("unsupported currency")
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or amount <= 0 or amount > Decimal("1000000000000"):
            raise ValueError("amount must be positive and finite, at most 10^12")
        units = amount * (10 ** CURRENCIES[currency])
        if units != units.to_integral_value():
            raise ValueError("amount has too many decimal places")
        return int(units)
    except InvalidOperation as exc:
        raise ValueError("invalid amount") from exc


@dataclass(frozen=True)
class Transaction:
    id: str
    sender: str
    receiver: str
    amount_minor: int
    currency: str
    timestamp: datetime
    channel: str
    status: str
    source_ref: str

    @classmethod
    def from_record(cls, row: Mapping[str, Any], *, assume_utc: bool = False, default_currency: str | None = None) -> Transaction:
        currency = identifier(row.get("currency") or default_currency, "currency").upper()
        return cls(
            identifier(row.get("transaction_id"), "transaction_id"),
            identifier(row.get("sender_account_id"), "sender_account_id"),
            identifier(row.get("receiver_account_id"), "receiver_account_id"),
            minor_units(row.get("amount"), currency),
            currency,
            timestamp(row.get("timestamp"), assume_utc=assume_utc),
            identifier(row.get("channel") or "UNKNOWN", "channel").upper(),
            identifier(row.get("status"), "status").upper(),
            identifier(row.get("source_ref"), "source_ref"),
        )


@dataclass(frozen=True)
class Indicator:
    account_id: str
    kind: str
    value: str
    source_ref: str

    @classmethod
    def from_record(cls, row: Mapping[str, Any]) -> Indicator:
        kind = identifier(row.get("kind"), "kind").lower()
        if kind not in KINDS:
            raise ValueError(f"unsupported indicator kind: {kind}")
        value = identifier(row.get("value"), "value")
        if kind in {"domain", "upi", "email"}:
            value = value.lower()
        if kind == "domain":
            value = value.rstrip(".")
            if not value or "/" in value or ":" in value:
                raise ValueError("domain must be a hostname, not a URL")
        return cls(identifier(row.get("account_id"), "account_id"), kind, value,
                   identifier(row.get("source_ref"), "source_ref"))


@dataclass(frozen=True)
class CaseData:
    case_id: str
    transactions: tuple[Transaction, ...]
    indicators: tuple[Indicator, ...]
    account_ids: tuple[str, ...] = ()

    def __post_init__(self):
        if len(self.transactions) > MAX_TRANSACTIONS:
            raise ValueError("case transaction limit exceeded")
        if len(self.indicators) > MAX_INDICATORS:
            raise ValueError("case indicator limit exceeded")

    @classmethod
    def from_dict(cls, payload: Mapping[str, Any], *, max_records: int = MAX_TRANSACTIONS,
                  max_indicators: int = MAX_INDICATORS) -> CaseData:
        if not isinstance(payload, Mapping):
            raise ValueError("case input must be an object")
        if "accounts" in payload and "complaints" in payload:
            from .dataset import read_dataset
            return read_dataset(payload, max_records=max_records, max_indicators=max_indicators)
        case_id = identifier(payload.get("case_id"), "case_id")
        transactions = payload.get("transactions", [])
        indicators = payload.get("indicators", [])
        if not isinstance(transactions, list) or not isinstance(indicators, list):
            raise ValueError("transactions and indicators must be lists")
        if len(transactions) > min(max_records, MAX_TRANSACTIONS):
            raise ValueError("case transaction limit exceeded")
        if len(indicators) > min(max_indicators, MAX_INDICATORS):
            raise ValueError("case indicator limit exceeded")
        if any(not isinstance(r, Mapping) for records in (transactions, indicators) for r in records):
            raise ValueError("each record must be an object")
        by_id: dict[str, Transaction] = {}
        for row in transactions:
            tx = Transaction.from_record(row)
            if tx.id in by_id and by_id[tx.id] != tx:
                raise ValueError(f"conflicting transaction ID: {tx.id}")
            by_id[tx.id] = tx
        return cls(case_id, tuple(by_id.values()), tuple(dict.fromkeys(Indicator.from_record(r) for r in indicators)))


def read_transaction_csv(path: str | Path, *, source_ref: str, currency: str, assume_utc: bool = False,
                   max_records: int = MAX_TRANSACTIONS) -> tuple[Transaction, ...]:
    """Read authorized transaction CSV records using the normalized input contract."""
    source_ref = identifier(source_ref, "source_ref")
    by_id: dict[str, Transaction] = {}
    with open(path, newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        for line, row in enumerate(reader, 2):
            if line - 1 > min(max_records, MAX_TRANSACTIONS):
                raise ValueError("CSV record limit exceeded")
            row["source_ref"] = source_ref
            try:
                tx = Transaction.from_record(row, assume_utc=assume_utc, default_currency=currency)
                if tx.id in by_id and by_id[tx.id] != tx:
                    raise ValueError("conflicting transaction ID")
                by_id[tx.id] = tx
            except (ValueError, TypeError) as exc:
                raise ValueError(f"CSV line {line}: {exc}") from exc
    return tuple(by_id.values())
