"""Excel I/O — read/write the 3-sheet negotiation ledger."""

from __future__ import annotations

import os
from dataclasses import asdict
from datetime import date, datetime
from pathlib import Path
from typing import Any

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side, numbers
from openpyxl.utils import get_column_letter

from models import (
    Activity,
    ActivityType,
    Commitment,
    CommitmentStatus,
    Deal,
    LedgerSummary,
    Notification,
    Stage,
    WhoType,
)

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parent.parent / "data"))
DEFAULT_FILE = DATA_DIR / "deal_ledger.xlsx"

# ---- Styles ----

HEADER_FILL = PatternFill(start_color="001F2937", end_color="001F2937", fill_type="solid")
HEADER_FONT = Font(name="Segoe UI", bold=True, color="00FFFFFF", size=11)
CELL_FONT = Font(name="Segoe UI", size=11)
WARN_FILL = PatternFill(start_color="00FEF2F2", end_color="00FEF2F2", fill_type="solid")  # red tint
WARN_FONT = Font(name="Segoe UI", size=11, color="00DC2626", bold=True)
LINK_FILL = PatternFill(start_color="00EFF6FF", end_color="00EFF6FF", fill_type="solid")  # blue tint
THIN_BORDER = Border(
    left=Side(style="thin", color="00D1D5DB"),
    right=Side(style="thin", color="00D1D5DB"),
    top=Side(style="thin", color="00D1D5DB"),
    bottom=Side(style="thin", color="00D1D5DB"),
)
YEN_FMT = '#,##0"万円"'
DATE_FMT = "YYYY-MM-DD"
PCT_FMT = "0%"


def _style_header(ws, headers: list[str], row: int = 1) -> None:
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=row, column=col, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER


def _style_cell(ws, row: int, col: int, value: Any, fmt: str | None = None, warn: bool = False) -> None:
    cell = ws.cell(row=row, column=col, value=value)
    cell.font = WARN_FONT if warn else CELL_FONT
    cell.fill = WARN_FILL if warn else PatternFill()
    cell.border = THIN_BORDER
    cell.alignment = Alignment(vertical="center", wrap_text=True)
    if fmt:
        cell.number_format = fmt


def _auto_width(ws, min_width: int = 8, max_width: int = 40) -> None:
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = min_width
        for cell in col:
            if cell.value:
                lines = str(cell.value).split("\n")
                longest = max(len(line) for line in lines)
                max_len = max(max_len, min(longest * 1.2, max_width))
        ws.column_dimensions[col_letter].width = max_len


# ---- Read ----


def read_deals(filepath: Path | None = None) -> list[Deal]:
    """Read all deals from the 商談台帳 sheet."""
    path = filepath or DEFAULT_FILE
    if not path.exists():
        return []

    wb = openpyxl.load_workbook(path, data_only=True)
    if "商談台帳" not in wb.sheetnames:
        return []

    ws = wb["商談台帳"]
    deals: list[Deal] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[0]:
            continue
        (
            deal_id, customer_name, deal_name, sales_person, amount,
            expected_close, claimed_stage, evidence_stage, evidence_quote,
            evidence_source, evidence_date, claimed_amount, evidence_amount,
            gap, cust_commit, cust_deadline, comp_commit, comp_deadline,
            last_activity, needs_review, stagnant, lost_candidate,
        ) = row

        deal = Deal(
            deal_id=str(deal_id),
            customer_name=str(customer_name or ""),
            deal_name=str(deal_name or ""),
            sales_person=str(sales_person or ""),
            amount=int(amount or 0),
            expected_close_month=str(expected_close or ""),
            claimed_stage=Stage(int(claimed_stage)) if claimed_stage else Stage.PROBLEM_RECOGNITION,
            evidence_stage=Stage(int(evidence_stage)) if evidence_stage else None,
            evidence_quote=str(evidence_quote or ""),
            evidence_source=str(evidence_source or ""),
            evidence_date=_parse_date(evidence_date),
            claimed_amount=int(claimed_amount or 0),
            evidence_amount=int(evidence_amount or 0),
            gap=int(gap or 0),
            next_customer_commitment=str(cust_commit or ""),
            next_customer_deadline=_parse_date(cust_deadline),
            next_company_commitment=str(comp_commit or ""),
            next_company_deadline=_parse_date(comp_deadline),
            last_activity_date=_parse_date(last_activity),
            needs_review=bool(needs_review),
            stagnant=bool(stagnant),
            lost_candidate=bool(lost_candidate),
        )
        deal.compute_amounts()
        deals.append(deal)

    wb.close()
    return deals


