"""Data models for the sales negotiation ledger."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
from enum import Enum
from typing import Any

# ---- Stages ----


class Stage(Enum):
    PROBLEM_RECOGNITION = 1    # 課題確認
    EVALUATION_SETUP = 2       # 検討体制確認
    PROPOSAL_EVALUATION = 3    # 提案・評価
    QUOTE_APPROVAL = 4         # 見積・稟議
    CONTRACT_PROCESSING = 5    # 契約手続き
    CLOSED_WON = 6             # 受注
    CLOSED_LOST = 7            # 失注

    @property
    def label(self) -> str:
        labels = {
            1: "課題確認",
            2: "検討体制確認",
            3: "提案・評価",
            4: "見積・稟議",
            5: "契約手続き",
            6: "受注",
            7: "失注",
        }
        return labels[self.value]

    @property
    def probability(self) -> float:
        probs = {1: 0.10, 2: 0.20, 3: 0.40, 4: 0.60, 5: 0.80, 6: 1.00, 7: 0.00}
        return probs[self.value]


class ActivityType(Enum):
    EMAIL = "email"
    ONLINE_MEETING = "オンライン商談"
    VOICE_REPORT = "音声レポート"
    PHONE = "電話"
    BUSINESS_CHAT = "ビジネスチャット"


class CommitmentStatus(Enum):
    PENDING = "未完了"
    DONE = "完了"
    OVERDUE = "期限超過"


class WhoType(Enum):
    CUSTOMER = "お客様"
    COMPANY = "自社"


# ---- Core records ----


@dataclass
class Commitment:
    commitment_id: str
    deal_id: str
    who: WhoType
    person: str
    content: str
    deadline: date | None
    status: CommitmentStatus = CommitmentStatus.PENDING
    source: str = ""
    quote: str = ""


@dataclass
class Activity:
    activity_id: str
    deal_id: str
    timestamp: datetime
    activity_type: ActivityType
    content: str
    confidence: float = 0.8  # 0-1


@dataclass
class Deal:
    deal_id: str
    customer_name: str
    deal_name: str
    sales_person: str
    amount: int  # 万円
    expected_close_month: str  # "2026-04"
    claimed_stage: Stage  # 営業が申告したステージ
    # AI-extracted fields
    evidence_stage: Stage | None = None
    evidence_quote: str = ""
    evidence_source: str = ""
    evidence_date: date | None = None
    # Computed
    claimed_amount: int = 0
    evidence_amount: int = 0
    gap: int = 0
    # Commitments
    next_customer_commitment: str = ""
    next_customer_deadline: date | None = None
    next_company_commitment: str = ""
    next_company_deadline: date | None = None
    # Flags
    last_activity_date: date | None = None
    needs_review: bool = False
    stagnant: bool = False
    lost_candidate: bool = False

    def compute_amounts(self) -> None:
        self.claimed_amount = int(self.amount * self.claimed_stage.probability)
        if self.evidence_stage:
            self.evidence_amount = int(self.amount * self.evidence_stage.probability)
        self.gap = self.claimed_amount - self.evidence_amount


# ---- Extraction results ----


@dataclass
class ExtractionResult:
    deal_id: str | None  # None if can't determine
    customer_commitments: list[Commitment] = field(default_factory=list)
    company_commitments: list[Commitment] = field(default_factory=list)
    customer_actions: list[str] = field(default_factory=list)
    suggested_stage: Stage | None = None
    evidence_quote: str = ""
    confidence: float = 0.5
    summary: str = ""


@dataclass
class LedgerSummary:
    total_deals: int
    total_claimed_amount: int
    total_evidence_amount: int
    total_gap: int
    needs_review_count: int
    stagnant_count: int
    lost_candidate_count: int
    notifications: list[Notification] = field(default_factory=list)


@dataclass
class Notification:
    deal_id: str
    deal_name: str
    notification_type: str  # "company_deadline_tomorrow" | "customer_deadline_overdue" | "no_commitments" | "stagnant" | "lost_candidate"
    message: str
