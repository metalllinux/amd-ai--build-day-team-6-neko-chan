"""LLM-based extraction — commitments, stages, and evidence from text.

Supports: Kimi, Qwen, GLM, MiniMax via OpenAI-compatible API.
Includes rule-based fallback when no API key is set.
"""

from __future__ import annotations

import json
import os
import re
from datetime import date, datetime
from typing import Any

from openai import OpenAI

from models import (
    Commitment,
    CommitmentStatus,
    ExtractionResult,
    Stage,
    WhoType,
)

# ---- LLM Provider configs ----

PROVIDERS = {
    "aiand": {
        "base_url": "https://api.aiand.com/v1",
        "model": "google/gemma-4-31b-it",
        "env_key": "AIAND_API_KEY",
    },
    "kimi": {
        "base_url": "https://api.moonshot.cn/v1",
        "model": "moonshot-v1-8k",
        "env_key": "KIMI_API_KEY",
    },
    "qwen": {
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "model": "qwen-plus",
        "env_key": "QWEN_API_KEY",
    },
    "glm": {
        "base_url": "https://open.bigmodel.cn/api/paas/v4",
        "model": "glm-4",
        "env_key": "GLM_API_KEY",
    },
    "minimax": {
        "base_url": "https://api.minimax.chat/v1",
        "model": "abab6.5s-chat",
        "env_key": "MINIMAX_API_KEY",
    },
}

DEFAULT_PROVIDER = "aiand"


def _get_client(provider: str = DEFAULT_PROVIDER) -> OpenAI | None:
    cfg = PROVIDERS.get(provider, PROVIDERS[DEFAULT_PROVIDER])
    api_key = os.environ.get(cfg["env_key"])
    if not api_key:
        return None
    return OpenAI(api_key=api_key, base_url=cfg["base_url"])


EXTRACTION_PROMPT = """あなたは営業支援AIです。与えられたテキストから、以下の情報をJSONで抽出してください。

## 抽出する情報

1. deal_id: このテキストが属する商談ID（D-001, D-002 など）。特定できなければ null。
2. customer_commitments: お客様の約束のリスト。各要素:
   - person: 誰が（担当者名）
   - content: 約束の内容（例：「社内で試用し結果を連絡」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
3. company_commitments: 自社の約束のリスト。各要素:
   - person: 誰が
   - content: 約束の内容（例：「提案書を送付」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
4. customer_actions: お客様の言動のリスト（例：「課長が次回同席すると言った」）
5. suggested_stage: 以下の基準で最も適切なステージ番号（1-7）:
   - 1: お客様が課題とその影響を自分の言葉で述べた（例：「月末の集計に3日かかっている」）
   - 2: お客様が検討の時期か、決裁者・関係者を示した（例：「4月導入で、部長も次回同席します」）
   - 3: お客様が提案の場や試用を受け入れ、評価の期限を示した（例：「来週金曜までに試します」）
   - 4: お客様が見積を依頼・受領し、稟議の時期を示した（例：「今月の稟議に上げます」）
   - 5: お客様が発注の意思を示し、契約手続きに入った（例：「法務で契約書を確認中」）
   - 6: 注文書の受領、または契約の締結
   - 7: お客様が見送りを明言した（例：「今期は見送ります」）
   - 根拠がなければ null
6. evidence_quote: suggested_stage の根拠となるお客様の発言の原文
7. confidence: 抽出全体の自信（0.0 〜 1.0）
8. summary: 1文の要約

## 注意
- 根拠はお客様の言動だけ。自社の行動ではステージを進めない
- 期限付きのものを約束とする。「前向きに検討します」は根拠にしない
- 段飛ばしは可。根拠があれば1から4に進んでもよい

## 入力テキスト
{text}

## 出只
JSONのみを返してください。```json ... ``` で囲まず、JSONオブジェクトだけを返してください。"""


