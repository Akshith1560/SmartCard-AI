"""API endpoints for Features 105–116 (Transaction Understanding & Payment Safety)."""
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.nextgen import PaymentMandate, PaymentRecordVaultItem, ProviderHealthStatus
from app.models.users import User
from app.services.intelligence.transaction_safety import SCAM_SCENARIOS, TransactionSafetyService

router = APIRouter(prefix="/nextgen", tags=["Transaction & Safety Intelligence (105–116)"])


class DecodeTxnRequest(BaseModel):
    raw_description: str = Field(min_length=2, max_length=500)
    amount: Optional[Decimal] = Field(default=None, gt=Decimal("0"))
    channel: str = Field(default="CARD", pattern=r"^(CARD|UPI|NETBANKING)$")


class InvoiceParseRequest(BaseModel):
    raw_text: str = Field(min_length=5, max_length=8000)
    merchant_name: Optional[str] = None
    stated_total: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    save_to_vault: bool = False


class MerchantCrossCheckRequest(BaseModel):
    claimed_merchant: str = Field(min_length=1, max_length=255)
    statement_descriptor: Optional[str] = None
    website_domain: Optional[str] = None
    upi_vpa: Optional[str] = None


class CreateVaultItemRequest(BaseModel):
    record_type: str = Field(default="RECEIPT", pattern=r"^(INVOICE|RECEIPT|CONFIRMATION|PROMO_EVIDENCE)$")
    merchant_name: str = Field(min_length=1, max_length=255)
    transaction_ref: Optional[str] = None
    payment_rail: Optional[str] = None
    subtotal_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    tax_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    discount_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    extra_fees: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    total_amount: Decimal = Field(ge=Decimal("0"))
    tags: list[str] = []
    notes: Optional[str] = None


class QrVerifyRequest(BaseModel):
    qr_payload: Optional[str] = None
    vpa: Optional[str] = None
    payee_name: Optional[str] = None
    mcc: Optional[str] = None
    amount: Optional[Decimal] = Field(default=None, ge=Decimal("0"))


class PaymentRequestExplainRequest(BaseModel):
    requester_name: str = Field(min_length=1, max_length=255)
    amount: Decimal = Field(gt=Decimal("0"))
    request_type: str = Field(default="UPI_COLLECT", pattern=r"^(UPI_COLLECT|AUTOPAY_MANDATE|PAYMENT_LINK)$")
    vpa_or_source: Optional[str] = None
    note: Optional[str] = None
    claims_to_send_you_money: bool = False


class StatusReconcileRequest(BaseModel):
    rail: str = Field(default="UPI", pattern=r"^(UPI|CARD|NETBANKING)$")
    initiated_status: str = "INITIATED"
    gateway_status: str = "PENDING"
    bank_settlement_status: str = "PENDING"
    amount_debited_from_bank: bool = False
    merchant_order_confirmed: bool = False
    hours_elapsed: Decimal = Field(default=Decimal("1.0"), ge=Decimal("0"))
    amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))


class CreateMandateRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)
    mandate_ref: str = Field(min_length=2, max_length=120)
    rail: str = Field(default="UPI_AUTOPAY", pattern=r"^(UPI_AUTOPAY|ENACH|CARD_SI)$")
    amount_limit: Decimal = Field(gt=Decimal("0"))
    frequency: str = "MONTHLY"
    conditions: str = "Recurring auto-debit mandate subject to pre-debit notification."


class UpdateMandateStatusRequest(BaseModel):
    status: str = Field(pattern=r"^(ACTIVE|PAUSED|CANCELLED)$")


class ScamQuizRequest(BaseModel):
    scenario_id: str
    selected_index: int = Field(ge=0, le=5)


@router.post("/transactions/decode")
async def decode_transaction(payload: DecodeTxnRequest, db: AsyncSession = Depends(get_db)):
    return await TransactionSafetyService(db).decode_transaction(**payload.model_dump())


