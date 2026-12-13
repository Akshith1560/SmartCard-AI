"""API endpoints for Features 117–134 (Price Intel, Personalised Experiences & Platform Studio)."""
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_admin_user, get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.nextgen import (
    CashExpenseRecord,
    HouseholdMember,
    HouseholdPlannedPurchase,
    OfferConflictRecord,
)
from app.models.payment_methods import PaymentMethod
from app.models.users import User, UserPreferences
from app.services.intelligence.experience_platform import (
    EXTENDED_GLOSSARY,
    LOCALISED_TERMS,
    ExperiencePlatformService,
)
from app.services.intelligence.price_intel import PriceIntelligenceService

router = APIRouter(prefix="/nextgen", tags=["Price, Experience & Platform Intelligence (117–134)"])

class UnitItemInput(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    total_price: Decimal = Field(gt=Decimal("0"))
    quantity: Decimal = Field(gt=Decimal("0"))
    unit: str = Field(default="unit", max_length=20)
    pack_size: Decimal = Field(default=Decimal("1"), gt=Decimal("0"))


class UnitPriceCompareRequest(BaseModel):
    items: list[UnitItemInput] = Field(min_length=2, max_length=12)


class PromoAuthenticityRequest(BaseModel):
    product_query: str = Field(min_length=1, max_length=255)
    listed_price: Decimal = Field(gt=Decimal("0"))
    stated_mrp: Optional[Decimal] = Field(default=None, gt=Decimal("0"))
    manual_avg_30d: Optional[Decimal] = Field(default=None, gt=Decimal("0"))
    manual_low_90d: Optional[Decimal] = Field(default=None, gt=Decimal("0"))


class BundleComponentInput(BaseModel):
    name: str
    standalone_price: Decimal = Field(ge=Decimal("0"))
    needed_by_user: bool = True
    quantity: Decimal = Field(default=Decimal("1"), gt=Decimal("0"))


class BundleEvalRequest(BaseModel):
    bundle_name: str = Field(min_length=1, max_length=255)
    bundle_price: Decimal = Field(gt=Decimal("0"))
    components: list[BundleComponentInput] = Field(min_length=1, max_length=20)


class TaxFeeBreakdownRequest(BaseModel):
    listed_price: Decimal = Field(gt=Decimal("0"))
    gst_rate_pct: Decimal = Field(default=Decimal("18.0"), ge=Decimal("0"), le=Decimal("28"))
    gst_inclusive: bool = True
    platform_or_convenience_fee: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    delivery_fee: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    discount_applied: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    apply_fee_gst: bool = True
    fee_gst_rate_pct: Decimal = Field(default=Decimal("18.0"), ge=Decimal("0"), le=Decimal("28"))


class CashExpenseCreateRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)
    category: str = Field(default="GROCERIES", max_length=80)
    amount: Decimal = Field(gt=Decimal("0"))
    notes: Optional[str] = None
    client_request_id: Optional[str] = Field(default=None, max_length=128)


class HouseholdMemberAddRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)
    preferred_payment_summary: str = Field(default="UPI / Debit Card", max_length=255)
    consent_share_plans: bool = False


class HouseholdPurchaseAddRequest(BaseModel):
    item_name: str = Field(min_length=1, max_length=255)
    target_merchant: str = Field(min_length=1, max_length=255)
    category: str = "ECOMMERCE"
    estimated_amount: Decimal = Field(gt=Decimal("0"))
    assigned_member_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    assigned_member_id: Optional[UUID] = None
    recommended_rail: Optional[str] = None
    estimated_savings: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    notes: Optional[str] = None


class RuleSimulationRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    merchant_name: str = Field(min_length=1, max_length=255)
    simulated_cap_inr: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    per_txn_cap_inr: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    monthly_cap_inr: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    monthly_used_inr: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    simulated_point_value_inr: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    simulated_convenience_fee_pct: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    gst_rate_pct: Decimal = Field(default=Decimal("18.00"), ge=Decimal("0"), le=Decimal("28.00"))
    evaluated_rail_hint: Optional[str] = Field(default=None, max_length=64)


class ConflictCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    source_a_name: str = Field(min_length=2, max_length=120)
    source_a_claim: str = Field(min_length=3, max_length=1000)
    source_b_name: str = Field(min_length=2, max_length=120)
    source_b_claim: str = Field(min_length=3, max_length=1000)
    severity: str = Field(default="MEDIUM", pattern=r"^(LOW|MEDIUM|HIGH)$")