EXTRACTION_PROMPT_WITH_DEALS = """あなたは営業支援AIです。与えられたテキストから、以下の情報をJSONで抽出してください。

## 現在の商談一覧
{deals_context}

## 抽出する情報

1. deal_id: このテキストが属する商談ID（D-001, D-002 など）。特定できなければ null。商談一覧から最も関連する商談を選んでください。
2. customer_commitments: お客様の約束のリスト。各要素:
   - person: 誰が（担当者名）
   - content: 約束の内容（例：「社内で試用し結果を連絡」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
3. company_commitments: 自社の約束のリスト。各要素:
   - person: 誰が
   - content: 約束の内容（例：「提案書を送付」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
4. customer_actions: お客様の言動のリスト（例：「課長が次回同席すると言った」）
5. suggested_stage: 以下の基準で最も適切なステージ番号（1-7）:
   - 1: お客様が課題とその影響を自分の言葉で述べた
   - 2: お客様が検討の時期か、決裁者・関係者を示した
   - 3: お客様が提案の場や試用を受け入れ、評価の期限を示した
   - 4: お客様が見積を依頼・受領し、稟議の時期を示した
   - 5: お客様が発注の意思を示し、契約手続きに入った
   - 6: 注文書の受領、または契約の締結
   - 7: お客様が見送りを明言した
   - 根拠がなければ null
6. evidence_quote: suggested_stage の根拠となるお客様の発言の原文
7. confidence: 抽出全体の自信（0.0 〜 1.0）
8. summary: 1文の要約

## 注意
- 根拠はお客様の言動だけ。自社の行動ではステージを進めない
- 期限付きのものを約束とする。「前向きに検討します」は根拠にしない
- 段飛ばしは可。根拠があれば1から4に進んでもよい

## 入力テキスト
{text}

## 出只
JSONのみを返してください。```json ... ``` で囲まず、JSONオブジェクトだけを返してください。"""


# ---- LLM Extractor ----


def extract_from_text(
    text: str,
    provider: str = DEFAULT_PROVIDER,
    deals_context: str = "",
) -> ExtractionResult:
    """Extract commitments and stage from text using LLM."""
    client = _get_client(provider)
    if client is None:
        return _rule_based_extract(text, deals_context)

    cfg = PROVIDERS.get(provider, PROVIDERS[DEFAULT_PROVIDER])

    if deals_context:
        prompt = EXTRACTION_PROMPT_WITH_DEALS.format(
            deals_context=deals_context, text=text
        )
    else:
        prompt = EXTRACTION_PROMPT.format(text=text)

    try:
        response = client.chat.completions.create(
            model=cfg["model"],
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=2000,
        )
        raw = response.choices[0].message.content.strip()
        # Strip markdown fences if present
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        data = json.loads(raw)

        return ExtractionResult(
            deal_id=data.get("deal_id"),
            customer_commitments=[
                Commitment(
                    commitment_id="",  # will be assigned
                    deal_id=data.get("deal_id") or "",
                    who=WhoType.CUSTOMER,
                    person=c.get("person", ""),
                    content=c.get("content", ""),
                    deadline=_parse_date(c.get("deadline")),
                    status=CommitmentStatus.PENDING,
                    source="LLM抽出",
                    quote=c.get("content", ""),
                )
                for c in data.get("customer_commitments", [])
            ],
            company_commitments=[
                Commitment(
                    commitment_id="",
                    deal_id=data.get("deal_id") or "",
                    who=WhoType.COMPANY,
                    person=c.get("person", ""),
                    content=c.get("content", ""),
                    deadline=_parse_date(c.get("deadline")),
                    status=CommitmentStatus.PENDING,
                    source="LLM抽出",
                    quote="",
                )
                for c in data.get("company_commitments", [])
            ],
            customer_actions=data.get("customer_actions", []),
            suggested_stage=Stage(int(data["suggested_stage"])) if data.get("suggested_stage") else None,
            evidence_quote=data.get("evidence_quote", ""),
            confidence=float(data.get("confidence", 0.5)),
            summary=data.get("summary", ""),
        )

    except Exception as e:
        print(f"LLM extraction failed: {e}")
        return _rule_based_extract(text, deals_context)