@router.post("/transactions/invoice-parse")
async def parse_invoice(
    payload: InvoiceParseRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await TransactionSafetyService(db).parse_invoice(
        raw_text=payload.raw_text,
        merchant_name=payload.merchant_name,
        stated_total=payload.stated_total,
        save_to_vault=payload.save_to_vault and bool(current_user),
        user_id=current_user.id if current_user else None,
    )


@router.get("/transactions/patterns")
async def transaction_patterns(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await TransactionSafetyService(db).explain_transaction_patterns(current_user.id)


@router.post("/safety/merchant-crosscheck")
async def merchant_crosscheck(payload: MerchantCrossCheckRequest, db: AsyncSession = Depends(get_db)):
    return await TransactionSafetyService(db).cross_check_merchant(**payload.model_dump())


@router.get("/vault")
async def list_vault(
    search: Optional[str] = Query(default=None),
    record_type: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentRecordVaultItem)
        .where(PaymentRecordVaultItem.user_id == current_user.id)
        .order_by(PaymentRecordVaultItem.recorded_at.desc())
    )
    items = list(res.scalars().all())
    if record_type:
        items = [i for i in items if i.record_type == record_type.upper()]
    if search:
        s = search.lower()
        items = [
            i for i in items
            if s in i.merchant_name.lower()
            or s in (i.transaction_ref or "").lower()
            or s in (i.notes or "").lower()
            or any(s in str(t).lower() for t in (i.tags or []))
        ]
    return [
        {
            "id": str(i.id),
            "record_type": i.record_type,
            "merchant_name": i.merchant_name,
            "transaction_ref": i.transaction_ref,
            "payment_rail": i.payment_rail,
            "subtotal_amount": float(i.subtotal_amount),
            "tax_amount": float(i.tax_amount),
            "discount_amount": float(i.discount_amount),
            "extra_fees": float(i.extra_fees),
            "total_amount": float(i.total_amount),
            "extracted_items": i.extracted_items,
            "tags": i.tags,
            "notes": i.notes,
            "recorded_at": i.recorded_at.isoformat(),
        }
        for i in items
    ]


@router.post("/vault", status_code=status.HTTP_201_CREATED)
async def create_vault_item(
    payload: CreateVaultItemRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item = PaymentRecordVaultItem(user_id=current_user.id, **payload.model_dump())
    db.add(item)
    await db.flush()
    return {"id": str(item.id), "merchant_name": item.merchant_name, "record_type": item.record_type}


@router.delete("/vault/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vault_item(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentRecordVaultItem).where(
            PaymentRecordVaultItem.id == item_id, PaymentRecordVaultItem.user_id == current_user.id
        )
    )
    item = res.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Vault record not found.")
    await db.delete(item)
    return None


@router.post("/safety/qr-verify")
async def qr_verify(payload: QrVerifyRequest, db: AsyncSession = Depends(get_db)):
    return await TransactionSafetyService(db).verify_qr_merchant(**payload.model_dump())


@router.post("/safety/payment-request-explain")
async def payment_request_explain(payload: PaymentRequestExplainRequest, db: AsyncSession = Depends(get_db)):
    return TransactionSafetyService(db).explain_payment_request(**payload.model_dump())


@router.get("/safety/duplicate-charges")
async def duplicate_charges(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await TransactionSafetyService(db).detect_duplicate_charges(current_user.id)


@router.get("/safety/network-health")
async def payment_network_health(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(ProviderHealthStatus).order_by(ProviderHealthStatus.provider_type, ProviderHealthStatus.provider_name))
    rows = res.scalars().all()
    items = [
        {
            "id": str(r.id),
            "provider_name": r.provider_name,
            "provider_type": r.provider_type,
            "status": r.status,
            "latency_ms": r.latency_ms,
            "success_rate_pct": float(r.success_rate_pct),
            "incident_summary": r.incident_summary,
            "stale_data_flag": r.stale_data_flag,
            "error_count_24h": r.error_count_24h,
            "last_checked_at": r.last_checked_at.isoformat(),
        }
        for r in rows
    ]
    degraded = [i for i in items if i["status"] != "OPERATIONAL"]
    return {
        "overall_status": "DEGRADED_ADVISORY" if degraded else "ALL_OPERATIONAL",
        "degraded_count": len(degraded),
        "providers": items,
    }


@router.post("/safety/status-reconcile")
async def reconcile_status(payload: StatusReconcileRequest, db: AsyncSession = Depends(get_db)):
    return TransactionSafetyService(db).reconcile_payment_status(**payload.model_dump())


@router.get("/mandates")
async def list_mandates(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentMandate)
        .where(PaymentMandate.user_id == current_user.id)
        .order_by(PaymentMandate.created_at.desc())
    )
    return [
        {
            "id": str(m.id),
            "merchant_name": m.merchant_name,
            "mandate_ref": m.mandate_ref,
            "rail": m.rail,
            "amount_limit": float(m.amount_limit),
            "frequency": m.frequency,
            "status": m.status,
            "next_debit_at": m.next_debit_at.isoformat() if m.next_debit_at else None,
            "auto_renew": m.auto_renew,
            "conditions": m.conditions,
            "cancellation_steps": m.cancellation_steps,
            "source_url": m.source_url,
        }
        for m in res.scalars().all()
    ]


@router.post("/mandates", status_code=status.HTTP_201_CREATED)
async def create_mandate(
    payload: CreateMandateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    default_steps = (
        ["Open UPI app -> Autopay/Mandates -> Select mandate -> Revoke"]
        if payload.rail == "UPI_AUTOPAY"
        else ["Log into Issuing Bank Portal -> Standing Instructions / e-NACH -> Cancel mandate"]
    )
    m = PaymentMandate(
        user_id=current_user.id,
        merchant_name=payload.merchant_name,
        mandate_ref=payload.mandate_ref,
        rail=payload.rail,
        amount_limit=payload.amount_limit,
        frequency=payload.frequency,
        conditions=payload.conditions,
        cancellation_steps=default_steps,
    )
    db.add(m)
    await db.flush()
    return {"id": str(m.id), "status": m.status}


@router.patch("/mandates/{mandate_id}")
async def update_mandate(
    mandate_id: UUID,
    payload: UpdateMandateStatusRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentMandate).where(PaymentMandate.id == mandate_id, PaymentMandate.user_id == current_user.id)
    )
    m = res.scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=404, detail="Mandate not found.")
    m.status = payload.status
    await db.flush()
    return {"id": str(m.id), "status": m.status}


@router.get("/safety/scam-education")
async def get_scam_education():
    return {"scenarios": SCAM_SCENARIOS}


@router.post("/safety/scam-education/quiz")
async def evaluate_scam_quiz(payload: ScamQuizRequest):
    sc = next((s for s in SCAM_SCENARIOS if s["id"] == payload.scenario_id), None)
    if not sc:
        raise HTTPException(status_code=404, detail="Scenario not found.")
    is_correct = payload.selected_index == sc["correct_option_index"]
    return {
        "scenario_id": sc["id"],
        "is_correct": is_correct,
        "correct_option_index": sc["correct_option_index"],
        "explanation": sc["correct_rule"],
    }
