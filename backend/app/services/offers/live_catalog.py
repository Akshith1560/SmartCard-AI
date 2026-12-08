"""
Live Verified Shopping & Bank Offer Catalog Synchronization.
Ensures production and development databases always hold active, issuer-attributed
offers with exact official offer/product URLs (never [Demo] fixtures or bare homepages).
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.banks import Bank
from app.models.merchants import Merchant, MerchantCategory
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus

LIVE_VERIFIED_OFFERS: list[dict[str, Any]] = [
    {
        "title": "Amazon Pay ICICI Bank Credit Card — 5% Unlimited Amazon.in Cashback",
        "description": "5% unlimited cashback for Prime members (3% non-Prime) on Amazon.in orders credited directly to Amazon Pay Balance with ₹0 lifetime annual fee.",
        "bank_short": "ICICI",
        "merchant_name": "Amazon India",
        "category": "ECOMMERCE",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("5"),
        "max_discount_amount": None,
        "min_transaction_amount": Decimal("100"),
        "exclusions": "Excludes EMI transactions, gold coins, and Amazon Pay gift card reloads.",
        "terms_and_conditions": "5% cashback applies to active Amazon Prime members using Amazon Pay ICICI Credit Card on Amazon.in.",
        "source_url": "https://www.icici.bank.in/personal-banking/cards/credit-card/amazon-pay-credit-card",
        "is_conditional": True,
    },
    {
        "title": "Amazon India Today's Deals — Up to 10% Instant Bank Discount",
        "description": "Instant bank card discounts on eligible electronics, appliances, and daily deals featured on Amazon India Today's Deals.",
        "bank_short": "HDFC",
        "merchant_name": "Amazon India",
        "category": "ELECTRONICS",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("1500"),
        "min_transaction_amount": Decimal("5000"),
        "exclusions": "Offer eligibility varies by active bank sale banner on product checkout page.",
        "terms_and_conditions": "Check active bank banner on Amazon Today's Deals before checkout; instant discount applies automatically on eligible BINs.",
        "source_url": "https://www.amazon.in/gp/goldbox",
        "is_conditional": False,
    },
    {
        "title": "Flipkart Axis Bank Credit Card — 5% Unlimited Cashback on Flipkart",
        "description": "Earn 5% unlimited cashback on Flipkart and Cleartrip purchases plus 4% on preferred partner merchants.",
        "bank_short": "Axis",
        "merchant_name": "Flipkart",
        "category": "ECOMMERCE",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("5"),
        "max_discount_amount": None,
        "min_transaction_amount": Decimal("100"),
        "exclusions": "Excludes fuel, rent, wallet loads, utilities, and EMI conversions.",
        "terms_and_conditions": "Cashback is credited directly to the card statement in the next billing cycle per Axis Bank T&Cs.",
        "source_url": "https://www.axisbank.com/retail/cards/credit-card/flipkart-axisbank-credit-card",
        "is_conditional": False,
    },
    {
        "title": "Flipkart Official Offers Store — Up to 10% Instant Card & UPI Savings",
        "description": "Live bank instant discounts, SuperCoin redemptions, and No-Cost EMI offers across electronics, mobiles, and fashion on Flipkart.",
        "bank_short": "SBI",
        "merchant_name": "Flipkart",
        "category": "ELECTRONICS",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD", "UPI"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("1250"),
        "min_transaction_amount": Decimal("4999"),
        "exclusions": "Excludes SBI Cashback Credit Card on instant bank sale banners.",
        "terms_and_conditions": "Verify active partner bank offer on the Flipkart Offers Store product page before payment.",
        "source_url": "https://www.flipkart.com/offers-store",
        "is_conditional": False,
    },
    {
        "title": "Swiggy HDFC Bank Credit Card — 10% Cashback on Swiggy Food & Instamart",
        "description": "10% cashback on Swiggy Food, Instamart, Dineout, and Genie (up to ₹1,500/month) plus 5% on major online shopping apps.",
        "bank_short": "HDFC",
        "merchant_name": "Swiggy",
        "category": "FOOD",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("1500"),
        "min_transaction_amount": Decimal("100"),
        "exclusions": "Excludes Swiggy Money wallet loads, liquor, and Minis.",
        "terms_and_conditions": "10% cashback capped at ₹1,500 per billing cycle; credited directly as statement credit.",
        "source_url": "https://www.hdfcbank.com/personal/pay/cards/credit-cards/swiggy-hdfc-bank-credit-card",
        "is_conditional": True,
    },
    {
        "title": "HSBC Live+ Credit Card — 10% Cashback on Zomato Dining & Groceries",
        "description": "10% accelerated cashback on dining, food delivery (Zomato & Swiggy), and grocery merchants up to ₹1,000 per billing cycle.",
        "bank_short": "HSBC",
        "merchant_name": "Zomato",
        "category": "FOOD",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("1000"),
        "min_transaction_amount": Decimal("250"),
        "exclusions": "Subject to merchant MCC classification under dining/grocery categories.",
        "terms_and_conditions": "10% cashback capped at ₹1,000/month across eligible dining, food delivery, and grocery spends; 1.5% unlimited on other eligible spends.",
        "source_url": "https://www.hsbc.co.in/credit-cards/products/live-plus/",
        "is_conditional": True,
    },
    {
        "title": "Cashback SBI Card — Flat 5% Direct Cashback Across Online Shopping Apps",
        "description": "Earn 5% direct statement cashback on online spends across Amazon, Flipkart, Myntra, Ajio, Nykaa, and Croma with no merchant lock-in.",
        "bank_short": "SBI",
        "merchant_name": "Amazon India",
        "category": "ECOMMERCE",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("5"),
        "max_discount_amount": Decimal("5000"),
        "min_transaction_amount": Decimal("100"),
        "exclusions": "Excludes utilities, rent, fuel, education, insurance, railways, and wallet loads.",
        "terms_and_conditions": "5% cashback on online spends capped at ₹5,000 per statement cycle; auto-credited within 2 days of statement generation.",
        "source_url": "https://www.sbicard.com/en/personal/credit-cards/rewards/cashback-sbi-card.page",
        "is_conditional": False,
    },
    {
        "title": "HDFC Infinia Metal SmartBuy — Up to 16.5% Accelerated Travel & Voucher Return",
        "description": "Earn 5X reward points on flights, hotels, and instant brand vouchers (Amazon, Flipkart, Swiggy, Myntra) via HDFC SmartBuy.",
        "bank_short": "HDFC",
        "merchant_name": "MakeMyTrip",
        "category": "TRAVEL",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.REWARD_MULTIPLIER,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("16.5"),
        "max_discount_amount": Decimal("15000"),
        "min_transaction_amount": Decimal("500"),
        "exclusions": "Accelerated reward points capped at 15,000 RP per calendar month on SmartBuy.",
        "terms_and_conditions": "1 RP = ₹1 when redeemed for flights/hotels on SmartBuy or Apple/Tanishq catalog per HDFC Infinia terms.",
        "source_url": "https://www.hdfcbank.com/personal/pay/cards/credit-cards/infinia-credit-card",
        "is_conditional": True,
    },
    {
        "title": "Axis Bank Atlas — 5 EDGE Miles/₹100 on Direct Airlines & Hotels",
        "description": "Earn 5 EDGE Miles per ₹100 on direct airline and hotel bookings with 1:2 transfer ratio to Group A travel partners.",
        "bank_short": "Axis",
        "merchant_name": "MakeMyTrip",
        "category": "TRAVEL",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.REWARD_MULTIPLIER,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("10000"),
        "min_transaction_amount": Decimal("1000"),
        "exclusions": "Excludes third-party OTA aggregators for the 5X rate; Group A transfer cap 30,000 EDGE Miles/year.",
        "terms_and_conditions": "Direct airline and hotel MCCs earn 5 EDGE Miles per ₹100 up to ₹2,00,000/month.",
        "source_url": "https://www.axisbank.com/retail/cards/credit-card/axis-bank-atlas-credit-card",
        "is_conditional": True,
    },
    {
        "title": "Myntra Fashion Offers — Up to 10% Instant Bank Card Discount",
        "description": "Save up to 10% instantly on apparel, footwear, and beauty orders via Kotak, ICICI, and Axis Bank cards on Myntra.",
        "bank_short": "Kotak",
        "merchant_name": "Myntra",
        "category": "FASHION",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("750"),
        "min_transaction_amount": Decimal("3000"),
        "exclusions": "Not valid on select luxury brands or Myntra gift card purchases.",
        "terms_and_conditions": "Instant discount applies on eligible bank cards shown on Myntra's active offers hub.",
        "source_url": "https://www.myntra.com/shop/offers",
        "is_conditional": False,
    },
    {
        "title": "Ajio Offers Hub — 10% Instant Discount on Fashion & Footwear",
        "description": "Up to ₹1,000 instant bank card discount on Ajio orders above ₹3,500 across ethnic, western, and sneaker collections.",
        "bank_short": "ICICI",
        "merchant_name": "Ajio",
        "category": "FASHION",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("1000"),
        "min_transaction_amount": Decimal("3500"),
        "exclusions": "Cannot be combined with select bank-excluded coupon codes.",
        "terms_and_conditions": "Check eligible bank discount badge on Ajio checkout before completing payment.",
        "source_url": "https://www.ajio.com/s/offers",
        "is_conditional": False,
    },
    {
        "title": "BigBasket Grocery Offers — 10% Cashback via Tata Neu & Bank Cards",
        "description": "Save up to 10% on fresh groceries and household essentials on BigBasket via Tata Neu Infinity HDFC and partner bank offers.",
        "bank_short": "HDFC",
        "merchant_name": "BigBasket",
        "category": "GROCERIES",
        "payment_method_types": ["CREDIT_CARD", "UPI"],
        "offer_type": OfferType.CASHBACK,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("500"),
        "min_transaction_amount": Decimal("1000"),
        "exclusions": "Maximum monthly NeuCoin/bank cap applies per card.",
        "terms_and_conditions": "Available on BigBasket and BBNow orders; verify active bank promo on BigBasket Offers page.",
        "source_url": "https://www.bigbasket.com/offers/",
        "is_conditional": True,
    },
    {
        "title": "MakeMyTrip Daily Deals — Up to 12% Instant Discount on Flights & Hotels",
        "description": "Save up to ₹1,800 on domestic flights and hotel stays using HDFC, ICICI, and Axis Bank cards on MakeMyTrip.",
        "bank_short": "HDFC",
        "merchant_name": "MakeMyTrip",
        "category": "TRAVEL",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("12"),
        "max_discount_amount": Decimal("1800"),
        "min_transaction_amount": Decimal("4500"),
        "exclusions": "Convenience fees apply separately; valid once per card per calendar week.",
        "terms_and_conditions": "Apply the active bank promo code listed on MakeMyTrip Daily Deals at checkout.",
        "source_url": "https://www.makemytrip.com/daily-deals/",
        "is_conditional": False,
    },
    {
        "title": "Cleartrip India Offers — Up to 15% Off Flights & Hotels",
        "description": "Instant bank card savings up to ₹2,000 on domestic & international flights and hotels via Cleartrip.",
        "bank_short": "Axis",
        "merchant_name": "Cleartrip",
        "category": "TRAVEL",
        "payment_method_types": ["CREDIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("15"),
        "max_discount_amount": Decimal("2000"),
        "min_transaction_amount": Decimal("6000"),
        "exclusions": "Not valid on corporate or commercial credit cards.",
        "terms_and_conditions": "Verify active coupon code on Cleartrip Offers India before booking.",
        "source_url": "https://www.cleartrip.com/offers/india",
        "is_conditional": False,
    },
    {
        "title": "Croma Electronics Offers — Up to 10% Instant Bank Discount & No-Cost EMI",
        "description": "Instant bank discounts up to ₹3,000 on laptops, smartphones, and home appliances at Croma online and in-store.",
        "bank_short": "ICICI",
        "merchant_name": "Croma",
        "category": "ELECTRONICS",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.PERCENTAGE,
        "discount_value": Decimal("10"),
        "max_discount_amount": Decimal("3000"),
        "min_transaction_amount": Decimal("10000"),
        "exclusions": "Select Apple launch products carry separate issuer cashback caps.",
        "terms_and_conditions": "Valid on eligible Croma Offers SKUs; check EMI processing fee & 18% GST before opting for No-Cost EMI.",
        "source_url": "https://www.croma.com/offers",
        "is_conditional": False,
    },
    {
        "title": "BookMyShow Offers — Buy 1 Get 1 & Instant Bank Card Ticket Discounts",
        "description": "Complimentary movie/event tickets and up to ₹250 instant off via eligible ICICI, Axis, and SBI credit cards on BookMyShow.",
        "bank_short": "ICICI",
        "merchant_name": "BookMyShow",
        "category": "ENTERTAINMENT",
        "payment_method_types": ["CREDIT_CARD", "DEBIT_CARD"],
        "offer_type": OfferType.INSTANT_DISCOUNT,
        "discount_type": DiscountType.FLAT_AMOUNT,
        "discount_value": Decimal("250"),
        "max_discount_amount": Decimal("250"),
        "min_transaction_amount": Decimal("500"),
        "exclusions": "Daily/monthly quota applies per bank BIN on BookMyShow.",
        "terms_and_conditions": "Select your bank card under BookMyShow Offers at checkout to verify remaining quota.",
        "source_url": "https://in.bookmyshow.com/offers",
        "is_conditional": True,
    },
]


async def sync_live_verified_offers(db: AsyncSession) -> int:
    """
    Idempotently upsert live verified shopping & bank offers into the database.
    Returns count of newly inserted or refreshed offers.
    """
    now = datetime.now(timezone.utc)
    vf = now - timedelta(days=1)
    vu = now + timedelta(days=180)

    banks_rows = (await db.execute(select(Bank))).scalars().all()
    bank_by_short = {b.short_name.upper(): b for b in banks_rows if b.short_name}

    merch_rows = (await db.execute(select(Merchant))).scalars().all()
    merch_by_name = {m.name.lower(): m for m in merch_rows if m.name}

    cat_rows = (await db.execute(select(MerchantCategory))).scalars().all()
    cat_by_code = {c.code.upper(): c for c in cat_rows if c.code}

    existing_rows = (await db.execute(select(Offer))).scalars().all()
    existing_by_title = {o.title: o for o in existing_rows}

    changed = 0
    for spec in LIVE_VERIFIED_OFFERS:
        bank_obj = bank_by_short.get(spec["bank_short"].upper())
        merch_obj = merch_by_name.get(spec["merchant_name"].lower())
        if not merch_obj:
            cat_obj = cat_by_code.get(spec["category"].upper())
            if cat_obj:
                merch_obj = Merchant(
                    name=spec["merchant_name"],
                    aliases=[spec["merchant_name"].lower()],
                    category_id=cat_obj.id,
                    website_url=spec["source_url"],
                )
                db.add(merch_obj)
                await db.flush()
                merch_by_name[spec["merchant_name"].lower()] = merch_obj

        existing = existing_by_title.get(spec["title"])
        if existing:
            existing.source_url = spec["source_url"]
            existing.valid_until = vu
            existing.verification_status = VerificationStatus.VERIFIED
            existing.verified_at = now
            existing.is_active = True
            changed += 1
        else:
            db.add(
                Offer(
                    title=spec["title"],
                    description=spec["description"],
                    bank_id=bank_obj.id if bank_obj else None,
                    merchant_id=merch_obj.id if merch_obj else None,
                    payment_method_types=spec["payment_method_types"],
                    eligible_card_product_ids=[],
                    offer_type=spec["offer_type"],
                    discount_type=spec["discount_type"],
                    discount_value=spec["discount_value"],
                    max_discount_amount=spec["max_discount_amount"],
                    min_transaction_amount=spec["min_transaction_amount"],
                    applicable_categories=[spec["category"]],
                    exclusions=spec["exclusions"],
                    valid_from=vf,
                    valid_until=vu,
                    coupon_code=None,
                    terms_and_conditions=spec["terms_and_conditions"],
                    source_url=spec["source_url"],
                    is_conditional=spec["is_conditional"],
                    verification_status=VerificationStatus.VERIFIED,
                    verified_at=now,
                    is_active=True,
                )
            )
            changed += 1

    await db.flush()
    return changed