# ---- Rule-based fallback ----


STAGE_KEYWORDS = [
    (Stage.CLOSED_LOST, ["見送り", "中止", "やめ", "ない"]),
    (Stage.CLOSED_WON, ["注文書", "発注", "契約締結", "受注"]),
    (Stage.CONTRACT_PROCESSING, ["契約書", "法務", "手続き", "確認中"]),
    (Stage.QUOTE_APPROVAL, ["見積", "稟議", "予算", "稟議に上げ"]),
    (Stage.PROPOSAL_EVALUATION, ["試用", "試します", "評価", "検証", "来週"]),
    (Stage.EVALUATION_SETUP, ["部長", "決裁者", "同席", "導入", "体制"]),
    (Stage.PROBLEM_RECOGNITION, ["課是", "困", "かかって", "問題"]),
]

DEADLINE_PATTERN = re.compile(
    r"(\d{4}[/\-]\d{1,2}[/\-]\d{1,2}|\d{1,2}[/\-]\d{1,2}|来週|来月|今月|明日|明後日)"
)

CUSTOMER_ACTIONS = [
    ("連絡します", "お客様が連絡を約束"),
    ("送ります", "お客様が資料送付を約束"),
    ("試します", "お客様が試用を受諾"),
    ("確認します", "お客様が確認を約束"),
    ("検討します", "お客様が検討を約束"),
    ("参加します", "お客様が会議参加を約束"),
    ("展開します", "お客様が社内展開を約束"),
]


def _rule_based_extract(text: str, deals_context: str = "") -> ExtractionResult:
    """Simple keyword-based extraction as fallback."""
    # Try to find deal ID
    deal_id = None
    for m in re.finditer(r"D-\d{3}", text):
        deal_id = m.group()

    # Determine stage
    suggested_stage = None
    evidence_quote = ""
    for stage, keywords in STAGE_KEYWORDS:
        for kw in keywords:
            if kw in text:
                suggested_stage = stage
                # Extract surrounding context as evidence
                idx = text.find(kw)
                start = max(0, idx - 20)
                end = min(len(text), idx + len(kw) + 30)
                evidence_quote = text[start:end].strip()
                break
        if suggested_stage:
            break

    # Find deadlines
    deadlines = DEADLINE_PATTERN.findall(text)

    # Build commitments
    customer_commitments = []
    company_commitments = []

    for action_kw, action_desc in CUSTOMER_ACTIONS:
        if action_kw in text:
            customer_commitments.append(Commitment(
                commitment_id="",
                deal_id=deal_id or "",
                who=WhoType.CUSTOMER,
                person="",
                content=action_desc,
                deadline=_parse_date(deadlines[0]) if deadlines else None,
                status=CommitmentStatus.PENDING,
                source="ルールベス抽出",
                quote=action_kw,
            ))
            break

    # Check for company actions
    if "提案書" in text or "送付" in text:
        company_commitments.append(Commitment(
            commitment_id="",
            deal_id=deal_id or "",
            who=WhoType.COMPANY,
            person="",
            content="提案書の送付",
            deadline=date.today(),
            status=CommitmentStatus.PENDING,
            source="ルールベス抽出",
            quote="",
        ))

    confidence = 0.55 if suggested_stage else 0.3

    return ExtractionResult(
        deal_id=deal_id,
        customer_commitments=customer_commitments,
        company_commitments=company_commitments,
        customer_actions=[],
        suggested_stage=suggested_stage,
        evidence_quote=evidence_quote,
        confidence=confidence,
        summary=f"ルールベス抽出: stage={suggested_stage.label if suggested_stage else 'N/A'}, conf={confidence}",
    )


def _parse_date(val: Any) -> date | None:
    if val is None:
        return None
    if isinstance(val, date):
        return val
    s = str(val).strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d", "%Y/%m/%d"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None
