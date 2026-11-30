"""
Features 99–104: Ecosystem-Level Innovations
============================================
99. SmartCard Universal Shopping Passport
100. SmartCard Merchant Intelligence API
101. SmartCard Benefits Marketplace
102. SmartCard Universal Payment Graph
103. SmartCard Personal Intelligence API
104. SmartCard Global Payment Translator
"""
from __future__ import annotations

import hashlib
import secrets
from decimal import Decimal
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.banks import Bank, CardProduct
from app.models.ecosystem import ApiAccessGrant, LoyaltyProgramme, ShoppingPassport
from app.models.merchants import Merchant
from app.models.offers import Offer, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.recommendation.engine import RecommendationEngine


GLOBAL_RAILS = [
    {
        "region": "India",
        "rail": "UPI (Unified Payments Interface) & RuPay-on-UPI",
        "settlement": "Instant 24x7",
        "typical_fees": "Zero P2P/merchant fee for consumers; MDR waived on RuPay UPI < ₹2,000",
        "key_tip": "Avoid linking high-fee credit cards unless merchant QR accepts RuPay credit.",
    },
    {
        "region": "European Union (SEPA)",
        "rail": "SEPA Instant Credit Transfer & Bancontact / iDEAL / Bizum",
        "settlement": "Under 10 seconds (SEPA Instant)",
        "typical_fees": "Free / regulated parity with domestic euro transfers",
        "key_tip": "Always decline EUR->INR Dynamic Currency Conversion (DCC) at European POS terminals.",
    },
    {
        "region": "United Kingdom",
        "rail": "Faster Payments (FPS) & Open Banking Pay-by-Bank",
        "settlement": "Near-instant",
        "typical_fees": "Zero consumer transfer fee; UK debit cards common; Amex acceptance high in cities",
        "key_tip": "Watch UK/India card FX markups (typically 3.5% + 18% GST on Indian cards).",
    },
    {
        "region": "United States",
        "rail": "FedNow / ACH / Apple Pay / Visa & Amex Tap",
        "settlement": "Instant (FedNow) / 1–3 days (ACH)",
        "typical_fees": "Some merchants add 2%–3% credit card surcharges; contactless NFC ubiquitous",
        "key_tip": "Tipping + pre-authorisation holds on hotel/rental cards require higher available credit limit.",
    },
    {
        "region": "Brazil",
        "rail": "PIX",
        "settlement": "Instant 24x7",
        "typical_fees": "Free for individuals; QR-driven checkout",
        "key_tip": "Comparable to India's UPI; foreign cards often charge FX spread.",
    },
    {
        "region": "Singapore & Southeast Asia",
        "rail": "PayNow / SGQR / GrabPay / PromptPay (UPI-PayNow Corridor)",
        "settlement": "Instant",
        "typical_fees": "Direct UPI-PayNow cross-border remittances & QR acceptance expanding",
        "key_tip": "Compare UPI Global QR rate vs zero-forex card before tapping.",
    },
]

GLOBAL_GLOSSARY = [
    {"term": "DCC (Dynamic Currency Conversion)", "meaning": "Merchant POS/website offers to charge your card in your home currency (INR) instead of local currency using an inflated 4%–7% exchange rate."},
    {"term": "3DS2 (3-D Secure 2.0)", "meaning": "Strong Customer Authentication layer (OTP / biometric / passkey challenge) protecting online card checkouts."},
    {"term": "Interchange & MDR", "meaning": "Network fee split between issuing bank, card network (Visa/MC/RuPay), and merchant acquirer—never passed transparently unless disclosed as surcharge."},
    {"term": "Tokenisation (CoFT)", "meaning": "RBI-mandated Card-on-File Tokenisation replacing real 16-digit card numbers at merchants with device/merchant-scoped cryptographic tokens."},
    {"term": "Auth Hold / Pre-Auth", "meaning": "Temporary credit-limit block placed by hotels, fuel pumps, or car rentals that releases automatically after final settlement."},
]


class EcosystemIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.rec_engine = RecommendationEngine(db)

    # Feature 99: Universal Shopping Passport
    async def get_or_create_passport(self, user: User) -> ShoppingPassport:
        res = await self.db.execute(select(ShoppingPassport).where(ShoppingPassport.user_id == user.id))
        passport = res.scalar_one_or_none()
        if not passport:
            handle = f"{user.full_name.split()[0].lower()}-{str(user.id)[:6]}"
            passport = ShoppingPassport(
                user_id=user.id,
                preferred_rails=["UPI", "CREDIT_CARD"],
                loyalty_memberships=[],
                preferred_currency="INR",
                passport_handle=handle,
            )
            self.db.add(passport)
            await self.db.flush()
        return passport

    # Feature 102: Universal Payment Graph
    async def build_payment_graph(self, user_methods: list[PaymentMethod]) -> dict:
        banks = (await self.db.execute(select(Bank).limit(8))).scalars().all()
        cards = (await self.db.execute(select(CardProduct).limit(10))).scalars().all()
        merchants = (await self.db.execute(select(Merchant).limit(10))).scalars().all()
        offers = (
            await self.db.execute(
                select(Offer)
                .options(selectinload(Offer.bank), selectinload(Offer.merchant))
                .where(Offer.is_active == True, Offer.verification_status != VerificationStatus.EXPIRED)  # noqa: E712
                .limit(12)
            )
        ).scalars().all()

        nodes = []
        edges = []

        for b in banks:
            nodes.append({"id": f"bank-{b.id}", "type": "BANK", "label": b.short_name})

        for cp in cards:
            nodes.append({"id": f"card-{cp.id}", "type": "CARD_PRODUCT", "label": cp.name})
            edges.append({"from": f"bank-{cp.bank_id}", "to": f"card-{cp.id}", "relation": "ISSUES"})

        for pm in user_methods:
            nodes.append({"id": f"pm-{pm.id}", "type": "USER_METHOD", "label": pm.nickname or pm.type.value})
            if pm.card_product_id:
                edges.append({"from": f"pm-{pm.id}", "to": f"card-{pm.card_product_id}", "relation": "INSTANCE_OF"})
            elif pm.bank_id:
                edges.append({"from": f"pm-{pm.id}", "to": f"bank-{pm.bank_id}", "relation": "LINKED_TO"})

        for m in merchants:
            nodes.append({"id": f"merch-{m.id}", "type": "MERCHANT", "label": m.name})

        for o in offers:
            nodes.append({"id": f"offer-{o.id}", "type": "OFFER", "label": o.title[:48]})
            if o.bank_id:
                edges.append({"from": f"bank-{o.bank_id}", "to": f"offer-{o.id}", "relation": "SPONSORS"})
            if o.merchant_id:
                edges.append({"from": f"offer-{o.id}", "to": f"merch-{o.merchant_id}", "relation": "APPLIES_AT"})

        return {
            "stats": {
                "nodes": len(nodes),
                "edges": len(edges),
                "banks": len(banks),
                "cards": len(cards),
                "merchants": len(merchants),
                "active_offers": len(offers),
            },
            "nodes": nodes,
            "edges": edges,
        }

    # Feature 100 & 103: API Access Grants (Merchant & Personal Intelligence APIs)
    async def create_api_grant(
        self,
        user_id,
        grant_type: str,
        app_name: str,
        scopes: list[str],
        allowed_domain: Optional[str] = None,
    ) -> tuple[ApiAccessGrant, str]:
        raw_token = f"sc_{grant_type.lower()}_{secrets.token_urlsafe(24)}"
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        grant = ApiAccessGrant(
            user_id=user_id,
            grant_type=grant_type.upper(),
            app_name=app_name,
            allowed_domain=allowed_domain,
            scopes=scopes,
            token_prefix=raw_token[:14],
            token_hash=token_hash,
            is_active=True,
        )
        self.db.add(grant)
        await self.db.flush()
        return grant, raw_token

    async def verify_api_grant(self, raw_token: str, required_type: str) -> Optional[ApiAccessGrant]:
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        res = await self.db.execute(
            select(ApiAccessGrant).where(
                ApiAccessGrant.token_hash == token_hash,
                ApiAccessGrant.is_active == True,  # noqa: E712
                ApiAccessGrant.grant_type == required_type.upper(),
            )
        )
        return res.scalar_one_or_none()

    # Feature 101: Benefits Marketplace
    async def get_benefits_marketplace(self, category: Optional[str] = None) -> dict:
        off_res = await self.db.execute(
            select(Offer)
            .options(selectinload(Offer.bank), selectinload(Offer.merchant))
            .where(Offer.is_active == True, Offer.verification_status == VerificationStatus.VERIFIED)  # noqa: E712
            .limit(30)
        )
        loy_res = await self.db.execute(select(LoyaltyProgramme))

        offers = list(off_res.scalars().all())
        loyalties = list(loy_res.scalars().all())

        if category:
            c_up = category.upper()
            offers = [o for o in offers if not o.applicable_categories or c_up in [str(x).upper() for x in o.applicable_categories]]
            loyalties = [l for l in loyalties if l.category.upper() == c_up]

        return {
            "verified_offers": [
                {
                    "id": str(o.id),
                    "title": o.title,
                    "bank": o.bank.short_name if o.bank else "Universal",
                    "merchant": o.merchant.name if o.merchant else "Multiple Merchants",
                    "offer_type": o.offer_type.value,
                    "valid_until": o.valid_until.isoformat(),
                    "source_url": o.source_url,
                }
                for o in offers
            ],
            "loyalty_programmes": [
                {
                    "id": str(l.id),
                    "name": l.name,
                    "merchant_name": l.merchant_name,
                    "category": l.category,
                    "annual_cost_inr": float(l.annual_cost_inr),
                    "earn_rate_pct": float(l.earn_rate_pct),
                    "key_perks": l.key_perks,
                    "source_url": l.source_url,
                }
                for l in loyalties
            ],
        }

    # Feature 104: Global Payment Translator
    def get_global_payment_guide(self, query: Optional[str] = None) -> dict:
        rails = GLOBAL_RAILS
        terms = GLOBAL_GLOSSARY
        if query:
            q = query.lower()
            rails = [r for r in rails if q in r["region"].lower() or q in r["rail"].lower() or q in r["key_tip"].lower()]
            terms = [t for t in terms if q in t["term"].lower() or q in t["meaning"].lower()]
        return {"rails": rails, "glossary": terms}