class ConflictResolveRequest(BaseModel):
    status: str = Field(pattern=r"^(ROUTED_FOR_REVIEW|RESOLVED)$")
    resolution_note: Optional[str] = None


class PersonalisationUpdateRequest(BaseModel):
    student_mode: Optional[bool] = None
    preferred_language: Optional[str] = Field(default=None, pattern=r"^(en|hi|ta|te|mr|kn)$")
    voice_guide_enabled: Optional[bool] = None
    high_contrast_mode: Optional[bool] = None
    recommendation_priority: Optional[str] = Field(
        default=None,
        pattern=r"^(MAX_NET_SAVINGS|INSTANT_DISCOUNT_FIRST|ZERO_FEE_UPI|TRAVEL_POINTS)$",
    )
    dashboard_widgets: Optional[list[str]] = None
    notify_offer_expiry: Optional[bool] = None
    upi_only_mode: Optional[bool] = None


async def _load_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


# --- Features 117–122: Advanced Price Intelligence ---

@router.post("/price/unit-compare")
async def compare_unit_prices(payload: UnitPriceCompareRequest, db: AsyncSession = Depends(get_db)):
    try:
        return PriceIntelligenceService(db).compare_unit_prices([i.model_dump() for i in payload.items])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/price/promo-authenticity")
async def promo_authenticity(payload: PromoAuthenticityRequest, db: AsyncSession = Depends(get_db)):
    return await PriceIntelligenceService(db).check_promo_price_authenticity(**payload.model_dump())


@router.post("/price/bundle-value")
async def bundle_value(payload: BundleEvalRequest, db: AsyncSession = Depends(get_db)):
    return PriceIntelligenceService(db).evaluate_bundle_value(
        bundle_name=payload.bundle_name,
        bundle_price=payload.bundle_price,
        components=[c.model_dump() for c in payload.components],
    )


@router.post("/price/tax-fee-breakdown")
async def tax_fee_breakdown(payload: TaxFeeBreakdownRequest, db: AsyncSession = Depends(get_db)):
    return PriceIntelligenceService(db).breakdown_taxes_and_fees(**payload.model_dump())


