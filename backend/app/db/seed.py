"""
SmartCard AI — Rich Indian Financial Demonstration Seed Data
============================================================
Seeds 15 banks, 30+ card products, reward programmes & valuations,
merchants & MCC categories, 55+ clearly labelled demonstration offers
(Credit, Debit, UPI, Wallet, Gift Card, No-Cost EMI, Regular EMI),
demo user (`demo@smartcard.ai` / `SmartCard@2024`),
admin user (`admin@smartcard.ai` / `Admin@SmartCard2024`),
and 10 Innovation Lab proposals.
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import get_password_hash
from app.db.base import AsyncSessionLocal, create_all_tables
from app.models.analytics import SavingsRecord, UserTransaction
from app.models.audit import InnovationProposal
from app.models.ecosystem import (
    BenefitChangeLog,
    LoyaltyProgramme,
    MerchantPaymentAcceptance,
    PromoCalendarEvent,
    ReceiptReconciliation,
    RecommendationBiasAudit,
    ShoppingPassport,
)
from app.models.banks import (
    Bank,
    CardBenefit,
    CardCategory,
    CardNetwork,
    CardProduct,
    RewardProgramme,
    RewardType,
    RewardValuation,
)
from app.models.merchants import Merchant, MerchantCategory
from app.models.nextgen import (
    CashExpenseRecord,
    HouseholdGroup,
    HouseholdMember,
    HouseholdPlannedPurchase,
    OfferConflictRecord,
    PaymentMandate,
    PaymentRecordVaultItem,
    PriceHistoryRecord,
    ProductCatalogItem,
    ProviderHealthStatus,
)
from app.models.ai_ecosystem import AIModelConfig, FinancialDataReviewItem
from app.models.notifications import Notification, NotificationType
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.models.payment_methods import CardNetwork as PMNetwork, PaymentMethod, PaymentMethodType
from app.models.users import AdminUser, User, UserPreferences


async def seed_if_empty(db: AsyncSession) -> None:
    # Startup must never populate production with public demo credentials or synthetic offers.
    if settings.ENVIRONMENT.strip().lower() == "production":
        return
    count = (await db.execute(select(func.count(Bank.id)))).scalar() or 0
    if count > 0:
        return
    await run_seed(db)


async def run_seed(db: AsyncSession) -> None:
    # Defense in depth for direct callers of the demo seeder.
    if settings.ENVIRONMENT.strip().lower() == "production":
        raise RuntimeError("Demonstration data seeding is forbidden in production.")
    now = datetime.now(timezone.utc)

    # 1. Users (Demo + Admin + UPI-only)
    demo_user = User(
        email="demo@smartcard.ai",
        phone="+919876543210",
        hashed_password=get_password_hash("SmartCard@2024"),
        full_name="Aarav Mehta",
        date_of_birth=datetime(1996, 5, 14, tzinfo=timezone.utc),
        is_verified=True,
        is_admin=False,
        consent_data_processing=True,
        consent_marketing=False,
    )
    admin_user = User(
        email="admin@smartcard.ai",
        phone="+919876500001",
        hashed_password=get_password_hash("Admin@SmartCard2024"),
        full_name="SmartCard Admin",
        date_of_birth=datetime(1990, 1, 10, tzinfo=timezone.utc),
        is_verified=True,
        is_admin=True,
        consent_data_processing=True,
        consent_marketing=False,
    )
    upi_user = User(
        email="upi.student@smartcard.ai",
        hashed_password=get_password_hash("Student@2024"),
        full_name="Diya Nair",
        date_of_birth=datetime(2004, 8, 22, tzinfo=timezone.utc),
        is_verified=True,
        is_admin=False,
        consent_data_processing=True,
        consent_marketing=False,
    )
    db.add_all([demo_user, admin_user, upi_user])
    await db.flush()

    db.add_all([
        UserPreferences(user_id=demo_user.id, theme="system", employment_type="Salaried", preferred_categories=["ELECTRONICS", "FOOD", "TRAVEL"]),
        UserPreferences(user_id=admin_user.id, theme="dark", employment_type="Admin"),
        UserPreferences(user_id=upi_user.id, theme="light", employment_type="Student", upi_only_mode=True),
        AdminUser(user_id=admin_user.id, role="SUPER_ADMIN", permissions=["*"]),
    ])

    # 2. Banks (15 Indian banks/issuers)
    bank_defs = [
        ("State Bank of India", "SBI", "https://www.sbicard.com"),
        ("HDFC Bank", "HDFC", "https://www.hdfcbank.com"),
        ("ICICI Bank", "ICICI", "https://www.icicibank.com"),
        ("Axis Bank", "Axis", "https://www.axisbank.com"),
        ("Kotak Mahindra Bank", "Kotak", "https://www.kotak.com"),
        ("Yes Bank", "Yes", "https://www.yesbank.in"),
        ("IndusInd Bank", "IndusInd", "https://www.indusind.com"),
        ("RBL Bank", "RBL", "https://www.rblbank.com"),
        ("IDFC FIRST Bank", "IDFC", "https://www.idfcfirstbank.com"),
        ("Federal Bank", "Federal", "https://www.federalbank.co.in"),
        ("AU Small Finance Bank", "AU", "https://www.aubank.in"),
        ("Standard Chartered", "SCB", "https://www.sc.com/in"),
        ("Citibank India", "Citi", "https://www.online.citibank.co.in"),
        ("American Express", "Amex", "https://www.americanexpress.com/en-in"),
        ("HSBC India", "HSBC", "https://www.hsbc.co.in"),
    ]
    banks: dict[str, Bank] = {}
    for name, short, url in bank_defs:
        b = Bank(name=name, short_name=short, website_url=url, is_active=True)
        db.add(b)
        banks[short] = b
    await db.flush()

    # 3. Reward Programmes & Valuations
    prog_specs = [
        ("HDFC", "HDFC Reward Points", "Reward Points", 24, 500, Decimal("99"), [
            ("Statement Cash Credit", Decimal("0.20"), Decimal("1.00"), "Minimum 2,500 points required"),
            ("SmartBuy Flights & Hotels", Decimal("0.50"), Decimal("0.85"), "Up to 70% payable via points"),
            ("Airmiles Transfer", Decimal("0.50"), Decimal("0.75"), "Airline partner limits apply"),
        ]),
        ("SBI", "SBI Card Rewardz", "Reward Points", 24, 2000, Decimal("99"), [
            ("Cash Credit", Decimal("0.25"), Decimal("0.95"), "In multiples of 2,000 points"),
            ("Brand Gift Vouchers", Decimal("0.25"), Decimal("0.90"), "Instant digital redemption"),
        ]),
        ("Axis", "Axis EDGE REWARDS", "EDGE Points", 36, 300, Decimal("99"), [
            ("EDGE Catalogue Vouchers", Decimal("0.20"), Decimal("0.90"), "₹99 + GST redemption fee"),
            ("Airline Partner Miles", Decimal("0.40"), Decimal("0.75"), "5:4 transfer ratio on select tiers"),
        ]),
        ("Amex", "Membership Rewards", "MR Points", None, 1000, Decimal("0"), [
            ("18K / 24K Gold Collection", Decimal("0.35"), Decimal("0.90"), "Points never expire"),
            ("Marriott / Airline Transfer", Decimal("0.50"), Decimal("0.80"), "Best value for travel"),
        ]),
    ]
    for short, pname, curr, exp_m, min_pts, fee, vals in prog_specs:
        rp = RewardProgramme(
            bank_id=banks[short].id,
            name=pname,
            point_currency_name=curr,
            expiry_months=exp_m,
            min_redemption_points=min_pts,
            redemption_fee_inr=fee,
        )
        db.add(rp)
        await db.flush()
        for mode, val, real_f, lim in vals:
            db.add(
                RewardValuation(
                    programme_id=rp.id,
                    redemption_mode=mode,
                    inr_per_point=val,
                    realisability_factor=real_f,
                    limitations=lim,
                )
            )

    # 4. Card Products (30 cards across categories & issuers)
    card_specs = [
        ("HDFC", "HDFC Millennia Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 1000, 100000, RewardType.CASHBACK, "1.0", 1000, "1.0", False, True, "Cashback points cap ₹1,000/month"),
        ("HDFC", "HDFC Regalia Gold Credit Card", CardCategory.PREMIUM, CardNetwork.VISA, 2500, 400000, RewardType.POINTS, "2.66", 5000, "0.50", False, True, "Best redeemed on SmartBuy flights"),
        ("HDFC", "HDFC Infinia Metal Edition", CardCategory.SUPER_PREMIUM, CardNetwork.VISA, 12500, 1000000, RewardType.POINTS, "3.33", 15000, "1.00", False, True, "1 point = ₹1 on SmartBuy travel"),
        ("HDFC", "HDFC Swiggy Credit Card", CardCategory.STANDARD, CardNetwork.MASTERCARD, 500, 200000, RewardType.CASHBACK, "1.0", 1500, "1.0", False, False, "10% Swiggy, 5% online MCCs"),
        ("HDFC", "HDFC Tata Neu Infinity RuPay", CardCategory.PREMIUM, CardNetwork.RUPAY, 1499, 300000, RewardType.POINTS, "1.5", 3000, "1.00", False, True, "1.5% on UPI via Tata Neu"),
        ("HDFC", "HDFC EasyShop Platinum Debit", CardCategory.BASIC, CardNetwork.VISA, 750, None, RewardType.CASHBACK, "1.0", 750, "1.0", False, False, "1% CashBack Points on telecom/utilities"),
        ("SBI", "SBI Cashback Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 999, 200000, RewardType.CASHBACK, "5.0", 5000, "1.0", False, True, "5% online cashback capped at ₹5,000/month"),
        ("SBI", "SBI SimplyCLICK Credit Card", CardCategory.BASIC, CardNetwork.VISA, 499, 100000, RewardType.POINTS, "1.25", 2500, "0.25", False, True, "10X on partner merchants"),
        ("SBI", "SBI SimplySAVE RuPay Card", CardCategory.BASIC, CardNetwork.RUPAY, 499, 100000, RewardType.POINTS, "1.0", 2000, "0.25", False, True, "UPI-enabled RuPay variant"),
        ("SBI", "SBI Prime Credit Card", CardCategory.PREMIUM, CardNetwork.VISA, 2999, 300000, RewardType.POINTS, "2.0", 4000, "0.25", False, True, "Dining & grocery 10 pts/₹100"),
        ("ICICI", "Amazon Pay ICICI Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 0, None, RewardType.CASHBACK, "1.0", None, "1.0", True, True, "5% Amazon Prime / 3% non-Prime / 1% others"),
        ("ICICI", "ICICI Coral RuPay Credit Card", CardCategory.STANDARD, CardNetwork.RUPAY, 500, 150000, RewardType.POINTS, "2.0", 2000, "0.25", False, True, "UPI scan-and-pay eligible"),
        ("ICICI", "ICICI Sapphiro Credit Card", CardCategory.SUPER_PREMIUM, CardNetwork.MASTERCARD, 6500, 600000, RewardType.POINTS, "2.0", 6000, "0.25", False, True, "BookMyShow BOGO & lounge perks"),
        ("ICICI", "ICICI Expressions Debit Card", CardCategory.BASIC, CardNetwork.VISA, 499, None, RewardType.POINTS, "0.5", 500, "0.25", False, False, "Debit reward points"),
        ("Axis", "Axis Bank ACE Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 499, 200000, RewardType.CASHBACK, "1.5", 4000, "1.0", False, True, "5% GPay utilities, 4% Swiggy/Zomato"),
        ("Axis", "Flipkart Axis Bank Credit Card", CardCategory.STANDARD, CardNetwork.MASTERCARD, 500, 350000, RewardType.CASHBACK, "1.0", 4000, "1.0", False, True, "5% Flipkart cashback"),
        ("Axis", "Axis Bank Atlas Credit Card", CardCategory.PREMIUM, CardNetwork.VISA, 5000, None, RewardType.MILES, "2.0", 10000, "0.90", False, False, "2 EDGE Miles/₹100; 5 Miles on travel"),
        ("Axis", "Axis Bank Airtel Credit Card", CardCategory.STANDARD, CardNetwork.RUPAY, 500, 200000, RewardType.CASHBACK, "1.0", 2000, "1.0", False, True, "25% Airtel, 10% Swiggy/Zomato/BigBasket"),
        ("Kotak", "Kotak 811 #DreamDifferent Card", CardCategory.BASIC, CardNetwork.VISA, 0, None, RewardType.POINTS, "1.0", 1000, "0.25", True, True, "Zero annual fee starter card"),
        ("Kotak", "Kotak League Platinum Card", CardCategory.STANDARD, CardNetwork.RUPAY, 499, 50000, RewardType.POINTS, "2.0", 2000, "0.25", False, True, "4X on ₹150 spend slabs"),
        ("Yes", "Yes Bank Kiwi RuPay Credit Card", CardCategory.STANDARD, CardNetwork.RUPAY, 0, None, RewardType.CASHBACK, "1.0", 1500, "1.0", True, False, "UPI QR cashback on RuPay rail"),
        ("Yes", "Yes Bank Marquee Credit Card", CardCategory.SUPER_PREMIUM, CardNetwork.MASTERCARD, 4999, 500000, RewardType.POINTS, "4.5", 10000, "0.25", False, True, "High online earn rate"),
        ("IndusInd", "IndusInd Legend Credit Card", CardCategory.PREMIUM, CardNetwork.VISA, 0, None, RewardType.POINTS, "1.0", 3000, "0.50", True, True, "Weekend 2X reward points"),
        ("IndusInd", "IndusInd EazyDiner Platinum", CardCategory.STANDARD, CardNetwork.VISA, 1999, None, RewardType.POINTS, "2.0", 3000, "0.20", False, False, "Instant dining discount"),
        ("RBL", "RBL ShopRite Credit Card", CardCategory.BASIC, CardNetwork.MASTERCARD, 500, 100000, RewardType.POINTS, "1.0", 1000, "0.25", False, True, "5% valueback on groceries"),
        ("IDFC", "IDFC FIRST Millennia Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 0, None, RewardType.POINTS, "1.0", 2500, "0.25", True, True, "Lifetime free, points never expire"),
        ("IDFC", "IDFC FIRST Wealth Credit Card", CardCategory.SUPER_PREMIUM, CardNetwork.VISA, 0, None, RewardType.POINTS, "1.5", 5000, "0.25", True, True, "10X above ₹20k/month"),
        ("Federal", "Federal Bank Scapia Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 0, None, RewardType.POINTS, "2.0", 5000, "0.20", True, False, "Zero forex markup, travel coins"),
        ("AU", "AU LIT Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 0, None, RewardType.POINTS, "1.0", 2000, "0.25", True, True, "Customisable paid feature packs"),
        ("Amex", "Amex Membership Rewards Card", CardCategory.PREMIUM, CardNetwork.AMEX, 4500, 150000, RewardType.POINTS, "2.0", 5000, "0.35", False, False, "1,000 bonus MR pts on 4×₹1,500 txns"),
        ("HSBC", "HSBC Live+ Credit Card", CardCategory.STANDARD, CardNetwork.VISA, 999, 200000, RewardType.CASHBACK, "1.5", 1000, "1.0", False, True, "10% dining/food/grocery up to ₹1,000/mo"),
        ("SCB", "Standard Chartered Smart Card", CardCategory.STANDARD, CardNetwork.VISA, 499, 120000, RewardType.CASHBACK, "2.0", 1000, "1.0", False, False, "2% online cashback"),
    ]
    cards: dict[str, CardProduct] = {}
    for bshort, cname, cat, net, fee, waiver, rtype, rrate, rcap, ptval, ltf, fuel_w, restr in card_specs:
        is_zero_fx = "Scapia" in cname
        cp = CardProduct(
            bank_id=banks[bshort].id,
            name=cname,
            category=cat,
            network=net,
            annual_fee=Decimal(str(fee)),
            joining_fee=Decimal(str(fee)),
            annual_fee_waiver_spend=Decimal(str(waiver)) if waiver else None,
            reward_type=rtype,
            reward_rate=Decimal(rrate),
            reward_cap_monthly=Decimal(str(rcap)) if rcap else None,
            reward_point_value=Decimal(ptval),
            fuel_surcharge_waiver=fuel_w,
            redemption_restrictions=restr,
            is_lifetime_free=ltf,
            is_active=True,
            effective_from=now - timedelta(days=90),
            source_tier="TIER_1_OFFICIAL_BANK",
            source_url=banks[bshort].website_url,
            verified_at=now - timedelta(days=5),
            data_confidence_status="VERIFIED",
            fx_markup_pct=Decimal("0.00") if is_zero_fx else Decimal("3.50"),
            foreign_txn_fee_note="0% forex markup on international transactions" if is_zero_fx else "3.5% FX markup + 18% GST on FX fee",
        )
        db.add(cp)
        cards[cname] = cp
    await db.flush()

    db.add_all([
        CardBenefit(card_product_id=cards["HDFC Millennia Credit Card"].id, benefit_type="PARTNER_CASHBACK", category_code="ECOMMERCE", title="5% CashBack on Partner Brands", description="Amazon, Flipkart, Myntra, Swiggy, Zomato capped at ₹1,000/cycle", multiplier=Decimal("5.0"), monthly_cap=Decimal("1000")),
        CardBenefit(card_product_id=cards["Amazon Pay ICICI Credit Card"].id, benefit_type="COBRAND_CASHBACK", category_code="ECOMMERCE", title="5% Amazon Prime Cashback", description="Unlimited 5% back as Amazon Pay balance for Prime members", multiplier=Decimal("5.0")),
        CardBenefit(card_product_id=cards["SBI Cashback Credit Card"].id, benefit_type="ONLINE_CASHBACK", category_code="ELECTRONICS", title="5% Flat Online Cashback", description="5% across most online merchants up to ₹5,000/month", multiplier=Decimal("1.0"), monthly_cap=Decimal("5000")),
    ])

    # 5. Merchant Categories & Merchants
    cat_defs = [
        ("Electronics & Appliances", "ELECTRONICS"),
        ("E-Commerce Marketplaces", "ECOMMERCE"),
        ("Food & Dining", "FOOD"),
        ("Groceries & Supermarkets", "GROCERIES"),
        ("Travel & Flights", "TRAVEL"),
        ("Fashion & Lifestyle", "FASHION"),
        ("Entertainment & Movies", "ENTERTAINMENT"),
        ("Fuel & Commute", "FUEL"),
        ("Utilities & Bill Pay", "UTILITIES"),
    ]
    cats: dict[str, MerchantCategory] = {}
    for cname, code in cat_defs:
        mc = MerchantCategory(name=cname, code=code)
        db.add(mc)
        cats[code] = mc
    await db.flush()

    merch_defs = [
        ("Amazon India", ["amazon", "amazon.in", "asspl", "amzn"], "ECOMMERCE", "https://www.amazon.in"),
        ("Flipkart", ["flipkart", "flipkart.com", "ekart"], "ECOMMERCE", "https://www.flipkart.com"),
        ("Myntra", ["myntra", "myntra.com"], "FASHION", "https://www.myntra.com"),
        ("Ajio", ["ajio", "ajio.com"], "FASHION", "https://www.ajio.com"),
        ("Meesho", ["meesho"], "ECOMMERCE", "https://www.meesho.com"),
        ("Swiggy", ["swiggy", "bundl"], "FOOD", "https://www.swiggy.com"),
        ("Zomato", ["zomato"], "FOOD", "https://www.zomato.com"),
        ("Blinkit", ["blinkit", "grofers"], "GROCERIES", "https://blinkit.com"),
        ("BigBasket", ["bigbasket", "bbnow"], "GROCERIES", "https://www.bigbasket.com"),
        ("JioMart", ["jiomart"], "GROCERIES", "https://www.jiomart.com"),
        ("DMart", ["dmart", "avenue supermarts"], "GROCERIES", "https://www.dmart.in"),
        ("MakeMyTrip", ["makemytrip", "mmt"], "TRAVEL", "https://www.makemytrip.com"),
        ("Cleartrip", ["cleartrip"], "TRAVEL", "https://www.cleartrip.com"),
        ("Goibibo", ["goibibo"], "TRAVEL", "https://www.goibibo.com"),
        ("IRCTC", ["irctc", "rail"], "TRAVEL", "https://www.irctc.co.in"),
        ("Yatra", ["yatra"], "TRAVEL", "https://www.yatra.com"),
        ("BookMyShow", ["bookmyshow", "bms"], "ENTERTAINMENT", "https://in.bookmyshow.com"),
        ("Disney+ Hotstar", ["hotstar", "jiohotstar"], "ENTERTAINMENT", "https://www.hotstar.com"),
        ("IndianOil", ["indianoil", "iocl"], "FUEL", "https://iocl.com"),
        ("HPCL", ["hpcl", "hp pay"], "FUEL", "https://www.hindustanpetroleum.com"),
        ("BPCL", ["bpcl", "bharat petroleum"], "FUEL", "https://www.bharatpetroleum.in"),
        ("Croma", ["croma", "tata croma"], "ELECTRONICS", "https://www.croma.com"),
    ]
    merchants: dict[str, Merchant] = {}
    for mname, aliases, ccode, url in merch_defs:
        m = Merchant(name=mname, aliases=aliases, category_id=cats[ccode].id, website_url=url, is_verified=True)
        db.add(m)
        merchants[mname] = m
    await db.flush()

    # 6. Demo User Payment Methods (diverse wallet)
    pm_hdfc = PaymentMethod(
        user_id=demo_user.id,
        type=PaymentMethodType.CREDIT_CARD,
        nickname="HDFC Millennia",
        bank_id=banks["HDFC"].id,
        card_product_id=cards["HDFC Millennia Credit Card"].id,
        last4="4821",
        network=PMNetwork.VISA,
        annual_spend_ytd=Decimal("78500.00"),
        reward_points_balance=3240,
        billing_cycle_day=15,
    )
    pm_icici_apay = PaymentMethod(
        user_id=demo_user.id,
        type=PaymentMethodType.CREDIT_CARD,
        nickname="Amazon Pay ICICI",
        bank_id=banks["ICICI"].id,
        card_product_id=cards["Amazon Pay ICICI Credit Card"].id,
        last4="9012",
        network=PMNetwork.VISA,
        annual_spend_ytd=Decimal("112000.00"),
        reward_points_balance=1850,
        billing_cycle_day=5,
    )
    pm_sbi_cb = PaymentMethod(
        user_id=demo_user.id,
        type=PaymentMethodType.CREDIT_CARD,
        nickname="SBI Cashback Card",
        bank_id=banks["SBI"].id,
        card_product_id=cards["SBI Cashback Credit Card"].id,
        last4="3347",
        network=PMNetwork.VISA,
        annual_spend_ytd=Decimal("164000.00"),
        reward_points_balance=0,
        billing_cycle_day=20,
    )
    pm_hdfc_debit = PaymentMethod(
        user_id=demo_user.id,
        type=PaymentMethodType.DEBIT_CARD,
        nickname="HDFC Platinum Debit",
        bank_id=banks["HDFC"].id,
        card_product_id=cards["HDFC EasyShop Platinum Debit"].id,
        last4="7714",
        network=PMNetwork.VISA,
        annual_spend_ytd=Decimal("32000.00"),
        reward_points_balance=420,
    )
    pm_upi = PaymentMethod(
        user_id=demo_user.id,
        type=PaymentMethodType.UPI,
        nickname="HDFC UPI (GPay)",
        bank_id=banks["HDFC"].id,
        network=PMNetwork.RUPAY,
    )
    pm_student_upi = PaymentMethod(
        user_id=upi_user.id,
        type=PaymentMethodType.UPI,
        nickname="SBI Student UPI",
        bank_id=banks["SBI"].id,
        network=PMNetwork.RUPAY,
    )
    db.add_all([pm_hdfc, pm_icici_apay, pm_sbi_cb, pm_hdfc_debit, pm_upi, pm_student_upi])
    await db.flush()

    # 7. 55+ Realistic Demonstration Offers (clearly marked demo/verified)
    vf = now - timedelta(days=30)
    vu = now + timedelta(days=90)
    vu_soon = now + timedelta(days=4)

    def mk_offer(
        title, desc, bank_key, merch_key, pm_types, otype, dtype, dval,
        max_d=None, min_t=None, cats_list=None, excl=None, code=None,
        card_keys=None, valid_until=None, cond=False, status=VerificationStatus.UNVERIFIED,
        url=None, terms=None,
    ):
        return Offer(
            title=title,
            description=desc,
            bank_id=banks[bank_key].id if bank_key else None,
            merchant_id=merchants[merch_key].id if merch_key else None,
            payment_method_types=pm_types,
            eligible_card_product_ids=[str(cards[k].id) for k in (card_keys or [])],
            offer_type=otype,
            discount_type=dtype,
            discount_value=Decimal(str(dval)),
            max_discount_amount=Decimal(str(max_d)) if max_d else None,
            min_transaction_amount=Decimal(str(min_t)) if min_t else None,
            applicable_categories=cats_list or [],
            exclusions=excl,
            valid_from=vf,
            valid_until=valid_until or vu,
            coupon_code=code,
            # Development fixtures are never issuer-verified: they must not carry a Verified badge
            # or pass "verified only" filters (see tests/test_production_safety.py).
            terms_and_conditions=terms or "Development sample offer. Not sourced from an issuer; do not rely on it.",
            source_url=url or (merchants[merch_key].website_url if merch_key else "https://smartcard.ai/demo-data"),
            is_conditional=cond,
            verification_status=status,
            verified_at=now - timedelta(days=1) if status == VerificationStatus.VERIFIED else None,
            is_active=status != VerificationStatus.EXPIRED,
        )

    demo_offers = [
        # Amazon
        mk_offer("[Demo] 10% Instant Discount on HDFC Cards (Amazon)", "10% instant bank discount on Amazon India Electronics & Home purchases.", "HDFC", "Amazon India", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1500, 5000, ["ELECTRONICS", "ECOMMERCE"], "Excludes Amazon Pay Gift Cards & gold coins"),
        mk_offer("[Demo] 5% Prime Cashback — Amazon Pay ICICI", "Unlimited 5% back as Amazon Pay Balance for Prime members.", "ICICI", "Amazon India", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, None, 100, [], "Excludes EMI transactions", card_keys=["Amazon Pay ICICI Credit Card"], cond=True),
        mk_offer("[Demo] Flat ₹150 Cashback via UPI on Amazon", "Pay via UPI on orders above ₹2,000 for ₹150 cashback.", None, "Amazon India", ["UPI"], OfferType.CASHBACK, DiscountType.FLAT_AMOUNT, 150, 150, 2000, [], "Valid once per user per month", valid_until=vu_soon, cond=True),
        mk_offer("[Demo] Amazon No-Cost EMI (6 Months) — HDFC/SBI/ICICI", "Zero merchant interest subvention on electronics above ₹10,000.", None, "Amazon India", ["CREDIT_CARD"], OfferType.NO_COST_EMI, DiscountType.PERCENTAGE, 0, None, 10000, ["ELECTRONICS"], "Bank processing fee & 18% GST apply"),
        # Flipkart
        mk_offer("[Demo] 10% Instant Discount — Axis & ICICI Cards (Flipkart)", "Save 10% instantly up to ₹1,750 on Flipkart Electronics.", "Axis", "Flipkart", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1750, 5000, ["ELECTRONICS", "ECOMMERCE"]),
        mk_offer("[Demo] 5% Cashback — Flipkart Axis Bank Card", "Flat 5% unlimited cashback on Flipkart.", "Axis", "Flipkart", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, None, 100, [], None, card_keys=["Flipkart Axis Bank Credit Card"], cond=True),
        mk_offer("[Demo] 10% Instant Discount — SBI Credit Cards (Flipkart)", "10% instant discount capped at ₹1,250 on ₹5,000+ orders.", "SBI", "Flipkart", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1250, 5000, [], "Excludes SBI Cashback Card"),
        mk_offer("[Demo] ₹100 Off via UPI on Flipkart", "Flat ₹100 instant discount on Flipkart UPI checkouts ≥ ₹1,499.", None, "Flipkart", ["UPI"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 100, 100, 1499, [], valid_until=vu_soon),
        # Food & Dining
        mk_offer("[Demo] 10% Cashback on Swiggy — HDFC Swiggy Card", "10% cashback on food & Instamart orders on Swiggy.", "HDFC", "Swiggy", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 10, 1500, 100, ["FOOD"], None, card_keys=["HDFC Swiggy Credit Card"], cond=True),
        mk_offer("[Demo] Flat ₹125 Off on Swiggy via RuPay UPI / Card", "Save ₹125 with code RUPAY125 on orders above ₹499.", None, "Swiggy", ["UPI", "CREDIT_CARD", "DEBIT_CARD"], OfferType.COUPON_CODE, DiscountType.FLAT_AMOUNT, 125, 125, 499, ["FOOD"], code="RUPAY125"),
        mk_offer("[Demo] 10% Off on Zomato — HSBC Live+", "10% dining & food delivery cashback up to ₹1,000/month.", "HSBC", "Zomato", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 10, 1000, 250, ["FOOD"], card_keys=["HSBC Live+ Credit Card"], cond=True),
        mk_offer("[Demo] ₹75 Instant Discount on Zomato via Kotak Debit", "Valid weekends on orders ₹399+ using Kotak Debit Cards.", "Kotak", "Zomato", ["DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 75, 75, 399, ["FOOD"]),
        mk_offer("[Demo] 2% Instant Gift Voucher Discount — Swiggy", "Buy discounted Swiggy voucher via SmartCard Gift Route.", None, "Swiggy", ["UPI", "WALLET", "DEBIT_CARD", "NET_BANKING"], OfferType.GIFT_CARD, DiscountType.PERCENTAGE, 4, 200, 250, ["FOOD"]),
        # Groceries
        mk_offer("[Demo] 10% Cashback on BigBasket — Axis Airtel Card", "10% cashback capped at ₹500/month on BigBasket.", "Axis", "BigBasket", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 10, 500, 500, ["GROCERIES"], card_keys=["Axis Bank Airtel Credit Card"], cond=True),
        mk_offer("[Demo] ₹200 Instant Discount on BigBasket — ICICI Cards", "₹200 off on ₹2,000+ grocery basket using ICICI Credit/Debit.", "ICICI", "BigBasket", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 200, 200, 2000, ["GROCERIES"]),
        mk_offer("[Demo] 5% Instant Discount on Blinkit — HDFC Debit/Credit", "Save 5% up to ₹150 on Blinkit orders ₹999+.", "HDFC", "Blinkit", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 5, 150, 999, ["GROCERIES"]),
        mk_offer("[Demo] ₹50 Off on JioMart via UPI", "Flat ₹50 cashback on JioMart UPI payments ≥ ₹799.", None, "JioMart", ["UPI", "WALLET"], OfferType.CASHBACK, DiscountType.FLAT_AMOUNT, 50, 50, 799, ["GROCERIES"]),
        mk_offer("[Demo] 5% Valueback on DMart — RBL ShopRite", "5% accelerated rewards on grocery spends.", "RBL", "DMart", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, 500, 500, ["GROCERIES"], card_keys=["RBL ShopRite Credit Card"]),
        # Travel
        mk_offer("[Demo] 12% Instant Discount on MakeMyTrip Flights — HDFC", "Up to ₹1,800 instant discount on domestic flights via HDFC Cards.", "HDFC", "MakeMyTrip", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 12, 1800, 4500, ["TRAVEL"]),
        mk_offer("[Demo] 10% Instant Discount on MakeMyTrip — ICICI Cards", "Save up to ₹1,500 on flights & hotels via ICICI Credit Cards.", "ICICI", "MakeMyTrip", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1500, 5000, ["TRAVEL"]),
        mk_offer("[Demo] 15% Off on Cleartrip — Axis Credit Cards", "Up to ₹2,000 instant discount on flights ≥ ₹6,000.", "Axis", "Cleartrip", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 15, 2000, 6000, ["TRAVEL"]),
        mk_offer("[Demo] ₹400 Off on Goibibo via Net Banking / UPI", "Zero convenience fee + ₹400 instant off on bookings ₹4,000+.", None, "Goibibo", ["UPI", "NET_BANKING"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 400, 400, 4000, ["TRAVEL"]),
        mk_offer("[Demo] 5% Cashback on IRCTC Rail Bookings — SBI", "Save on IRCTC train tickets via SBI Cards.", "SBI", "IRCTC", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, 250, 500, ["TRAVEL"]),
        mk_offer("[Demo] ₹600 Off on Yatra — Federal Bank Cards", "Flat ₹600 off on domestic flights ≥ ₹4,000.", "Federal", "Yatra", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 600, 600, 4000, ["TRAVEL"]),
        # Fashion
        mk_offer("[Demo] 10% Instant Discount on Myntra — Kotak Cards", "10% instant off capped at ₹750 on ₹3,000+ orders.", "Kotak", "Myntra", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 750, 3000, ["FASHION"]),
        mk_offer("[Demo] 10% Instant Discount on Ajio — ICICI Cards", "Up to ₹1,000 instant off on Ajio fashion ₹3,500+.", "ICICI", "Ajio", ["CREDIT_CARD", "DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1000, 3500, ["FASHION"]),
        mk_offer("[Demo] 5% Off on Meesho via UPI", "Instant ₹50 discount on Meesho UPI checkout ≥ ₹599.", None, "Meesho", ["UPI"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 50, 50, 599, ["FASHION", "ECOMMERCE"]),
        # Entertainment & Fuel & Electronics
        mk_offer("[Demo] Buy 1 Get 1 Movie Tickets — ICICI Sapphiro (BookMyShow)", "Up to ₹500 off second ticket on BookMyShow.", "ICICI", "BookMyShow", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 350, 500, 500, ["ENTERTAINMENT"], card_keys=["ICICI Sapphiro Credit Card"]),
        mk_offer("[Demo] 5X Reward Points — SBI SimplyCLICK", "5X/10X rewards on BookMyShow, Cleartrip & partner merchants.", "SBI", "BookMyShow", ["CREDIT_CARD"], OfferType.REWARD_MULTIPLIER, DiscountType.PERCENTAGE, 5, None, 200, ["ENTERTAINMENT"], card_keys=["SBI SimplyCLICK Credit Card"]),
        mk_offer("[Demo] ₹100 Off on Disney+ Hotstar Annual — UPI AutoPay", "₹100 cashback on annual subscription via UPI.", None, "Disney+ Hotstar", ["UPI"], OfferType.CASHBACK, DiscountType.FLAT_AMOUNT, 100, 100, 499, ["ENTERTAINMENT"]),
        mk_offer("[Demo] 10% Instant Discount at Croma — HDFC Cards", "Save up to ₹3,000 on appliances & laptops ≥ ₹15,000.", "HDFC", "Croma", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 3000, 15000, ["ELECTRONICS"]),
        mk_offer("[Demo] 4% Valueback at IndianOil — Axis/Kotak", "Accelerated fuel savings at IOCL pumps.", "Axis", "IndianOil", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 4, 200, 400, ["FUEL"]),
        mk_offer("[Demo] 1.5% Cashback on HPCL via HP Pay UPI", "Instant cashback on HP Pay UPI fuel payments ≥ ₹300.", None, "HPCL", ["UPI", "WALLET"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 1.5, 100, 300, ["FUEL"]),
        mk_offer("[Demo] 2% Cashback on BPCL Fuel — SBI Cards", "Valid on fuel purchases ₹500–₹4,000.", "SBI", "BPCL", ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 2, 150, 500, ["FUEL"]),
        # General Bank / UPI / Debit / Wallet offers (to exceed 55 offers across rails)
        mk_offer("[Demo] 1% Assured Scan & Pay Cashback — Yes Kiwi RuPay", "1% cashback on merchant UPI QR scans via RuPay credit.", "Yes", None, ["CREDIT_CARD", "UPI"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 1, 500, 100, [], card_keys=["Yes Bank Kiwi RuPay Credit Card"]),
        mk_offer("[Demo] 5% Online Cashback — SBI Cashback Card", "5% cashback across eligible online merchants up to ₹5,000/mo.", "SBI", None, ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, 5000, 100, ["ELECTRONICS", "ECOMMERCE", "FASHION"], "Excludes rent, fuel, jewellery, utilities", card_keys=["SBI Cashback Credit Card"], cond=True),
        mk_offer("[Demo] 1.5% UPI Cashback — HDFC Tata Neu Infinity", "1.5% NeuCoins on UPI merchant transactions.", "HDFC", None, ["CREDIT_CARD", "UPI"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 1.5, 500, 100, [], card_keys=["HDFC Tata Neu Infinity RuPay"]),
        mk_offer("[Demo] 10X Weekend Multiplier — IDFC FIRST", "Earn accelerated points on spends above monthly threshold.", "IDFC", None, ["CREDIT_CARD"], OfferType.REWARD_MULTIPLIER, DiscountType.PERCENTAGE, 3, None, 500, [], card_keys=["IDFC FIRST Millennia Credit Card", "IDFC FIRST Wealth Credit Card"]),
        mk_offer("[Demo] 2X Weekend Dining Points — IndusInd Legend", "2X reward points on Saturday & Sunday dining.", "IndusInd", None, ["CREDIT_CARD"], OfferType.REWARD_MULTIPLIER, DiscountType.PERCENTAGE, 2, None, 300, ["FOOD"], card_keys=["IndusInd Legend Credit Card"]),
        mk_offer("[Demo] 5% Utility Bill Cashback — Axis ACE (GPay)", "5% cashback on electricity, gas & broadband via Google Pay.", "Axis", None, ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, 500, 100, ["UTILITIES"], card_keys=["Axis Bank ACE Credit Card"], cond=True),
        mk_offer("[Demo] 25% Airtel Bill Cashback — Axis Airtel", "25% cashback up to ₹250/month on Airtel bills.", "Axis", None, ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 25, 250, 199, ["UTILITIES"], card_keys=["Axis Bank Airtel Credit Card"]),
        mk_offer("[Demo] ₹100 Off Utility Bills via UPI", "Flat ₹100 off first utility bill ≥ ₹1,000 via UPI.", None, None, ["UPI"], OfferType.CASHBACK, DiscountType.FLAT_AMOUNT, 100, 100, 1000, ["UTILITIES"], valid_until=vu_soon),
        mk_offer("[Demo] 3% Instant Discount via Digital Wallet Balance", "3% instant savings using loaded partner wallet balance.", None, None, ["WALLET"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 3, 250, 500, ["ECOMMERCE", "FOOD", "GROCERIES"]),
        mk_offer("[Demo] 5% Net Banking Festive Offer — AU Bank", "5% instant discount up to ₹500 via AU Net Banking.", "AU", None, ["NET_BANKING"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 5, 500, 2000, ["ECOMMERCE", "ELECTRONICS"]),
        mk_offer("[Demo] 5% Net Banking Offer — Federal Bank", "Flat ₹300 off on ₹3,000+ electronics via Federal Net Banking.", "Federal", None, ["NET_BANKING"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 300, 300, 3000, ["ELECTRONICS"]),
        mk_offer("[Demo] Standard Chartered 2% Online Cashback", "2% cashback on online spends capped at ₹1,000/month.", "SCB", None, ["CREDIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 2, 1000, 500, ["ECOMMERCE", "FASHION"], card_keys=["Standard Chartered Smart Card"]),
        mk_offer("[Demo] Amex 1,000 Bonus MR Points Milestone", "Bonus MR points on 4 transactions of ₹1,500+ in a month.", "Amex", None, ["CREDIT_CARD"], OfferType.REWARD_MULTIPLIER, DiscountType.PERCENTAGE, 3, None, 1500, [], card_keys=["Amex Membership Rewards Card"]),
        mk_offer("[Demo] HDFC Debit Card 5% PayZapp Offer", "5% cashback on PayZapp bills & groceries via HDFC Debit.", "HDFC", None, ["DEBIT_CARD"], OfferType.CASHBACK, DiscountType.PERCENTAGE, 5, 250, 500, ["GROCERIES", "UTILITIES"], card_keys=["HDFC EasyShop Platinum Debit"]),
        mk_offer("[Demo] ICICI Debit Card ₹150 Dining Discount", "Save ₹150 on weekend dining bills ₹1,000+.", "ICICI", None, ["DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.FLAT_AMOUNT, 150, 150, 1000, ["FOOD"]),
        mk_offer("[Demo] SBI Debit Card ₹100 Grocery Cashback", "₹100 cashback on grocery orders ₹1,200+.", "SBI", None, ["DEBIT_CARD"], OfferType.CASHBACK, DiscountType.FLAT_AMOUNT, 100, 100, 1200, ["GROCERIES"]),
        mk_offer("[Demo] Yes Bank 7.5% Travel EMI Discount", "Instant 7.5% discount up to ₹1,200 on EMI bookings.", "Yes", "MakeMyTrip", ["CREDIT_CARD"], OfferType.REGULAR_EMI, DiscountType.PERCENTAGE, 7.5, 1200, 10000, ["TRAVEL"]),
        mk_offer("[Demo] Flipkart 10% Citi/Axis Debit Offer", "10% instant off up to ₹750 on Flipkart Fashion via Citi Debit.", "Citi", "Flipkart", ["DEBIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 750, 2500, ["FASHION"]),
        mk_offer("[Demo] Expired Historical Amazon Sale Offer (Test Stale Guard)", "Expired festive sale offer — must never appear in active results.", "SBI", "Amazon India", ["CREDIT_CARD"], OfferType.INSTANT_DISCOUNT, DiscountType.PERCENTAGE, 10, 1500, 5000, ["ELECTRONICS"], valid_until=now - timedelta(days=5), status=VerificationStatus.EXPIRED),
        mk_offer("[Demo] Unverified Community Amazon Gift Card Deal", "User-submitted 4% off Amazon voucher deal pending verification.", None, "Amazon India", ["UPI", "WALLET", "DEBIT_CARD"], OfferType.GIFT_CARD, DiscountType.PERCENTAGE, 4, 400, 1000, ["ECOMMERCE"], status=VerificationStatus.UNVERIFIED),
        mk_offer("[Demo] SMART500 Electronics Coupon (Amazon)", "Demo promotional coupon code SMART500 for ₹500 off ₹10,000+.", None, "Amazon India", ["CREDIT_CARD", "DEBIT_CARD", "UPI"], OfferType.COUPON_CODE, DiscountType.FLAT_AMOUNT, 500, 500, 10000, ["ELECTRONICS"], code="SMART500"),
    ]
    db.add_all(demo_offers)
    await db.flush()

    # 8. Sample Transactions, Savings Records & Notifications for Demo User
    sample_txns = [
        ("Amazon India", "ELECTRONICS", 24999, pm_upi.id, 0, 0, 0, 3),  # Missed saving: used UPI instead of HDFC/SBI!
        ("Swiggy", "FOOD", 840, pm_hdfc_debit.id, 8.40, 0, 0, 6),       # Missed saving: debit instead of RUPAY125 / Millennia!
        ("Flipkart", "ECOMMERCE", 12500, pm_sbi_cb.id, 625.00, 0, 0, 12),
        ("MakeMyTrip", "TRAVEL", 9400, pm_hdfc.id, 0, 376, 1128.00, 18),
        ("BigBasket", "GROCERIES", 2450, pm_icici_apay.id, 24.50, 0, 200.00, 24),
        ("IndianOil", "FUEL", 2000, pm_upi.id, 0, 0, 0, 38),
        ("BookMyShow", "ENTERTAINMENT", 760, pm_hdfc.id, 0, 30, 0, 46),
    ]
    for mname, ccode, amt, pmid, cb, pts, disc, days_ago in sample_txns:
        db.add(
            UserTransaction(
                user_id=demo_user.id,
                amount=Decimal(str(amt)),
                merchant_id=merchants[mname].id,
                merchant_name_raw=mname,
                payment_method_id=pmid,
                category_id=cats[ccode].id,
                cashback_earned=Decimal(str(cb)),
                reward_points_earned=pts,
                discount_received=Decimal(str(disc)),
                transaction_at=now - timedelta(days=days_ago),
            )
        )

    db.add(
        SavingsRecord(
            user_id=demo_user.id,
            period_month=now.date().replace(day=1),
            total_spent=Decimal("50189.00"),
            total_cashback=Decimal("657.90"),
            total_rewards_value=Decimal("86.28"),
            total_discounts=Decimal("1328.00"),
            missed_savings_estimate=Decimal("1575.00"),
        )
    )

    db.add_all([
        Notification(
            user_id=demo_user.id,
            type=NotificationType.OFFER_EXPIRY,
            title="Amazon ₹150 UPI Cashback Expires in 4 Days",
            body="Your ₹150 UPI cashback offer on Amazon India orders ≥ ₹2,000 expires soon.",
            offer_id=demo_offers[2].id,
        ),
        Notification(
            user_id=demo_user.id,
            type=NotificationType.FEE_WAIVER_MILESTONE,
            title="HDFC Millennia Fee Waiver: 78.5% Reached",
            body="Spend ₹21,500 more before cycle renewal to waive your ₹1,000 + GST annual fee.",
            payment_method_id=pm_hdfc.id,
        ),
        Notification(
            user_id=demo_user.id,
            type=NotificationType.REWARD_EXPIRY,
            title="3,240 HDFC Reward Points Review",
            body="Estimated realisable value ₹688–₹1,377. Check SmartBuy vs cash conversion before expiry.",
            payment_method_id=pm_hdfc.id,
        ),
        Notification(
            user_id=demo_user.id,
            type=NotificationType.MISSED_SAVINGS,
            title="Potential ₹1,500 Missed Saving Detected on Amazon",
            body="You paid ₹24,999 via UPI instead of your HDFC Millennia (10% instant discount up to ₹1,500).",
            payment_method_id=pm_upi.id,
        ),
    ])

    # 9. Seed Innovation Lab Proposals
    proposals = [
        ("IL-01", "Gift Card & Voucher Multiplier Arbitrage Engine", "Financial Intelligence",
         "Consumers miss 3%–12% savings available via discounted merchant vouchers on bank portals (SmartBuy/GyFTR) or accidentally forfeit instant card discounts when paying by gift balance.",
         "Cardholders, debit & UPI shoppers purchasing Amazon, Swiggy, Zomato, or Flipkart vouchers.",
         "Shows a side-by-side 'Voucher Arbitrage Route' card with exact step-by-step instructions and non-stacking warnings.",
         "High — deterministic modeling of voucher discounts, portal multipliers, and convenience fees.",
         "Authorised voucher APIs (GyFTR/Pine Labs) or admin-verified voucher rate tables.",
         "Saves ₹800–₹2,500/month extra on routine spends without opening new credit lines.",
         "Low risk; zero card credential storage. Clear non-stacking disclaimers.",
         "Medium", "Unit tests verifying non-double-counting and portal fee + 18% GST deductions.",
         "P0 - High", "Phase 2", "In Development", 48),
        ("IL-02", "Zero-Credential Cryptic Merchant Descriptor & Hidden Fee Decoder", "Post-Spend Intelligence",
         "Bank statements use opaque descriptors (ASSPL*BLR, RAZ*SWIGGY) and hide 1% fuel surcharges, DCC markups, and rent fees + 18% GST.",
         "All credit card, debit card, and UPI users auditing monthly expenses without sharing email passwords.",
         "Paste transaction text or upload redacted CSV/PDF client-side to decode merchants and expose hidden charges.",
         "High — deterministic regex + merchant alias lookup + GST extraction rules.",
         "None for text/CSV; optional client-side PDF parser with zero server credential retention.",
         "Helps recover ₹200–₹1,500/year in unnoticed fees and powers accurate Missed Savings detection.",
         "Strong privacy advantage: zero email inbox scraping and zero banking password access.",
         "Medium", "Regression suite of Indian gateway strings and PII masking verification.",
         "P0 - High", "Phase 2", "Planned", 41),
        ("IL-03", "Multi-Method Split-Payment Optimiser (Cap-Splitting)", "Core Engine Innovation",
         "High-ticket purchases (₹40,000+) hit single-offer caps quickly, wasting marginal savings on the excess amount.",
         "Electronics buyers, wedding shoppers, travel bookers, and small businesses.",
         "Suggests legal partial wallet + card checkout splits only on merchants explicitly supporting split tender.",
         "Medium — capped marginal utility solver paired with merchant split-tender capability matrix.",
         "Verified merchant checkout policy flags.",
         "Unlocks ₹1,000–₹5,000 extra savings on major purchases.",
         "Low risk; warns strictly against merchant promo abuse.",
         "Medium-High", "Deterministic solver boundary tests & split feasibility assertions.",
         "P1 - High", "Phase 2", "Planned", 36),
        ("IL-04", "'Buy Now vs Wait' Sale Cycle & Cap-Reset Predictor", "Pre-Spend Timing",
         "Shoppers buy late in the month after hitting monthly cashback caps or hours before recurring bank sale windows.",
         "Planned discretionary shoppers (electronics, fashion, travel).",
         "Displays a 'Timing Confidence' alert showing exact savings gain if waiting for monthly cap reset.",
         "High for monthly cap reset math; Medium for bank sale seasonality forecasts.",
         "Tracked monthly cap counters + historical offer calendar.",
         "Boosts savings 2x–4x on non-urgent discretionary spends.",
         "Uses only user-consented monthly spend totals.",
         "Medium", "Month-boundary IST timezone & non-guaranteed forecast disclaimer tests.",
         "P1 - High", "Phase 3", "Planned", 29),
        ("IL-05", "Browser Checkout Companion & UPI QR Pre-Scan Assistant", "Emerging UX",
         "Switching apps mid-checkout causes friction so users fall back to suboptimal default payment methods.",
         "Desktop e-commerce shoppers and offline QR retail payers.",
         "One-click Manifest V3 popover & PWA share-target showing best option without reading card/OTP fields.",
         "High — calls SmartCard /recommendations/query with scoped token.",
         "Browser extension + PWA Web Share Target.",
         "Raises pre-purchase optimisation adoption from <20% to >75%.",
         "Zero keylogging, zero PAN/CVV inspection; reads explicit merchant & cart amount only on user trigger.",
         "Medium", "Extension permission audit & CSP/CORS security tests.",
         "P1 - High", "Phase 3", "Planned", 34),
        ("IL-06", "RBI Account Aggregator (AA) Consent-Driven Spend & Fee Audit", "Emerging Infrastructure",
         "Manual expense logging causes drop-off while inbox scraping violates user privacy expectations.",
         "Users wanting automated, regulated missed-savings and fee-waiver tracking.",
         "Explicit Sahamati AA consent wizard with granular duration and 1-click revocation in Privacy Settings.",
         "Medium — requires licensed FIU/TSP partner; simulated/disabled until licensed onboarding.",
         "RBI Account Aggregator (Finvu / OneMoney / CAMSfinserv via licensed FIU).",
         "Automates 100% of Missed Savings detection & annual fee audit.",
         "Strict DPDP purpose limitation, encrypted AA payloads, immediate purge on revocation.",
         "High", "Consent lifecycle, revocation purge, and ReBIT schema parser tests.",
         "P2 - Medium", "Phase 4", "Planned", 25),
        ("IL-07", "Annual Card Renewal 'Keep, Negotiate, or Downgrade' Advisor", "Portfolio Intelligence",
         "Users pay ₹500–₹12,500+ annual renewal fees even when realised annual rewards fall below fee + 18% GST.",
         "All fee-bearing credit and premium debit cardholders.",
         "Annual Net Value report per card with waiver milestone tracker and unbiased keep-vs-downgrade math.",
         "High — computed directly from CardProduct fees, waiver thresholds, and YTD tracked benefits.",
         "None beyond internal wallet & transaction data.",
         "Prevents ₹1,000–₹10,000/year in negative-ROI card renewals.",
         "Zero affiliate upsell bias; never pushes paid card applications.",
         "Low-Medium", "Exact GST + fee amortization arithmetic unit tests.",
         "P1 - High", "Phase 2", "In Development", 39),
        ("IL-08", "ONDC & Hyperlocal Merchant Offer Overlay", "Competitor Discovery",
         "UPI and debit users miss platform-level ONDC/hyperlocal discounts on dining, groceries, and local pharmacies.",
         "Daily commuters, students, and UPI-first buyers across Tier-1/2/3 cities.",
         "Optional toggle comparing direct merchant payment vs verified ONDC buyer-app UPI/RuPay discounts.",
         "Medium — requires authorised ONDC/aggregator offer feed.",
         "Authorised ONDC / hyperlocal offer APIs.",
         "Unlocks 10%–25% everyday savings for non-credit-card users.",
         "Coarse city-level location optional; never tracks background GPS.",
         "Medium", "Location-optional fallback & convenience-fee netting tests.",
         "P2 - Medium", "Phase 3", "Planned", 22),
        ("IL-09", "Family / Household Shared Wallet Optimiser", "Unsolved Problem",
         "Households miss major offers because one partner holds an ICICI card while the other holds HDFC/RuPay.",
         "Families, couples, and joint households.",
         "Opt-in Household Pool sharing only card eligibility tags ('Spouse HDFC Card') without exposing balances or spend logs.",
         "Medium — scoped read-only ACL on PaymentMethod eligibility metadata.",
         "Internal household invite & permission controls.",
         "Multiplies eligible bank-offer coverage without extra annual fees.",
         "Strict RBAC isolation: transactions and personal analytics remain 100% private.",
         "Medium", "Cross-user isolation & RBAC negative authorization tests.",
         "P2 - Medium", "Phase 4", "Planned", 19),
        ("IL-10", "Multilingual Voice & Vernacular UPI Assistant (Hindi & Regional)", "Accessibility",
         "Financial jargon excludes hundreds of millions of vernacular UPI-first Indian consumers.",
         "Students, first-time earners, small shopkeepers, and regional-language users.",
         "Plain-language Hindi/Hinglish/regional toggle inside Smart Payment Assistant grounded in Python math.",
         "High — next-intl UI localisation + deterministic grounding verification post-translation.",
         "i18n translation bundles + optional browser Web Speech API.",
         "Brings transparent payment savings to everyday UPI India.",
         "Zero server voice recording storage; explicit mic consent.",
         "Medium", "Numeric preservation tests across translations & screen-reader WCAG checks.",
         "P1 - High", "Phase 3", "Planned", 31),
    ]
    for code, title, cat, prob, tgt, ux, feas, integ, fin, priv, comp, test_req, prio, phase, st, votes in proposals:
        db.add(
            InnovationProposal(
                code=code,
                title=title,
                category=cat,
                problem_solved=prob,
                target_users=tgt,
                user_experience=ux,
                technical_feasibility=feas,
                required_integrations=integ,
                financial_benefit=fin,
                privacy_security_implications=priv,
                development_complexity=comp,
                testing_requirements=test_req,
                priority=prio,
                implementation_phase=phase,
                status=st,
                upvotes=votes,
            )
        )

    # 10. Seed Ecosystem & Intelligence Tables (Features 71-104)
    acceptance_specs = [
        ("Amazon India", True, True, True, True, True, False, True, True, True, True, False, "0.00", None, "0.00", "0.000", "Supports Amazon Pay balance + Card split tender; Amex accepted"),
        ("Flipkart", True, True, True, True, True, False, True, True, True, True, False, "40.00", "499.00", "3.00", "0.000", "₹3 platform fee on select orders; Gift Card + Card split supported"),
        ("Swiggy", True, True, True, True, True, False, True, True, False, True, False, "39.00", "149.00", "10.00", "0.000", "Swiggy One waives delivery fee above ₹149; ₹10 platform fee"),
        ("Zomato", True, True, True, True, True, False, True, True, False, True, False, "45.00", "199.00", "10.00", "0.000", "Zomato Gold waives delivery fee on participating restaurants"),
        ("MakeMyTrip", True, True, True, True, True, True, True, True, True, False, True, "0.00", None, "349.00", "1.500", "Airline convenience fee applies per sector; watch DCC on international hotels"),
        ("BigBasket", True, True, True, True, False, False, True, True, False, True, False, "30.00", "600.00", "0.00", "0.000", "Amex/Diners acceptance limited on instant bbnow"),
        ("IRCTC", True, True, True, True, True, False, True, True, False, False, False, "0.00", None, "15.00", "1.800", "PG charge: ₹10+GST for UPI, ₹15+GST or 1.8%+GST for Cards"),
        ("Croma", True, True, True, True, True, True, True, True, True, False, False, "0.00", None, "0.00", "0.000", "Supports bank instant discounts & No-Cost EMI"),
        ("BookMyShow", True, True, True, True, True, True, True, True, False, False, False, "0.00", None, "35.00", "0.000", "Internet handling / convenience fee ~₹35+GST per ticket"),
        ("IndianOil", True, True, True, True, False, False, False, True, False, False, False, "0.00", None, "0.00", "1.000", "1% fuel surcharge applies on cards lacking fuel waiver"),
    ]
    for mname, upi, rupay, visa, mc, amex, diners, nb, wal, emi, split, dcc, deliv, free_t, plat, conv, notes in acceptance_specs:
        m_obj = merchants.get(mname)
        db.add(
            MerchantPaymentAcceptance(
                merchant_id=m_obj.id if m_obj else None,
                merchant_name=mname,
                accepts_upi=upi,
                accepts_rupay_upi=rupay,
                accepts_visa=visa,
                accepts_mastercard=mc,
                accepts_amex=amex,
                accepts_diners=diners,
                accepts_net_banking=nb,
                accepts_wallets=wal,
                accepts_emi=emi,
                supports_split_tender=split,
                intl_dcc_risk=dcc,
                standard_delivery_fee=Decimal(deliv),
                free_delivery_threshold=Decimal(free_t) if free_t else None,
                platform_fee=Decimal(plat),
                card_convenience_fee_pct=Decimal(conv),
                notes=notes,
                source_url=m_obj.website_url if m_obj else None,
            )
        )

    benefit_changes = [
        ("HDFC", "HDFC Millennia Credit Card", "CAP_REDUCTION", "MEDIUM", "₹1,000/month combined", "₹1,000/month + ₹99 redemption fee on cash points", "Rent, education & wallet loads excluded from base 1% cashback.", 45),
        ("SBI", "SBI Cashback Credit Card", "CAP_REDUCTION", "HIGH", "₹10,000/month cap", "₹5,000/month cap (utilities & rent excluded)", "Monthly cashback cap halved from ₹10k to ₹5k; airport lounge removed.", 120),
        ("Axis", "Axis Bank Magnus / Atlas", "DEVALUATION", "HIGH", "5:4 partner miles transfer", "2:1 Group B transfer cap introduced", "Annual transfer limits introduced on airline & hotel partners.", 75),
        ("HDFC", "HDFC Regalia Gold Credit Card", "BENEFIT_ADD", "LOW", "12 domestic lounges/yr", "Quarterly milestone vouchers + 5X Nykaa/Myntra", "Added quarterly milestone flight vouchers on ₹1.5L spend.", 30),
        ("ICICI", "Amazon Pay ICICI Credit Card", "FEE_CHANGE", "LOW", "Fuel surcharge 1% waiver", "No rent reward points; fuel surcharge capped", "Remains lifetime free with 5% Amazon Prime rate intact.", 60),
    ]
    for bshort, ename, ctype, sev, prev_v, new_v, imp, days_ago in benefit_changes:
        db.add(
            BenefitChangeLog(
                bank_id=banks[bshort].id,
                card_product_id=cards[ename].id if ename in cards else None,
                entity_name=ename,
                change_type=ctype,
                severity=sev,
                previous_value=prev_v,
                new_value=new_v,
                impact_summary=imp,
                effective_date=now - timedelta(days=days_ago),
                source_url=banks[bshort].website_url,
            )
        )

    promo_events = [
        ("Monthly Cashback Cap Reset", "CAP_RESET", None, "HDFC", "Monthly ₹1,000 cap on HDFC Millennia & ₹5,000 cap on SBI Cashback reset on the 1st.", "Resets full monthly cap", now + timedelta(days=2), now + timedelta(days=3)),
        ("Amazon ₹150 UPI Cashback Deadline", "OFFER_EXPIRY", "Amazon India", None, "Last chance to redeem flat ₹150 UPI cashback on orders ₹2,000+.", "Save ₹150 via UPI", now, now + timedelta(days=4)),
        ("Weekend Dining Bank Multiplier", "DINING_WEEKEND", "Zomato", "Kotak", "Kotak Debit & IndusInd Legend dining benefits active Friday–Sunday.", "₹75 off / 2X points", now + timedelta(days=4), now + timedelta(days=6)),
        ("Electronics Bank Instant Sale Window", "BANK_SALE", "Flipkart", "Axis", "10% instant bank discount up to ₹1,750 on Axis & SBI credit cards.", "Up to ₹1,750 instant off", now + timedelta(days=7), now + timedelta(days=12)),
    ]
    for title, etype, mname, bshort, desc, hint, st, en in promo_events:
        db.add(
            PromoCalendarEvent(
                title=title,
                event_type=etype,
                merchant_name=mname,
                bank_short_name=bshort,
                description=desc,
                estimated_benefit_hint=hint,
                starts_at=st,
                ends_at=en,
                is_verified=True,
            )
        )

    loyalty_specs = [
        ("Amazon Prime", "Amazon India", "ECOMMERCE", "1499.00", ["Free 1-day delivery", "5% cashback with Amazon Pay ICICI", "Early sale access"], True, "5.00", True, "Stacks cleanly with Amazon Pay ICICI (5%) and most bank instant discounts on non-excluded items.", "https://www.amazon.in/prime"),
        ("Swiggy One", "Swiggy", "FOOD", "999.00", ["Free delivery above ₹149", "Extra restaurant discounts", "Instamart free delivery"], True, "2.00", True, "Stacks with bank coupon RUPAY125 and HDFC Swiggy 10% cashback; platform fee ₹10 still applies.", "https://www.swiggy.com"),
        ("Zomato Gold", "Zomato", "FOOD", "999.00", ["Free delivery above ₹199", "Up to 30% extra dining off"], True, "1.50", True, "Stacks with HSBC Live+ 10% dining cashback and bank payment discounts.", "https://www.zomato.com"),
        ("Tata NeuPass", "Croma", "ELECTRONICS", "0.00", ["5% NeuCoins on Tata brands", "Stacks with Tata Neu Infinity Card for 10% total"], False, "5.00", True, "Overlaps with Tata Neu HDFC RuPay card for combined 10% NeuCoins (5% NeuPass + 5% Card).", "https://www.tataneu.com"),
        ("Flipkart Plus / SuperCoins", "Flipkart", "ECOMMERCE", "0.00", ["Earn SuperCoins per ₹100", "Early Big Billion access"], True, "2.00", True, "SuperCoins are capped per order and stack with Flipkart Axis 5% cashback.", "https://www.flipkart.com"),
    ]
    for lname, mname, cat, cost, perks, deliv_w, rate, compat, overlap, url in loyalty_specs:
        db.add(
            LoyaltyProgramme(
                name=lname,
                merchant_name=mname,
                category=cat,
                annual_cost_inr=Decimal(cost),
                key_perks=perks,
                delivery_waiver=deliv_w,
                earn_rate_pct=Decimal(rate),
                compatible_with_bank_offers=compat,
                overlap_notes=overlap,
                source_url=url,
            )
        )

    db.add(
        ShoppingPassport(
            user_id=demo_user.id,
            preferred_rails=["CREDIT_CARD", "UPI"],
            loyalty_memberships=["Amazon Prime", "Swiggy One"],
            preferred_currency="INR",
            share_payment_preferences=True,
            share_loyalty_status=True,
            share_eligible_offer_tags=True,
            passport_handle="aarav-smartcard-demo",
        )
    )

    db.add(
        ReceiptReconciliation(
            user_id=demo_user.id,
            merchant_name="Amazon India",
            payment_method_label="HDFC Millennia",
            purchase_amount=Decimal("24999.00"),
            expected_benefit=Decimal("1500.00"),
            actual_benefit_applied=Decimal("0.00"),
            discrepancy_amount=Decimal("1500.00"),
            status="SHORTFALL",
            raw_receipt_excerpt="Order #402-8819201 | Paid ₹24,999 via UPI instead of HDFC Millennia 10% instant discount",
            findings=["Paid via UPI rail rather than eligible HDFC Card", "₹1,500 instant bank discount was not triggered"],
            dispute_draft="Note: Offer was not applied because checkout used UPI instead of HDFC Card. No bank dispute needed—use SmartCard Checkout Predictor before future spends.",
        )
    )

    db.add(
        RecommendationBiasAudit(
            top_option_label="HDFC Millennia",
            top_net_benefit=Decimal("1735.00"),
            runner_up_net_benefit=Decimal("1250.00"),
            strictly_benefit_ordered=True,
            commercial_override_detected=False,
            audit_note="Verified deterministic sort by net_benefit DESC; zero affiliate weighting applied.",
        )
    )

    # Seed Features 105–134 records
    db.add_all([
        PaymentRecordVaultItem(
            user_id=demo_user.id,
            record_type="INVOICE",
            merchant_name="Amazon India",
            transaction_ref="AMZ-402-8819201",
            payment_rail="HDFC Millennia Credit Card",
            subtotal_amount=Decimal("22456.78"),
            tax_amount=Decimal("4042.22"),
            discount_amount=Decimal("1500.00"),
            extra_fees=Decimal("0.00"),
            total_amount=Decimal("23499.00"),
            extracted_items=[{"name": "Sony WH-1000XM5 Wireless Headphones", "qty": 1, "price": 24999.00}],
            tags=["electronics", "gst-invoice", "hdfc-discount"],
            notes="Verified instant bank discount ₹1,500 applied cleanly.",
            recorded_at=now - timedelta(days=5),
        ),
        PaymentRecordVaultItem(
            user_id=demo_user.id,
            record_type="RECEIPT",
            merchant_name="Swiggy",
            transaction_ref="SWG-99812031",
            payment_rail="SBI Cashback / UPI",
            subtotal_amount=Decimal("410.00"),
            tax_amount=Decimal("20.50"),
            discount_amount=Decimal("50.00"),
            extra_fees=Decimal("49.00"),
            total_amount=Decimal("429.50"),
            extracted_items=[{"name": "Lunch Combo", "qty": 1, "price": 410.00}],
            tags=["food", "delivery", "platform-fee"],
            notes="Includes ₹39 delivery + ₹10 platform fee.",
            recorded_at=now - timedelta(days=2),
        ),
    ])

    db.add_all([
        PaymentMandate(
            user_id=demo_user.id,
            merchant_name="YouTube Premium",
            mandate_ref="UPI-AUTOPAY-YT-8841",
            rail="UPI_AUTOPAY",
            amount_limit=Decimal("149.00"),
            frequency="MONTHLY",
            status="ACTIVE",
            next_debit_at=now + timedelta(days=9),
            auto_renew=True,
            conditions="Fixed ₹149/month; pre-debit notification sent 24 hours before execution under RBI e-mandate rules.",
            cancellation_steps=[
                "Open your UPI app (GPay/PhonePe/BHIM) -> Autopay / Mandates",
                "Select YouTube Premium (Ref: UPI-AUTOPAY-YT-8841) and tap Revoke Mandate",
                "Enter UPI PIN once to revoke—no further debits permitted without fresh authorisation",
            ],
            source_url="https://www.npci.org.in/what-we-do/upi/upi-autopay",
        ),
        PaymentMandate(
            user_id=demo_user.id,
            merchant_name="Airtel Fiber Broadband",
            mandate_ref="ENACH-AIRTEL-5510",
            rail="ENACH",
            amount_limit=Decimal("1500.00"),
            frequency="MONTHLY",
            status="ACTIVE",
            next_debit_at=now + timedelta(days=14),
            auto_renew=True,
            conditions="Variable bill cap up to ₹1,500/month; 0 convenience fee.",
            cancellation_steps=[
                "Visit Airtel Thanks App -> Manage Services -> Auto-Pay Settings OR bank NetBanking e-NACH cancellation portal",
                "Cancel at least 3 business days before due date to stop upcoming cycle",
            ],
            source_url="https://www.npci.org.in/what-we-do/nach/product-overview",
        ),
        PaymentMandate(
            user_id=demo_user.id,
            merchant_name="Amazon Prime Annual",
            mandate_ref="CARD-SI-AMZ-1102",
            rail="CARD_SI",
            amount_limit=Decimal("1499.00"),
            frequency="ANNUAL",
            status="PAUSED",
            next_debit_at=now + timedelta(days=62),
            auto_renew=False,
            conditions="Tokenised RBI SI Hub recurring instruction on HDFC Millennia; requires AFA/OTP above ₹15,000.",
            cancellation_steps=[
                "Manage via Bank Card SI Hub Portal or Amazon Account -> Prime Membership -> End Membership",
            ],
            source_url="https://www.rbi.org.in",
        ),
    ])

    db.add_all([
        ProviderHealthStatus(provider_name="NPCI UPI Switch", provider_type="PAYMENT_RAIL", status="OPERATIONAL", latency_ms=110, success_rate_pct=Decimal("99.45"), incident_summary=None),
        ProviderHealthStatus(provider_name="HDFC Bank Cards & NetBanking", provider_type="ISSUING_BANK", status="OPERATIONAL", latency_ms=185, success_rate_pct=Decimal("99.10"), incident_summary=None),
        ProviderHealthStatus(provider_name="ICICI Bank Payment Gateway", provider_type="ISSUING_BANK", status="OPERATIONAL", latency_ms=160, success_rate_pct=Decimal("99.20"), incident_summary=None),
        ProviderHealthStatus(provider_name="SBI YONO & Debit Rail", provider_type="ISSUING_BANK", status="DEGRADED", latency_ms=640, success_rate_pct=Decimal("94.80"), incident_summary="Elevated 3DS OTP delivery latency reported during peak evening hours; UPI rail unaffected.", stale_data_flag=False, error_count_24h=18),
        ProviderHealthStatus(provider_name="Axis Bank Cards", provider_type="ISSUING_BANK", status="OPERATIONAL", latency_ms=195, success_rate_pct=Decimal("98.95"), incident_summary=None),
        ProviderHealthStatus(provider_name="Razorpay Aggregator", provider_type="AGGREGATOR", status="OPERATIONAL", latency_ms=145, success_rate_pct=Decimal("99.60"), incident_summary=None),
        ProviderHealthStatus(provider_name="SmartCard Deterministic Engine", provider_type="INTERNAL_SERVICE", status="OPERATIONAL", latency_ms=22, success_rate_pct=Decimal("100.00"), incident_summary=None),
        ProviderHealthStatus(provider_name="Official Bank Offer Registry Sync", provider_type="INTERNAL_SERVICE", status="OPERATIONAL", latency_ms=310, success_rate_pct=Decimal("99.80"), incident_summary=None),
    ])

    prod_sony = ProductCatalogItem(
        sku="SONY-WH1000XM5-BLK",
        product_name="Sony WH-1000XM5 Wireless ANC Headphones (Black)",
        brand="Sony",
        category="ELECTRONICS",
        specs={"driver": "30mm", "battery_hrs": 30, "bluetooth": "5.2", "color": "Black"},
        unit_quantity=Decimal("1.000"),
        unit_type="unit",
    )
    prod_ssd = ProductCatalogItem(
        sku="SAMSUNG-990PRO-1TB",
        product_name="Samsung 990 PRO 1TB PCIe 4.0 NVMe M.2 SSD",
        brand="Samsung",
        category="ELECTRONICS",
        specs={"capacity_gb": 1000, "interface": "PCIe 4.0 NVMe", "read_mb_s": 7450},
        unit_quantity=Decimal("1.000"),
        unit_type="unit",
    )
    prod_rice = ProductCatalogItem(
        sku="DAAWAT-SUPER-BASMATI-5KG",
        product_name="Daawat Super Basmati Rice 5 kg Pack",
        brand="Daawat",
        category="GROCERIES",
        specs={"weight_kg": 5, "grain": "Long Basmati"},
        unit_quantity=Decimal("5000.000"),
        unit_type="g",
    )
    db.add_all([prod_sony, prod_ssd, prod_rice])
    await db.flush()

    db.add_all([
        PriceHistoryRecord(product_id=prod_sony.id, merchant_name="Amazon India", region="Bengaluru", listed_price=Decimal("24999.00"), mrp=Decimal("34990.00"), delivery_fee=Decimal("0.00"), avg_30d_price=Decimal("25490.00"), low_90d_price=Decimal("23999.00"), product_url="https://www.amazon.in"),
        PriceHistoryRecord(product_id=prod_sony.id, merchant_name="Flipkart", region="Bengaluru", listed_price=Decimal("26990.00"), mrp=Decimal("34990.00"), delivery_fee=Decimal("0.00"), avg_30d_price=Decimal("25990.00"), low_90d_price=Decimal("24490.00"), product_url="https://www.flipkart.com"),
        PriceHistoryRecord(product_id=prod_sony.id, merchant_name="Croma", region="Mumbai", listed_price=Decimal("25490.00"), mrp=Decimal("34990.00"), delivery_fee=Decimal("0.00"), avg_30d_price=Decimal("25990.00"), low_90d_price=Decimal("24990.00"), product_url="https://www.croma.com"),
        PriceHistoryRecord(product_id=prod_sony.id, merchant_name="Croma", region="Jaipur (Tier-2)", listed_price=Decimal("25490.00"), mrp=Decimal("34990.00"), delivery_fee=Decimal("199.00"), avg_30d_price=Decimal("25990.00"), low_90d_price=Decimal("24990.00"), product_url="https://www.croma.com"),
        PriceHistoryRecord(product_id=prod_ssd.id, merchant_name="Amazon India", region="Delhi NCR", listed_price=Decimal("9499.00"), mrp=Decimal("15999.00"), delivery_fee=Decimal("0.00"), avg_30d_price=Decimal("8799.00"), low_90d_price=Decimal("8299.00"), product_url="https://www.amazon.in"),
        PriceHistoryRecord(product_id=prod_ssd.id, merchant_name="Flipkart", region="Delhi NCR", listed_price=Decimal("8899.00"), mrp=Decimal("15999.00"), delivery_fee=Decimal("40.00"), avg_30d_price=Decimal("8850.00"), low_90d_price=Decimal("8499.00"), product_url="https://www.flipkart.com"),
        PriceHistoryRecord(product_id=prod_rice.id, merchant_name="BigBasket", region="Bengaluru", listed_price=Decimal("585.00"), mrp=Decimal("795.00"), delivery_fee=Decimal("30.00"), avg_30d_price=Decimal("599.00"), low_90d_price=Decimal("560.00"), product_url="https://www.bigbasket.com"),
    ])

    db.add_all([
        CashExpenseRecord(
            user_id=demo_user.id,
            merchant_name="FreshMart Local Kirana",
            category="GROCERIES",
            amount=Decimal("650.00"),
            notes="Weekly vegetables and dairy paid in cash notes.",
            missed_digital_benefit_hint="Paying via RuPay UPI / Amazon Pay ICICI at partner stores yields ~₹6–₹32 reward value.",
            spent_at=now - timedelta(days=3),
        ),
        CashExpenseRecord(
            user_id=demo_user.id,
            merchant_name="Metro Feeder Auto",
            category="TRAVEL",
            amount=Decimal("180.00"),
            notes="Cash fare to metro station.",
            missed_digital_benefit_hint="Zero surcharge on UPI Lite for small offline commutes.",
            spent_at=now - timedelta(days=1),
        ),
    ])

    hh = HouseholdGroup(owner_user_id=demo_user.id, name="Mehta Household", invite_code="MEHTA-FAM-2026")
    db.add(hh)
    await db.flush()
    db.add_all([
        HouseholdMember(household_id=hh.id, user_id=demo_user.id, display_name="Aarav Mehta", role="OWNER", preferred_payment_summary="HDFC Millennia / Amazon Pay ICICI", consent_share_plans=True),
        HouseholdMember(household_id=hh.id, user_id=None, display_name="Riya Mehta", role="MEMBER", preferred_payment_summary="Flipkart Axis / RuPay UPI", consent_share_plans=True),
    ])
    db.add_all([
        HouseholdPlannedPurchase(household_id=hh.id, item_name="Bosch Front-Load Washing Machine", target_merchant="Amazon India", category="ELECTRONICS", estimated_amount=Decimal("38000.00"), assigned_member_name="Aarav Mehta", recommended_rail="HDFC Millennia (10% bank discount up to ₹1,500)", estimated_savings=Decimal("1500.00"), status="PLANNED", notes="Best paid via Aarav's HDFC card during sale."),
        HouseholdPlannedPurchase(household_id=hh.id, item_name="Monthly Dry Pantry Bulk Order", target_merchant="Flipkart", category="GROCERIES", estimated_amount=Decimal("6500.00"), assigned_member_name="Riya Mehta", recommended_rail="Flipkart Axis Credit Card (5% cashback)", estimated_savings=Decimal("325.00"), status="PLANNED", notes="Riya's Flipkart card yields higher cashback on Flipkart Grocery."),
    ])

    db.add_all([
        OfferConflictRecord(
            title="Swiggy ₹150 Flat Off vs 10% Cap Discrepancy",
            source_a_name="Merchant Checkout Banner",
            source_a_claim="Flat ₹150 Instant Discount on minimum ₹499 via RuPay",
            source_b_name="NPCI Official PDF Terms",
            source_b_claim="20% discount up to ₹125 on min order ₹499, Fridays only",
            severity="HIGH",
            status="ROUTED_FOR_REVIEW",
            resolution_note="Flagged automatically because cap differed (₹150 vs ₹125).",
        ),
        OfferConflictRecord(
            title="Croma NeuCoins Stacking + Bank Instant Discount",
            source_a_name="Croma Store Poster",
            source_a_claim="Stacks 5% NeuCoins with all instant bank card discounts",
            source_b_name="Bank T&C Addendum",
            source_b_claim="Base 5% NeuPass tier incompatible on select Apple SKUs during instant discount",
            severity="MEDIUM",
            status="UNRESOLVED",
            resolution_note=None,
        ),
    ])

    # 10. Multi-Model AI Router Default Registry & Financial Data Review Queue
    db.add_all([
        AIModelConfig(
            provider="mock",
            model_id="smartcard-grounded-v1",
            display_name="SmartCard Grounded Deterministic Adapter",
            model_version="2026.1",
            complexity_tier="LOW",
            priority=1,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0000"),
            max_latency_ms=250,
            supports_structured_output=True,
            notes="Zero-cost offline deterministic grounded responder (default active).",
        ),
        AIModelConfig(
            provider="google",
            model_id="gemini-3.5-flash-lite",
            display_name="Gemini 3.5 Flash-Lite (Low Latency Extraction)",
            model_version="3.5-flash-lite",
            complexity_tier="LOW",
            priority=5,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0120"),
            max_latency_ms=2500,
            supports_structured_output=True,
            notes="Activated automatically only when GEMINI_API_KEY / GOOGLE_AI_API_KEY is configured.",
        ),
        AIModelConfig(
            provider="google",
            model_id="gemini-4-hydrogen",
            display_name="Gemini 4 Hydrogen (Balanced Reasoning & Explanations)",
            model_version="4-hydrogen",
            complexity_tier="MEDIUM",
            priority=2,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0850"),
            max_latency_ms=5000,
            supports_structured_output=True,
            notes="Activated automatically only when GEMINI_API_KEY is configured.",
        ),
        AIModelConfig(
            provider="google",
            model_id="gemini-4-neon",
            display_name="Gemini 4 Neon (Deep Financial T&C Research)",
            model_version="4-neon",
            complexity_tier="HIGH",
            priority=2,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.2200"),
            max_latency_ms=9000,
            supports_structured_output=True,
            notes="High-complexity research tier; falls back gracefully to deterministic engine.",
        ),
        AIModelConfig(
            provider="openai",
            model_id="gpt-4o-mini",
            display_name="OpenAI GPT-4o Mini (Secondary Fallback)",
            model_version="2024-07-18",
            complexity_tier="MEDIUM",
            priority=8,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0500"),
            max_latency_ms=5000,
            supports_structured_output=True,
            notes="Activated only when OPENAI_API_KEY is configured.",
        ),
        AIModelConfig(
            provider="ollama",
            model_id="llama3.2",
            display_name="Ollama Local Llama 3.2 (Self-Hosted Free)",
            model_version="3.2",
            complexity_tier="LOW",
            priority=15,
            is_enabled=False,
            cost_per_1k_tokens_inr=Decimal("0.0000"),
            max_latency_ms=8000,
            supports_structured_output=True,
            notes="Optional local Ollama runtime when self-hosted inference is enabled.",
        ),
    ])

    db.add_all([
        FinancialDataReviewItem(
            entity_type="CARD_PRODUCT",
            entity_id=cards["SBI Cashback Credit Card"].id,
            entity_label="SBI Cashback Credit Card — Education/Utility Exclusion Clarification",
            source_tier="TIER_2_OFFICIAL_TC",
            source_url="https://www.sbicard.com",
            candidate_payload={"excluded_mccs": ["8211", "4900", "6513"], "cap_inr": 5000},
            conflict_reason="Verify updated MCC exclusion list from latest MITC PDF addendum.",
            confidence_status="NEEDS_HUMAN_REVIEW",
            status="PENDING",
        ),
        FinancialDataReviewItem(
            entity_type="CARD_PRODUCT",
            entity_id=cards["Federal Bank Scapia Credit Card"].id,
            entity_label="Federal Bank Scapia — Zero Forex Markup Confirmation",
            source_tier="TIER_1_OFFICIAL_BANK",
            source_url="https://www.federalbank.co.in",
            candidate_payload={"fx_markup_pct": "0.00", "minimum_monthly_spend_for_lounge": 10000},
            conflict_reason="Verified against official issuer schedule.",
            confidence_status="VERIFIED",
            status="APPROVED",
            reviewer_id=admin_user.id,
            reviewer_notes="Confirmed 0% forex markup from official bank terms.",
            reviewed_at=now - timedelta(days=2),
        ),
    ])
    await db.flush()


async def main() -> None:
    await create_all_tables()
    async with AsyncSessionLocal() as session:
        await seed_if_empty(session)
        await session.commit()
    print("Seed completed successfully.")


if __name__ == "__main__":
    asyncio.run(main())
