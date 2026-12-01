"""FastAPI backend — serves the Electron frontend via REST API."""

from __future__ import annotations

import os
import uuid
from dataclasses import asdict
from datetime import date, datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from dummy_data import generate_dummy_data
from excel import (
    DEFAULT_FILE,
    read_activities,
    read_commitments,
    read_deals,
    write_activities,
    write_commitments,
    write_deals,
    write_summary,
)
from extractor import extract_from_text, DEFAULT_PROVIDER
from models import (
    Activity,
    ActivityType,
    Commitment,
    CommitmentStatus,
    Deal,
    ExtractionResult,
    LedgerSummary,
    Notification,
    Stage,
    WhoType,
)

app = FastAPI(title="商談台帳 Agent", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parent.parent / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

# ---- Init: ensure dummy data exists ----


def _ensure_data() -> None:
    if not DEFAULT_FILE.exists():
        deals, commitments, activities = generate_dummy_data()
        write_deals(deals)
        write_commitments(commitments)
        write_activities(activities)
        _rebuild_summary()


def _rebuild_summary() -> None:
    deals = read_deals()
    commitments = read_commitments()
    notifications = _build_notifications(deals, commitments)
    summary = LedgerSummary(
        total_deals=len(deals),
        total_claimed_amount=sum(d.claimed_amount for d in deals),
        total_evidence_amount=sum(d.evidence_amount for d in deals),
        total_gap=sum(d.gap for d in deals),
        needs_review_count=sum(1 for d in deals if d.needs_review),
        stagnant_count=sum(1 for d in deals if d.stagnant),
        lost_candidate_count=sum(1 for d in deals if d.lost_candidate),
        notifications=notifications,
    )
    write_summary(summary)


def _build_notifications(deals: list[Deal], commitments: list[Commitment]) -> list[Notification]:
    notes: list[Notification] = []
    today = date.today()

    for d in deals:
        # Company deadline tomorrow
        if d.next_company_deadline:
            days_left = (d.next_company_deadline - today).days
            if days_left == 1:
                notes.append(Notification(
                    deal_id=d.deal_id, deal_name=d.deal_name,
                    notification_type="company_deadline_tomorrow",
                    message=f"自社の約束「{d.next_company_commitment}」の期限が明日です",
                ))

        # Customer deadline overdue
        if d.next_customer_deadline and d.next_customer_deadline < today:
            days_over = (today - d.next_customer_deadline).days
            notes.append(Notification(
                deal_id=d.deal_id, deal_name=d.deal_name,
                notification_type="customer_deadline_overdue",
                message=f"お客様の約束「{d.next_customer_commitment}」の期限を{days_over}日超過",
            ))

        # No commitments at all
        has_cust = any(c.deal_id == d.deal_id and c.who == WhoType.CUSTOMER for c in commitments)
        has_comp = any(c.deal_id == d.deal_id and c.who == WhoType.COMPANY for c in commitments)
        if not has_cust and not has_comp:
            notes.append(Notification(
                deal_id=d.deal_id, deal_name=d.deal_name,
                notification_type="no_commitments",
                message="どちらにも約束がありません",
            ))

        # Stagnant: customer deadline > 14 days overdue
        if d.next_customer_deadline and d.next_customer_deadline < today:
            if (today - d.next_customer_deadline).days > 14 and not d.stagnant:
                notes.append(Notification(
                    deal_id=d.deal_id, deal_name=d.deal_name,
                    notification_type="stagnant",
                    message=f"お客様の約束期限から{(today - d.next_customer_deadline).days}日経過。停滞の印を付けました",
                ))

        # Lost candidate
        if d.lost_candidate:
            notes.append(Notification(
                deal_id=d.deal_id, deal_name=d.deal_name,
                notification_type="lost_candidate",
                message="60日間反応がなく、失注候補です。確認してください",
            ))

    return notes


# Start up
_ensure_data()


# ---- Pydantic schemas ----


class DealResponse(BaseModel):
    deal_id: str
    customer_name: str
    deal_name: str
    sales_person: str
    amount: int
    expected_close_month: str
    claimed_stage: str
    evidence_stage: str | None = None
    evidence_quote: str = ""
    evidence_source: str = ""
    evidence_date: str | None = None
    claimed_amount: int = 0
    evidence_amount: int = 0
    gap: int = 0
    next_customer_commitment: str = ""
    next_customer_deadline: str | None = None
    next_company_commitment: str = ""
    next_company_deadline: str | None = None
    last_activity_date: str | None = None
    needs_review: bool = False
    stagnant: bool = False
    lost_candidate: bool = False

    @classmethod
    def from_deal(cls, d: Deal) -> DealResponse:
        return cls(
            deal_id=d.deal_id,
            customer_name=d.customer_name,
            deal_name=d.deal_name,
            sales_person=d.sales_person,
            amount=d.amount,
            expected_close_month=d.expected_close_month,
            claimed_stage=d.claimed_stage.label,
            evidence_stage=d.evidence_stage.label if d.evidence_stage else None,
            evidence_quote=d.evidence_quote,
            evidence_source=d.evidence_source,
            evidence_date=d.evidence_date.isoformat() if d.evidence_date else None,
            claimed_amount=d.claimed_amount,
            evidence_amount=d.evidence_amount,
            gap=d.gap,
            next_customer_commitment=d.next_customer_commitment,
            next_customer_deadline=d.next_customer_deadline.isoformat() if d.next_customer_deadline else None,
            next_company_commitment=d.next_company_commitment,
            next_company_deadline=d.next_company_deadline.isoformat() if d.next_company_deadline else None,
            last_activity_date=d.last_activity_date.isoformat() if d.last_activity_date else None,
            needs_review=d.needs_review,
            stagnant=d.stagnant,
            lost_candidate=d.lost_candidate,
        )


class CommitmentResponse(BaseModel):
    commitment_id: str
    deal_id: str
    who: str
    person: str
    content: str
    deadline: str | None = None
    status: str
    source: str
    quote: str


class ActivityResponse(BaseModel):
    activity_id: str
    deal_id: str
    timestamp: str
    activity_type: str
    content: str
    confidence: float


class SummaryResponse(BaseModel):
    total_deals: int
    total_claimed_amount: int
    total_evidence_amount: int
    total_gap: int
    needs_review_count: int
    stagnant_count: int
    lost_candidate_count: int
    notifications: list[dict[str, Any]]


class ActivityInput(BaseModel):
    deal_id: str
    activity_type: str  # email, オンライン商談, 音声レポート, 電話, ビジネスチャット
    content: str


class ReviewAction(BaseModel):
    deal_id: str
    action: str  # "approve" or "correct"
    new_stage: int | None = None  # if correcting
    new_evidence_quote: str | None = None


class ExtractionResponse(BaseModel):
    deal_id: str | None = None
    customer_commitments: list[dict[str, Any]]
    company_commitments: list[dict[str, Any]]
    customer_actions: list[str]
    suggested_stage: str | None = None
    suggested_stage_num: int | None = None
    evidence_quote: str = ""
    confidence: float = 0.0
    summary: str = ""


# ---- API Routes ----


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/deals")
def get_deals() -> list[DealResponse]:
    deals = read_deals()
    return [DealResponse.from_deal(d) for d in deals]


@app.get("/api/deals/{deal_id}")
def get_deal(deal_id: str) -> DealResponse:
    deals = read_deals()
    for d in deals:
        if d.deal_id == deal_id:
            return DealResponse.from_deal(d)
    raise HTTPException(status_code=404, detail=f"Deal {deal_id} not found")


@app.get("/api/commitments")
def get_commitments(deal_id: str | None = None) -> list[CommitmentResponse]:
    commitments = read_commitments()
    if deal_id:
        commitments = [c for c in commitments if c.deal_id == deal_id]
    return [
        CommitmentResponse(
            commitment_id=c.commitment_id,
            deal_id=c.deal_id,
            who=c.who.value,
            person=c.person,
            content=c.content,
            deadline=c.deadline.isoformat() if c.deadline else None,
            status=c.status.value,
            source=c.source,
            quote=c.quote,
        )
        for c in commitments
    ]


@app.get("/api/activities")
def get_activities(deal_id: str | None = None) -> list[ActivityResponse]:
    activities = read_activities()
    if deal_id:
        activities = [a for a in activities if a.deal_id == deal_id]
    return [
        ActivityResponse(
            activity_id=a.activity_id,
            deal_id=a.deal_id,
            timestamp=a.timestamp.isoformat() if a.timestamp else "",
            activity_type=a.activity_type.value,
            content=a.content,
            confidence=a.confidence,
        )
        for a in activities
    ]


@app.get("/api/summary")
def get_summary() -> SummaryResponse:
    deals = read_deals()
    commitments = read_commitments()
    notifications = _build_notifications(deals, commitments)
    return SummaryResponse(
        total_deals=len(deals),
        total_claimed_amount=sum(d.claimed_amount for d in deals),
        total_evidence_amount=sum(d.evidence_amount for d in deals),
        total_gap=sum(d.gap for d in deals),
        needs_review_count=sum(1 for d in deals if d.needs_review),
        stagnant_count=sum(1 for d in deals if d.stagnant),
        lost_candidate_count=sum(1 for d in deals if d.lost_candidate),
        notifications=[asdict(n) for n in notifications],
    )


@app.post("/api/activities/add")
def add_activity(input: ActivityInput) -> dict[str, Any]:
    """Add a new activity, run LLM extraction, and update the ledger."""
    # Create activity
    activity = Activity(
        activity_id=f"A-NEW-{uuid.uuid4().hex[:8]}",
        deal_id=input.deal_id,
        timestamp=datetime.now(),
        activity_type=ActivityType(input.activity_type),
        content=input.content,
        confidence=0.8,
    )

    # Save activity
    activities = read_activities()
    activities.append(activity)
    write_activities(activities)

    # Build deals context for extraction
    deals = read_deals()
    deals_context = "\n".join(
        f"- {d.deal_id}: {d.deal_name} ({d.customer_name})"
        for d in deals
    )

    # Run extraction
    result = extract_from_text(input.content, deals_context=deals_context)

    # If deal_id not in text, use the one provided
    if not result.deal_id:
        result.deal_id = input.deal_id

    # Update commitments
    if result.customer_commitments or result.company_commitments:
        commitments = read_commitments()
        for c in result.customer_commitments:
            c.commitment_id = f"C-EXT-{uuid.uuid4().hex[:8]}"
            c.deal_id = result.deal_id
            commitments.append(c)
        for c in result.company_commitments:
            c.commitment_id = f"C-EXT-{uuid.uuid4().hex[:8]}"
            c.deal_id = result.deal_id
            commitments.append(c)
        write_commitments(commitments)

    # Update deal evidence if stage found with good confidence
    if result.suggested_stage and result.confidence >= 0.5:
        for d in deals:
            if d.deal_id == result.deal_id:
                d.evidence_stage = result.suggested_stage
                d.evidence_quote = result.evidence_quote
                d.evidence_source = input.activity_type
                d.evidence_date = date.today()
                d.compute_amounts()
                # Check if claimed vs evidence mismatch
                if d.evidence_stage.value < d.claimed_stage.value:
                    d.needs_review = True
                break

    # Update last activity
    for d in deals:
        if d.deal_id == result.deal_id:
            d.last_activity_date = date.today()
            break

    write_deals(deals)
    _rebuild_summary()

    # Return updated state
    updated_deal = next((DealResponse.from_deal(d) for d in deals if d.deal_id == result.deal_id), None)
    return {
        "activity": ActivityResponse(
            activity_id=activity.activity_id,
            deal_id=activity.deal_id,
            timestamp=activity.timestamp.isoformat(),
            activity_type=activity.activity_type.value,
            content=activity.content,
            confidence=activity.confidence,
        ).model_dump(),
        "extraction": ExtractionResponse(
            deal_id=result.deal_id,
            customer_commitments=[asdict(c) for c in result.customer_commitments],
            company_commitments=[asdict(c) for c in result.company_commitments],
            customer_actions=result.customer_actions,
            suggested_stage=result.suggested_stage.label if result.suggested_stage else None,
            suggested_stage_num=result.suggested_stage.value if result.suggested_stage else None,
            evidence_quote=result.evidence_quote,
            confidence=result.confidence,
            summary=result.summary,
        ).model_dump(),
        "updated_deal": updated_deal.model_dump() if updated_deal else None,
    }

@app.post("/api/review")
def review_deal(action: ReviewAction) -> dict[str, Any]:
    """Approve or correct a deal's stage."""
    deals = read_deals()

    for d in deals:
        if d.deal_id == action.deal_id:
            if action.action == "approve":
                d.claimed_stage = d.evidence_stage or d.claimed_stage
                d.needs_review = False
            elif action.action == "correct" and action.new_stage:
                d.evidence_stage = Stage(action.new_stage)
                d.evidence_quote = action.new_evidence_quote or d.evidence_quote
                d.claimed_stage = Stage(action.new_stage)
                d.needs_review = False
            d.compute_amounts()
            break

    write_deals(deals)
    _rebuild_summary()

    updated = next((DealResponse.from_deal(d) for d in deals if d.deal_id == action.deal_id), None)
    return {"status": "ok", "updated_deal": updated.model_dump() if updated else None}


@app.post("/api/reset")
def reset_data() -> dict[str, str]:
    """Reset to fresh dummy data."""
    deals, commitments, activities = generate_dummy_data()
    write_deals(deals)
    write_commitments(commitments)
    write_activities(activities)
    _rebuild_summary()
    return {"status": "reset complete"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
