"""Mountable stateless FastAPI router; authorization must be supplied by the host."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal, Any
from . import CaseData, TransactionGraph, Limits
from .models import MAX_TRANSACTIONS, MAX_INDICATORS

router = APIRouter(prefix="/transaction-graph", tags=["Transaction intelligence"])


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    case_id: str
    transactions: list[dict[str, Any]] = Field(default_factory=list, max_length=MAX_TRANSACTIONS)
    indicators: list[dict[str, Any]] = Field(default_factory=list, max_length=MAX_INDICATORS)
    account_id: str | None = None
    direction: Literal["inbound", "outbound"] = "outbound"
    depth: int = Field(default=4, ge=1, le=8)


@router.post("/analyze")
def analyze(request: AnalysisRequest):
    """For a trusted local host only; input must already be authorized and case-scoped."""
    try:
        graph = TransactionGraph(CaseData.from_dict({"case_id": request.case_id, "transactions": request.transactions,
                                                     "indicators": request.indicators}), limits=Limits(max_depth=request.depth))
        result = {"graph": graph.cytoscape(), "components": graph.components(), "circular_flow_candidates": graph.circular_flow_candidates(), "shared_indicators": graph.shared_indicators()}
        if request.account_id is not None:
            result["profile"] = graph.account_profile(request.account_id)
            result["trace"] = graph.trace(request.account_id, direction=request.direction)
        return result
    except (ValueError, TypeError):
        # Avoid reflecting sensitive record identifiers in HTTP errors.
        raise HTTPException(status_code=422, detail="Invalid case input or account not present in case") from None
