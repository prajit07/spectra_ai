"""Mountable stateless FastAPI router; authorization must be supplied by the host."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal, Any
from . import CaseData, TransactionGraph, Limits

router = APIRouter(prefix="/transaction-graph", tags=["Transaction intelligence"])


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    case_id: str
    transactions: list[dict[str, Any]] = Field(default_factory=list, max_length=50000)
    indicators: list[dict[str, Any]] = Field(default_factory=list, max_length=50000)
    account_id: str | None = None
    direction: Literal["inbound", "outbound"] = "outbound"
    depth: int = Field(default=4, ge=1, le=8)


@router.post("/analyze")
def analyze(request: AnalysisRequest):
    """For a trusted local host only; input must already be authorized and case-scoped."""
    try:
        graph = TransactionGraph(CaseData.from_dict(request.model_dump()), limits=Limits(max_depth=request.depth))
        result = {"graph": graph.cytoscape(), "components": graph.components(), "circular_flow_candidates": graph.circular_flow_candidates(), "shared_indicators": graph.shared_indicators()}
        if request.account_id is not None:
            result["profile"] = graph.account_profile(request.account_id)
            result["trace"] = graph.trace(request.account_id, direction=request.direction)
        return result
    except (ValueError, TypeError):
        # Avoid reflecting sensitive record identifiers in HTTP errors.
        raise HTTPException(status_code=422, detail="Invalid case input or account not present in case") from None
