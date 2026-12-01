"""Generate dummy data matching the spec: 10 deals, 30-50 activities, commitments."""

from __future__ import annotations

import random
import uuid
from datetime import date, datetime, timedelta

from models import (
    Activity,
    ActivityType,
    Commitment,
    CommitmentStatus,
    Deal,
    Stage,
    WhoType,
)

random.seed(42)

# Sales person
SALES_PERSON = "吉野 賢治"

# 10 deals
DEAL_DEFS = [
    # (customer, deal_name, amount_wan, expected_close, claimed_stage, evidence_stage, stagnant, lost_candidate)
    # 3 matching
    ("株式会社テクノフューチャー", "ERP基幹システム刷新", 5000, "2026-06", Stage.CLOSED_WON, Stage.CLOSED_WON, False, False),
    ("メディカルシステムズ株式会社", "電子カレテ管理システム", 3000, "2026-04", Stage.CLOSED_WON, Stage.CLOSED_WON, False, False),
    ("株式会社ロジネクスト", "倉庫WMSリプレイス", 2000, "2026-05", Stage.CLOSED_WON, Stage.CLOSED_WON, False, False),
    # 4 overclaimed (claimed > evidence)
    ("株式会社データストリーム", "BIダッシュボード構築", 8000, "2026-07", Stage.QUOTE_APPROVAL, Stage.PROPOSAL_EVALUATION, False, False),
    ("山田製薬株式会社", "製造実行システム更新", 12000, "2026-09", Stage.PROPOSAL_EVALUATION, Stage.EVALUATION_SETUP, False, False),
    ("株式会社スマートリテール", "POSデータ連携基盤", 4500, "2026-06", Stage.CONTRACT_PROCESSING, Stage.QUOTE_APPROVAL, False, False),
    ("株式会社セキュアネット", "セキュリティ監視サビース", 3500, "2026-08", Stage.EVALUATION_SETUP, Stage.PROBLEM_RECOGNITION, False, False),
    # 2 stagnant
    ("株式会社フューチャーエッジ", "AI予測発注システム", 6000, "2026-10", Stage.PROPOSAL_EVALUATION, Stage.PROPOSAL_EVALUATION, True, False),
    ("株式会社グリーンエネジー", "EMSエネルギ-管理", 4000, "2026-07", Stage.EVALUATION_SETUP, Stage.EVALUATION_SETUP, True, False),
    # 1 lost candidate
    ("株式会社ネクストウェーブ", "クラウド移行支援", 7000, "2026-05", Stage.PROBLEM_RECOGNITION, Stage.PROBLEM_RECOGNITION, False, True),
]

# Evidence quotes for each stage
EVIDENCE_QUOTES = {
    Stage.PROBLEM_RECOGNITION: "「月末の集計に3日かかっていて、ミスも多い」と営業推進部長が述べた",
    Stage.EVALUATION_SETUP: "「4月導入で、部長も次回同席します」とお客様が言った",
    Stage.PROPOSAL_EVALUATION: "「来週金曜までに社内で試します」と約束した",
    Stage.QUOTE_APPROVAL: "「今月の稟議に上げます」と言った",
    Stage.CONTRACT_PROCESSING: "「法務で契約書を確認中です」と連絡があった",
    Stage.CLOSED_WON: "注文書をメールで受領した",
    Stage.CLOSED_LOST: "「今期は見送ります」と明言した",
}

# Sample activities
SAMPLE_ACTIVITIES = [
    ("メール：次回打合せの日程調整", ActivityType.EMAIL),
    ("メール：提案書の送付", ActivityType.EMAIL),
    ("オンライン商談：課題のヒアリング", ActivityType.ONLINE_MEETING),
    ("オンライン商談：デモの実施", ActivityType.ONLINE_MEETING),
    ("音声レポート：お客様が社内試用の結果を連絡。来月の稟議に諮る予定", ActivityType.VOICE_REPORT),
    ("音声レポート：見積の確認。法務へ展開の予定", ActivityType.VOICE_REPORT),
    ("電話：契約条件の確認", ActivityType.PHONE),
    ("電話：納期の打合せ", ActivityType.PHONE),
    ("ビジネスチャット：技術質疑への回答", ActivityType.BUSINESS_CHAT),
    ("ビジネスチャット：スケジユール確認", ActivityType.BUSINESS_CHAT),
    ("メール：注文書の送付", ActivityType.EMAIL),
    ("オンライン商談：キックオフ", ActivityType.ONLINE_MEETING),
    ("メール：見積書の送付", ActivityType.EMAIL),
    ("音声レポート：稟議の結果、Go判断", ActivityType.VOICE_REPORT),
    ("オンライン商談：要件定義ワクショプ", ActivityType.ONLINE_MEETING),
]