def read_commitments(filepath: Path | None = None) -> list[Commitment]:
    """Read all commitments from the 約束 sheet."""
    path = filepath or DEFAULT_FILE
    if not path.exists():
        return []

    wb = openpyxl.load_workbook(path, data_only=True)
    if "約束" not in wb.sheetnames:
        wb.close()
        return []

    ws = wb["約束"]
    commitments: list[Commitment] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[0]:
            continue
        cid, did, who, person, content, deadline, status, source, quote = row
        commitments.append(Commitment(
            commitment_id=str(cid),
            deal_id=str(did),
            who=WhoType(who) if who else WhoType.CUSTOMER,
            person=str(person or ""),
            content=str(content or ""),
            deadline=_parse_date(deadline),
            status=CommitmentStatus(status) if status else CommitmentStatus.PENDING,
            source=str(source or ""),
            quote=str(quote or ""),
        ))

    wb.close()
    return commitments


def read_activities(filepath: Path | None = None) -> list[Activity]:
    """Read all activities from the 活動ログ sheet."""
    path = filepath or DEFAULT_FILE
    if not path.exists():
        return []

    wb = openpyxl.load_workbook(path, data_only=True)
    if "活動ログ" not in wb.sheetnames:
        wb.close()
        return []

    ws = wb["活動ログ"]
    activities: list[Activity] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[0]:
            continue
        aid, did, ts, atype, content, conf = row
        activities.append(Activity(
            activity_id=str(aid),
            deal_id=str(did),
            timestamp=_parse_datetime(ts),
            activity_type=ActivityType(atype) if atype else ActivityType.EMAIL,
            content=str(content or ""),
            confidence=float(conf or 0.8),
        ))

    wb.close()
    return activities


# ---- Write ----


DEAL_HEADERS = [
    "商談ID", "顧客名", "商談名", "担当営業", "金額(万円)",
    "受注予定月", "申告ステージ", "根拠ステージ", "根拠の原文",
    "出典", "根拠の日付", "申告額(万円)", "根拠のある額(万円)",
    "差(万円)", "お客様の次の約束", "お客様の期限",
    "自社の次の約束", "自社の期限", "最終活動日",
    "確認待ち", "停滞", "失注候補",
]

COMMITMENT_HEADERS = [
    "約束ID", "商談ID", "誰が", "担当者名",
    "内容", "期限", "状態", "出典", "原文",
]

ACTIVITY_HEADERS = [
    "ログID", "商談ID", "日時", "種別",
    "本文", "紐づけの自信",
]


def write_deals(deals: list[Deal], filepath: Path | None = None) -> None:
    path = filepath or DEFAULT_FILE
    wb = _load_or_create(path)

    if "商談台帳" in wb.sheetnames:
        del wb["商談台帳"]
    ws = wb.create_sheet("商談台帳", 0)

    _style_header(ws, DEAL_HEADERS)

    for i, d in enumerate(deals):
        r = i + 2
        claimed_stage_val = d.claimed_stage.value
        evidence_stage_val = d.evidence_stage.value if d.evidence_stage else None
        # Color rows where claimed > evidence
        is_overclaimed = (
            d.evidence_stage is not None
            and d.claimed_stage.value < 7
            and d.evidence_stage.value < d.claimed_stage.value
        )

        values = [
            d.deal_id, d.customer_name, d.deal_name, d.sales_person, d.amount,
            d.expected_close_month, d.claimed_stage.value, d.evidence_stage.value if d.evidence_stage else "",
            d.evidence_quote, d.evidence_source,
            d.evidence_date.isoformat() if d.evidence_date else "",
            d.claimed_amount, d.evidence_amount, d.gap,
            d.next_customer_commitment,
            d.next_customer_deadline.isoformat() if d.next_customer_deadline else "",
            d.next_company_commitment,
            d.next_company_deadline.isoformat() if d.next_company_deadline else "",
            d.last_activity_date.isoformat() if d.last_activity_date else "",
            "是" if d.needs_review else "",
            "是" if d.stagnant else "",
            "是" if d.lost_candidate else "",
        ]

        for col, val in enumerate(values, 1):
            _style_cell(ws, r, col, val, warn=is_overclaimed)

    _auto_width(ws)
    wb.save(path)
    wb.close()