@router.get("/price/product-match")
async def product_match_and_regional(
    query: Optional[str] = Query(default=None),
    region: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    return await PriceIntelligenceService(db).match_products_and_regions(query=query, region_filter=region)


# --- Features 123–129: Personalised Experiences ---

@router.get("/experience/student-mode")
async def student_mode_overview(
    monthly_budget: Decimal = Query(default=Decimal("8000"), gt=Decimal("0")),
    db: AsyncSession = Depends(get_db),
):
    return ExperiencePlatformService(db).build_student_overview(monthly_budget)


@router.get("/experience/cash-digital-bridge")
async def cash_digital_bridge(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await ExperiencePlatformService(db).get_cash_digital_bridge(current_user.id)


def _normalize_cash_notes(notes: Optional[str]) -> Optional[str]:
    if notes is None:
        return None
    cleaned = notes.strip()
    return cleaned or None


def _cash_expense_matches_payload(
    existing: CashExpenseRecord,
    merchant_name: str,
    category: str,
    amount: Decimal,
    notes: Optional[str],
) -> bool:
    two_places = Decimal("0.01")
    return (
        existing.merchant_name == merchant_name
        and existing.category == category
        and Decimal(str(existing.amount)).quantize(two_places) == amount.quantize(two_places)
        and _normalize_cash_notes(existing.notes) == notes
    )


@router.post("/experience/cash-digital-bridge", status_code=status.HTTP_201_CREATED)
async def add_cash_expense(
    payload: CashExpenseCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw_key = (idempotency_key or payload.client_request_id or "").strip()
    if len(raw_key) > 128:
        raise HTTPException(
            status_code=422,
            detail="Idempotency-Key must be 128 characters or fewer.",
        )
    dedupe_key = raw_key or None

    norm_merchant = payload.merchant_name.strip()
    norm_category = payload.category.strip().upper()
    norm_notes = _normalize_cash_notes(payload.notes)

    if dedupe_key:
        existing = (
            await db.execute(
                select(CashExpenseRecord).where(
                    CashExpenseRecord.user_id == current_user.id,
                    CashExpenseRecord.idempotency_key == dedupe_key,
                )
            )
        ).scalar_one_or_none()
        if existing:
            if not _cash_expense_matches_payload(existing, norm_merchant, norm_category, payload.amount, norm_notes):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Idempotency-Key was already used for a different cash expense payload.",
                )
            return {
                "id": str(existing.id),
                "merchant_name": existing.merchant_name,
                "amount": float(existing.amount),
                "deduplicated": True,
            }

    hint = "Tip: Logging cash alongside UPI/card spend improves visibility; digital rails are optional where accepted."
    rec = CashExpenseRecord(
        user_id=current_user.id,
        merchant_name=norm_merchant,
        category=norm_category,
        amount=payload.amount,
        notes=norm_notes,
        idempotency_key=dedupe_key,
        missed_digital_benefit_hint=hint,
    )
    try:
        async with db.begin_nested():
            db.add(rec)
            await db.flush()
    except IntegrityError:
        if not dedupe_key:
            raise
        existing = (
            await db.execute(
                select(CashExpenseRecord).where(
                    CashExpenseRecord.user_id == current_user.id,
                    CashExpenseRecord.idempotency_key == dedupe_key,
                )
            )
        ).scalar_one_or_none()
        if existing:
            if not _cash_expense_matches_payload(existing, norm_merchant, norm_category, payload.amount, norm_notes):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Idempotency-Key was already used for a different cash expense payload.",
                )
            return {
                "id": str(existing.id),
                "merchant_name": existing.merchant_name,
                "amount": float(existing.amount),
                "deduplicated": True,
            }
        raise
    return {"id": str(rec.id), "merchant_name": rec.merchant_name, "amount": float(rec.amount), "deduplicated": False}


@router.delete("/experience/cash-digital-bridge/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cash_expense(
    expense_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = (
        await db.execute(
            select(CashExpenseRecord).where(
                CashExpenseRecord.id == expense_id,
                CashExpenseRecord.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cash expense record not found.")
    await db.delete(rec)
    await db.flush()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/experience/household")
async def get_household(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ExperiencePlatformService(db)
    return await svc.get_household_readonly(current_user)


@router.post("/experience/household/members", status_code=status.HTTP_201_CREATED)
async def add_household_member(
    payload: HouseholdMemberAddRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not payload.consent_share_plans:
        raise HTTPException(status_code=400, detail="Explicit member consent is required to add to Household Planner.")
    svc = ExperiencePlatformService(db)
    hh = await svc.get_or_create_household(current_user)
    mem = HouseholdMember(
        household_id=hh.id,
        display_name=payload.display_name.strip(),
        preferred_payment_summary=payload.preferred_payment_summary.strip(),
        consent_share_plans=True,
    )
    db.add(mem)
    await db.flush()
    return {"id": str(mem.id), "display_name": mem.display_name}


@router.post("/experience/household/purchases", status_code=status.HTTP_201_CREATED)
async def add_household_purchase(
    payload: HouseholdPurchaseAddRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ExperiencePlatformService(db)
    hh = await svc.get_or_create_household(current_user)

    assigned_name = payload.assigned_member_name.strip() if payload.assigned_member_name else None
    if payload.assigned_member_id is not None:
        member = (
            await db.execute(
                select(HouseholdMember).where(
                    HouseholdMember.id == payload.assigned_member_id,
                    HouseholdMember.household_id == hh.id,
                )
            )
        ).scalar_one_or_none()
        if not member:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Assigned member does not belong to this household.",
            )
        assigned_name = member.display_name

    if not assigned_name:
        assigned_name = (current_user.full_name or "Household Owner").strip()[:120]

    rail = payload.recommended_rail or "Best Household Card / UPI"
    if payload.estimated_savings is not None:
        savings = payload.estimated_savings
        savings_basis = "USER_ENTERED_ESTIMATE"
    else:
        savings = Decimal("0.00")
        savings_basis = "UNAVAILABLE_NO_VERIFIED_OFFER"

    plan = HouseholdPlannedPurchase(
        household_id=hh.id,
        item_name=payload.item_name.strip(),
        target_merchant=payload.target_merchant.strip(),
        category=payload.category.strip().upper(),
        estimated_amount=payload.estimated_amount,
        assigned_member_name=assigned_name,
        recommended_rail=rail,
        estimated_savings=savings,
        notes=payload.notes,
    )
    db.add(plan)
    await db.flush()
    return {
        "id": str(plan.id),
        "item_name": plan.item_name,
        "assigned_member_name": plan.assigned_member_name,
        "estimated_savings": float(plan.estimated_savings),
        "savings_basis": savings_basis,
    }


@router.get("/experience/localize")
async def localized_financial_terms(lang: str = Query(default="en")):
    code = lang.lower() if lang.lower() in LOCALISED_TERMS else "en"
    return {
        "selected_language": code,
        "available_languages": [{"code": k, "name": v["language_name"]} for k, v in LOCALISED_TERMS.items()],
        **LOCALISED_TERMS[code],
    }


@router.get("/experience/glossary")
async def search_glossary(q: Optional[str] = Query(default=None)):
    items = EXTENDED_GLOSSARY
    if q:
        ql = q.lower().strip()
        items = [g for g in items if ql in g["term"].lower() or ql in g["definition"].lower() or ql in g["category"].lower()]
    return {"total": len(items), "items": items}


@router.get("/experience/portability-export")
async def export_portable_bundle(
    format: str = Query(default="json", pattern=r"^(json|csv)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    content, media_type = await ExperiencePlatformService(db).build_portable_export(current_user, fmt=format)
    ext = "csv" if format == "csv" else "json"
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="smartcard-portable-export.{ext}"'},
    )


# --- Features 130–134: Platform & Ecosystem Intelligence ---

@router.post("/platform/rule-simulate")
async def simulate_rule_change(
    payload: RuleSimulationRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await ExperiencePlatformService(db).simulate_rule_change(
        amount=payload.amount,
        merchant_name=payload.merchant_name,
        user_methods=methods,
        simulated_cap_inr=payload.per_txn_cap_inr if payload.per_txn_cap_inr is not None else payload.simulated_cap_inr,
        monthly_cap_inr=payload.monthly_cap_inr,
        monthly_used_inr=payload.monthly_used_inr,
        simulated_point_value_inr=payload.simulated_point_value_inr,
        simulated_convenience_fee_pct=payload.simulated_convenience_fee_pct,
        gst_rate_pct=payload.gst_rate_pct,
        evaluated_rail_hint=payload.evaluated_rail_hint,
    )


@router.get("/platform/offer-conflicts")
async def list_offer_conflicts(db: AsyncSession = Depends(get_db)):
    return {"conflicts": await ExperiencePlatformService(db).scan_and_list_conflicts()}


@router.post("/platform/offer-conflicts", status_code=status.HTTP_201_CREATED)
async def flag_offer_conflict(
    payload: ConflictCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rec = OfferConflictRecord(**payload.model_dump(), status="ROUTED_FOR_REVIEW")
    db.add(rec)
    await db.flush()
    return {"id": str(rec.id), "status": rec.status}


@router.patch("/platform/offer-conflicts/{conflict_id}")
async def resolve_offer_conflict(
    conflict_id: UUID,
    payload: ConflictResolveRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(OfferConflictRecord).where(OfferConflictRecord.id == conflict_id))
    rec = res.scalar_one_or_none()
    if not rec:
        raise HTTPException(status_code=404, detail="Conflict record not found.")
    rec.status = payload.status
    rec.resolution_note = payload.resolution_note
    rec.resolved_by = admin_user.email
    await db.flush()
    return {"id": str(rec.id), "status": rec.status}


@router.get("/platform/merchant-category")
async def merchant_category_intel(
    merchant: str = Query(min_length=1),
    db: AsyncSession = Depends(get_db),
):
    return await ExperiencePlatformService(db).analyze_merchant_category(merchant)


@router.get("/platform/integration-health")
async def integration_health(db: AsyncSession = Depends(get_db)):
    return await ExperiencePlatformService(db).get_integration_health()


@router.get("/platform/personalisation")
async def get_personalisation(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserPreferences).where(UserPreferences.user_id == current_user.id))
    prefs = res.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
        await db.flush()
    return {
        "student_mode": prefs.student_mode,
        "preferred_language": prefs.preferred_language,
        "voice_guide_enabled": prefs.voice_guide_enabled,
        "high_contrast_mode": prefs.high_contrast_mode,
        "recommendation_priority": prefs.recommendation_priority,
        "dashboard_widgets": prefs.dashboard_widgets,
        "notify_offer_expiry": prefs.notify_offer_expiry,
        "upi_only_mode": prefs.upi_only_mode,
    }


@router.put("/platform/personalisation")
async def update_personalisation(
    payload: PersonalisationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserPreferences).where(UserPreferences.user_id == current_user.id))
    prefs = res.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
    for k, v in payload.model_dump(exclude_unset=True).items():
        if v is not None:
            setattr(prefs, k, v)
    await db.flush()
    return {
        "student_mode": prefs.student_mode,
        "preferred_language": prefs.preferred_language,
        "voice_guide_enabled": prefs.voice_guide_enabled,
        "high_contrast_mode": prefs.high_contrast_mode,
        "recommendation_priority": prefs.recommendation_priority,
        "dashboard_widgets": prefs.dashboard_widgets,
        "notify_offer_expiry": prefs.notify_offer_expiry,
        "upi_only_mode": prefs.upi_only_mode,
    }