def generate_dummy_data() -> tuple[list[Deal], list[Commitment], list[Activity]]:
    """Generate complete dummy dataset."""
    deals: list[Deal] = []
    commitments: list[Commitment] = []
    activities: list[Activity] = []

    today = date.today()

    for i, (customer, deal_name, amount, close_month, claimed, evidence, stagnant, lost) in enumerate(DEAL_DEFS):
        deal_id = f"D-{i + 1:03d}"
        deal = Deal(
            deal_id=deal_id,
            customer_name=customer,
            deal_name=deal_name,
            sales_person=SALES_PERSON,
            amount=amount,
            expected_close_month=close_month,
            claimed_stage=claimed,
            evidence_stage=evidence,
            evidence_quote=EVIDENCE_QUOTES.get(evidence, ""),
            evidence_source="音声レポート" if i % 2 == 0 else "メール",
            evidence_date=today - timedelta(days=random.randint(1, 30)),
            stagnant=stagnant,
            lost_candidate=lost,
        )
        deal.compute_amounts()

        # Add commitments
        # Customer commitment
        cust_deadline = today + timedelta(days=random.randint(-10, 30))
        cust_commit = Commitment(
            commitment_id=f"C-{i + 1:03d}-1",
            deal_id=deal_id,
            who=WhoType.CUSTOMER,
            person=f"{customer} 担当者",
            content="社内試用の結果を連絡" if i % 3 == 0 else "次回打合せの日程を調整",
            deadline=cust_deadline,
            status=CommitmentStatus.OVERDUE if cust_deadline < today else CommitmentStatus.PENDING,
            source="オンライン商談",
            quote="「来週中に連絡します」",
        )
        commitments.append(cust_commit)
        deal.next_customer_commitment = cust_commit.content
        deal.next_customer_deadline = cust_commit.deadline

        # Company commitment
        comp_deadline = today + timedelta(days=random.randint(1, 14))
        comp_commit = Commitment(
            commitment_id=f"C-{i + 1:03d}-2",
            deal_id=deal_id,
            who=WhoType.COMPANY,
            person=SALES_PERSON,
            content="提案書を送付" if i % 2 == 0 else "見積書を作成",
            deadline=comp_deadline,
            status=CommitmentStatus.PENDING,
            source="社内",
            quote="",
        )
        commitments.append(comp_commit)
        deal.next_company_commitment = comp_commit.content
        deal.next_company_deadline = comp_commit.deadline

        # Generate 3-5 activities per deal
        num_activities = random.randint(3, 5)
        for j in range(num_activities):
            act_text, act_type = random.choice(SAMPLE_ACTIVITIES)
            days_ago = random.randint(0, 60)
            activity = Activity(
                activity_id=f"A-{i + 1:03d}-{j + 1}",
                deal_id=deal_id,
                timestamp=datetime.now() - timedelta(days=days_ago, hours=random.randint(0, 8)),
                activity_type=act_type,
                content=f"[{customer}] {act_text}",
                confidence=round(random.uniform(0.5, 1.0), 2),
            )
            activities.append(activity)

        # Set last activity date
        deal.last_activity_date = max(
            (a.timestamp.date() for a in activities if a.deal_id == deal_id),
            default=today,
        )

        # Trap deal: D-005 looks healthy but customer deadline has passed
        if deal_id == "D-005":
            deal.next_customer_deadline = today - timedelta(days=15)
            deal.needs_review = True
            # Update the commitment too
            for c in commitments:
                if c.commitment_id == "C-005-1":
                    c.deadline = today - timedelta(days=15)
                    c.status = CommitmentStatus.OVERDUE

        deals.append(deal)

    return deals, commitments, activities


if __name__ == "__main__":
    deals, commitments, activities = generate_dummy_data()
    print(f"Generated: {len(deals)} deals, {len(commitments)} commitments, {len(activities)} activities")
    for d in deals:
        print(f"  {d.deal_id}: {d.deal_name} | claimed={d.claimed_stage.label} evidence={d.evidence_stage.label if d.evidence_stage else 'N/A'} | gap={d.gap}万円 | stagnant={d.stagnant} lost={d.lost_candidate}")
