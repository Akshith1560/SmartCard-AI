"""
Pydantic v2 schemas for all API request/response models.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.core.pii import contains_card_number


# ---------------------------------------------------------------------------
# Auth / User schemas
# ---------------------------------------------------------------------------

class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=255)
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[0-9]{10,15}$")
    date_of_birth: Optional[date] = None
    consent_data_processing: bool = True
    consent_marketing: bool = False
    quick_pin: Optional[str] = Field(default=None, min_length=6, max_length=6, pattern=r"^\d{6}$")


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class UserPreferencesSchema(BaseModel):
    theme: str = "system"
    employment_type: Optional[str] = None
    preferred_categories: list[str] = []
    notify_offer_expiry: bool = True
    notify_reward_expiry: bool = True
    notify_annual_fee: bool = True
    notify_missed_savings: bool = True
    upi_only_mode: bool = False
    student_mode: bool = False
    preferred_language: str = "en"
    voice_guide_enabled: bool = False
    high_contrast_mode: bool = False
    recommendation_priority: str = "MAX_NET_SAVINGS"
    dashboard_widgets: list[str] = []

    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    phone: Optional[str]
    full_name: str
    date_of_birth: Optional[datetime]
    is_active: bool
    is_verified: bool
    is_admin: bool
    is_minor: bool = False
    consent_data_processing: bool
    consent_marketing: bool
    created_at: datetime
    updated_at: datetime
    last_login_at: Optional[datetime]
    preferences: Optional[UserPreferencesSchema] = None

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[0-9]{10,15}$")
    date_of_birth: Optional[date] = None
    consent_data_processing: Optional[bool] = None
    consent_marketing: Optional[bool] = None
    preferences: Optional[UserPreferencesSchema] = None


# ---------------------------------------------------------------------------
# Bank & CardProduct schemas
# ---------------------------------------------------------------------------

class BankResponse(BaseModel):
    id: uuid.UUID
    name: str
    short_name: str
    logo_url: Optional[str]
    website_url: Optional[str]
    is_active: bool

    model_config = {"from_attributes": True}


class BankCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    short_name: str = Field(min_length=1, max_length=50)
    logo_url: Optional[str] = None
    website_url: Optional[str] = None


class CardProductResponse(BaseModel):
    id: uuid.UUID
    bank_id: uuid.UUID
    name: str
    category: str
    network: str
    annual_fee: Decimal
    joining_fee: Decimal
    annual_fee_waiver_spend: Optional[Decimal]
    reward_type: str
    reward_rate: Decimal
    reward_cap_monthly: Optional[Decimal]
    reward_point_value: Decimal
    reward_expiry_months: Optional[int] = 24
    redemption_restrictions: Optional[str] = None
    fuel_surcharge_waiver: bool = False
    min_income_required: Optional[Decimal]
    age_min: Optional[int]
    age_max: Optional[int]
    is_lifetime_free: bool
    is_active: bool
    effective_from: Optional[datetime] = None
    effective_until: Optional[datetime] = None
    source_tier: str = "TIER_1_OFFICIAL_BANK"
    source_url: Optional[str] = None
    verified_at: Optional[datetime] = None
    data_confidence_status: str = "VERIFIED"
    fx_markup_pct: Decimal = Decimal("3.50")
    foreign_txn_fee_note: Optional[str] = None
    bank: Optional[BankResponse] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Merchant schemas
# ---------------------------------------------------------------------------

class MerchantCategoryResponse(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    parent_id: Optional[uuid.UUID]

    model_config = {"from_attributes": True}


class MerchantResponse(BaseModel):
    id: uuid.UUID
    name: str
    aliases: list[str]
    category_id: Optional[uuid.UUID]
    website_url: Optional[str]
    logo_url: Optional[str]
    is_verified: bool
    category: Optional[MerchantCategoryResponse] = None

    model_config = {"from_attributes": True}


class MerchantCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    aliases: list[str] = []
    category_id: Optional[uuid.UUID] = None
    website_url: Optional[str] = None
    is_verified: bool = True


# ---------------------------------------------------------------------------
# Payment Method schemas
# ---------------------------------------------------------------------------

def _reject_card_number_in_notes(value: Optional[str]) -> Optional[str]:
    # Only the last 4 digits of a card may be stored (docs/SECURITY.md); free text must not smuggle a full PAN.
    if contains_card_number(value):
        raise ValueError(
            "Notes can't contain a 12-19 digit number, because it may be a card number. "
            "Save only the last 4 digits in the last-4 field."
        )
    return value


class PaymentMethodCreateRequest(BaseModel):
    type: str
    nickname: Optional[str] = Field(default=None, max_length=100)
    bank_id: Optional[uuid.UUID] = None
    card_product_id: Optional[uuid.UUID] = None
    last4: Optional[str] = Field(default=None, pattern=r"^\d{4}$")
    network: Optional[str] = None
    annual_spend_ytd: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    reward_points_balance: int = Field(default=0, ge=0)
    billing_cycle_day: Optional[int] = Field(default=None, ge=1, le=31)
    notes: Optional[str] = Field(default=None, max_length=500)

    @field_validator("notes")
    @classmethod
    def _notes_without_card_number(cls, value: Optional[str]) -> Optional[str]:
        return _reject_card_number_in_notes(value)


class PaymentMethodUpdateRequest(BaseModel):
    nickname: Optional[str] = Field(default=None, max_length=100)
    annual_spend_ytd: Optional[Decimal] = Field(default=None, ge=Decimal("0"))
    reward_points_balance: Optional[int] = Field(default=None, ge=0)
    billing_cycle_day: Optional[int] = Field(default=None, ge=1, le=31)
    notes: Optional[str] = Field(default=None, max_length=500)
    is_active: Optional[bool] = None

    @field_validator("notes")
    @classmethod
    def _notes_without_card_number(cls, value: Optional[str]) -> Optional[str]:
        return _reject_card_number_in_notes(value)


class PaymentMethodResponse(BaseModel):
    id: uuid.UUID
    type: str
    nickname: Optional[str]
    bank_id: Optional[uuid.UUID]
    card_product_id: Optional[uuid.UUID]
    last4: Optional[str]
    network: Optional[str]
    annual_spend_ytd: Decimal = Decimal("0")
    reward_points_balance: int = 0
    billing_cycle_day: Optional[int] = None
    notes: Optional[str] = None
    is_active: bool
    created_at: datetime
    bank: Optional[BankResponse] = None
    card_product: Optional[CardProductResponse] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Offer schemas
# ---------------------------------------------------------------------------

class OfferResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    bank_id: Optional[uuid.UUID]
    merchant_id: Optional[uuid.UUID]
    payment_method_types: list[str]
    eligible_card_product_ids: list[str]
    offer_type: str
    discount_type: str
    discount_value: Decimal
    max_discount_amount: Optional[Decimal]
    min_transaction_amount: Optional[Decimal]
    applicable_categories: list[str]
    exclusions: Optional[str]
    valid_from: datetime
    valid_until: datetime
    coupon_code: Optional[str]
    redemption_limit_per_user: Optional[int]
    terms_and_conditions: Optional[str]
    source_url: Optional[str] = None
    is_conditional: bool = False
    verification_status: str
    verified_at: Optional[datetime] = None
    is_user_submitted: bool
    is_active: bool
    created_at: datetime
    bank: Optional[BankResponse] = None
    merchant: Optional[MerchantResponse] = None

    model_config = {"from_attributes": True}


class OfferCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    description: str
    bank_id: Optional[uuid.UUID] = None
    merchant_id: Optional[uuid.UUID] = None
    payment_method_types: list[str] = []
    eligible_card_product_ids: list[str] = []
    offer_type: str
    discount_type: str
    discount_value: Decimal = Field(gt=Decimal("0"))
    max_discount_amount: Optional[Decimal] = None
    min_transaction_amount: Optional[Decimal] = None
    applicable_categories: list[str] = []
    exclusions: Optional[str] = None
    valid_from: datetime
    valid_until: datetime
    coupon_code: Optional[str] = None
    redemption_limit_per_user: Optional[int] = None
    terms_and_conditions: Optional[str] = None
    source_url: Optional[str] = None
    is_conditional: bool = False


class OfferSubmitRequest(OfferCreateRequest):
    pass


# ---------------------------------------------------------------------------
# Recommendation schemas
# ---------------------------------------------------------------------------

class RecommendationQueryRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"), description="Purchase amount in INR")
    merchant_name: Optional[str] = Field(default=None, max_length=500)
    merchant_id: Optional[uuid.UUID] = None
    category: Optional[str] = Field(default=None, max_length=255)
    purchase_date: Optional[datetime] = None
    coupon_code: Optional[str] = Field(default=None, max_length=100)
    product_url: Optional[str] = None
    location: Optional[str] = Field(default=None, max_length=120)
    emi_months: Optional[int] = Field(default=None, ge=3, le=60)


class CalculationStepSchema(BaseModel):
    step_order: int
    step_name: str
    amount_inr: Decimal
    formula_note: str

    model_config = {"from_attributes": True}


class ExcludedOfferSchema(BaseModel):
    offer_id: uuid.UUID
    offer_title: str
    reason: str


class RecommendationResultSchema(BaseModel):
    id: uuid.UUID
    rank: int
    rail_label: Optional[str] = None
    payment_method_id: Optional[uuid.UUID]
    offer_id: Optional[uuid.UUID]
    instant_discount: Decimal
    cashback_amount: Decimal
    reward_points_earned: int
    reward_monetary_value: Decimal
    processing_fee: Decimal
    convenience_fee: Decimal
    fuel_surcharge: Decimal = Decimal("0")
    gst_on_charges: Decimal
    emi_interest: Decimal
    immediate_savings: Decimal = Decimal("0")
    estimated_long_term_benefit: Decimal = Decimal("0")
    net_benefit: Decimal
    final_payable_amount: Decimal
    effective_benefit_pct: Decimal
    confidence_level: str
    explanation: Optional[str]
    conditions: list[str]
    is_recommended: bool
    is_conditional: bool = False
    data_source: str = "SmartCard Verified Database"
    last_verified_at: Optional[datetime] = None
    offer_valid_until: Optional[datetime] = None
    calculations: list[CalculationStepSchema] = []
    payment_method: Optional[PaymentMethodResponse] = None
    offer: Optional[OfferResponse] = None

    model_config = {"from_attributes": True}


class RecommendationQueryResponse(BaseModel):
    query_id: uuid.UUID
    amount: Decimal
    merchant_name: Optional[str]
    is_minor_safe_mode: bool = False
    recommendations: list[RecommendationResultSchema]
    best_recommendation: Optional[RecommendationResultSchema]
    excluded_offers: list[ExcludedOfferSchema] = []
    calculation_summary: dict[str, Any]


class EMIComparisonRequest(BaseModel):
    purchase_amount: Decimal = Field(gt=Decimal("0"))
    emi_months: int = Field(ge=3, le=60)
    annual_interest_rate: Decimal = Field(ge=Decimal("0"), le=Decimal("100"))
    processing_fee: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    foregone_cashback: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    foregone_reward_value: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))


class EMIComparisonResponse(BaseModel):
    purchase_amount: Decimal
    emi_months: int
    monthly_emi: Decimal
    total_payment: Decimal
    total_interest: Decimal
    processing_fee: Decimal
    gst_on_processing_fee: Decimal
    total_emi_cost: Decimal
    full_payment_net_cost: Decimal
    emi_additional_cost: Decimal
    is_emi_beneficial: bool
    recommendation_summary: str
    break_even_months: Optional[int]


# ---------------------------------------------------------------------------
# Analytics & Rewards schemas
# ---------------------------------------------------------------------------

class TransactionLogRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    merchant_name: Optional[str] = Field(default=None, max_length=500)
    merchant_id: Optional[uuid.UUID] = None
    payment_method_id: Optional[uuid.UUID] = None
    category_id: Optional[uuid.UUID] = None
    cashback_earned: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    reward_points_earned: int = Field(ge=0, default=0)
    discount_received: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    transaction_at: datetime


class TransactionResponse(BaseModel):
    id: uuid.UUID
    amount: Decimal
    merchant_name_raw: Optional[str]
    payment_method_id: Optional[uuid.UUID]
    category_id: Optional[uuid.UUID]
    cashback_earned: Decimal
    reward_points_earned: int
    discount_received: Decimal
    transaction_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class DashboardResponse(BaseModel):
    total_spent_this_month: Decimal
    total_savings_this_month: Decimal
    total_cashback_this_month: Decimal
    total_rewards_value_this_month: Decimal
    total_discounts_this_month: Decimal
    missed_savings_estimate: Decimal
    top_payment_method: Optional[str]
    total_transactions: int
    savings_rate_pct: Decimal


# ---------------------------------------------------------------------------
# Notification schemas
# ---------------------------------------------------------------------------

class NotificationResponse(BaseModel):
    id: uuid.UUID
    type: str
    title: str
    body: str
    offer_id: Optional[uuid.UUID]
    payment_method_id: Optional[uuid.UUID]
    is_read: bool
    scheduled_at: Optional[datetime]
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Assistant schemas
# ---------------------------------------------------------------------------

class ChatMessage(BaseModel):
    role: str = Field(pattern=r"^(user|assistant|system)$")
    content: str = Field(max_length=2000)


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_history: list[ChatMessage] = Field(default_factory=list, max_length=8)
    allow_public_lookup: bool = False
    use_connected_ai: bool = False


class AssistantKnowledgeSource(BaseModel):
    title: str
    url: str
    kind: str
    verified_at: Optional[str] = None
    retrieved_at: Optional[str] = None


class AssistantKnowledge(BaseModel):
    mode: str
    retrieved_at: str
    sources: list[AssistantKnowledgeSource] = Field(default_factory=list)


class AssistantChatResponse(BaseModel):
    reply: str
    intent: Optional[str] = None
    recommendation_query_id: Optional[uuid.UUID] = None
    recommendations: Optional[list[RecommendationResultSchema]] = None
    knowledge: Optional[AssistantKnowledge] = None


# ---------------------------------------------------------------------------
# Innovation Lab schemas
# ---------------------------------------------------------------------------

class InnovationProposalCreateRequest(BaseModel):
    code: str = Field(min_length=2, max_length=20)
    title: str = Field(min_length=3, max_length=255)
    category: str = Field(min_length=2, max_length=100)
    problem_solved: str
    target_users: str
    user_experience: str
    technical_feasibility: str
    required_integrations: str
    financial_benefit: str
    privacy_security_implications: str
    development_complexity: str
    testing_requirements: str
    priority: str
    implementation_phase: str
    status: str = "Planned"


class InnovationProposalResponse(InnovationProposalCreateRequest):
    id: uuid.UUID
    upvotes: int
    has_upvoted: bool = False
    vote_status: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Admin schemas
# ---------------------------------------------------------------------------

class AdminOfferVerifyRequest(BaseModel):
    verification_status: str
    notes: Optional[str] = None


class AdminStatsResponse(BaseModel):
    total_users: int
    total_offers: int
    verified_offers: int
    unverified_offers: int
    expired_offers: int = 0
    stale_offers: int = 0
    total_queries_today: int
    total_queries_all_time: int


class AuditLogResponse(BaseModel):
    id: uuid.UUID
    user_id: Optional[uuid.UUID]
    admin_id: Optional[uuid.UUID]
    action: str
    resource_type: str
    resource_id: Optional[str]
    ip_address: Optional[str]
    details: Optional[dict]
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Common pagination
# ---------------------------------------------------------------------------

class PaginatedResponse(BaseModel):
    items: list[Any]
    total: int
    page: int
    limit: int
    pages: int