def write_commitments(commitments: list[Commitment], filepath: Path | None = None) -> None:
    path = filepath or DEFAULT_FILE
    wb = _load_or_create(path)

    if "約束" in wb.sheetnames:
        del wb["約束"]
    ws = wb.create_sheet("約束")

    _style_header(ws, COMMITMENT_HEADERS)

    for i, c in enumerate(commitments):
        r = i + 2
        values = [
            c.commitment_id, c.deal_id, c.who.value, c.person,
            c.content, c.deadline.isoformat() if c.deadline else "",
            c.status.value, c.source, c.quote,
        ]
        for col, val in enumerate(values, 1):
            _style_cell(ws, r, col, val, warn=(c.status == CommitmentStatus.OVERDUE))

    _auto_width(ws)
    wb.save(path)
    wb.close()


def write_activities(activities: list[Activity], filepath: Path | None = None) -> None:
    path = filepath or DEFAULT_FILE
    wb = _load_or_create(path)

    if "活動ログ" in wb.sheetnames:
        del wb["活動ログ"]
    ws = wb.create_sheet("活動ログ")

    _style_header(ws, ACTIVITY_HEADERS)

    for i, a in enumerate(activities):
        r = i + 2
        values = [
            a.activity_id, a.deal_id,
            a.timestamp.isoformat() if a.timestamp else "",
            a.activity_type.value, a.content, a.confidence,
        ]
        warn = a.confidence < 0.6
        for col, val in enumerate(values, 1):
            _style_cell(ws, r, col, val, warn=warn)

    _auto_width(ws)
    wb.save(path)
    wb.close()


def write_summary(summary: LedgerSummary, filepath: Path | None = None) -> None:
    path = filepath or DEFAULT_FILE
    wb = _load_or_create(path)

    if "概要" in wb.sheetnames:
        del wb["概要"]
    ws = wb.create_sheet("概要")

    _style_header(ws, ["項目", "値"])

    items = [
        ("商談数", summary.total_deals),
        ("申告額合計(万円)", summary.total_claimed_amount),
        ("根拠のある額合計(万円)", summary.total_evidence_amount),
        ("乖離(万円)", summary.total_gap),
        ("確認待ち件数", summary.needs_review_count),
        ("停滞件数", summary.stagnant_count),
        ("失注候補件数", summary.lost_candidate_count),
    ]
    for i, (label, value) in enumerate(items, 2):
        _style_cell(ws, i, 1, label)
        _style_cell(ws, i, 2, value)

    if summary.notifications:
        start_row = len(items) + 3
        _style_header(ws, ["通知種別", "商談", "内容"], start_row)
        for j, n in enumerate(summary.notifications):
            r = start_row + 1 + j
            _style_cell(ws, r, 1, n.notification_type)
            _style_cell(ws, r, 2, n.deal_name)
            _style_cell(ws, r, 3, n.message, warn=True)

    _auto_width(ws)
    wb.save(path)
    wb.close()


# ---- Helpers ----


def _load_or_create(path: Path) -> openpyxl.Workbook:
    if path.exists():
        return openpyxl.load_workbook(path)
    wb = openpyxl.Workbook()
    # Remove default sheet
    if "Sheet" in wb.sheetnames:
        del wb["Sheet"]
    return wb


def _parse_date(val: Any) -> date | None:
    if val is None:
        return None
    if isinstance(val, date):
        return val
    if isinstance(val, datetime):
        return val.date()
    s = str(val).strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _parse_datetime(val: Any) -> datetime | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val
    if isinstance(val, date):
        return datetime.combine(val, datetime.min.time())
    s = str(val).strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None
