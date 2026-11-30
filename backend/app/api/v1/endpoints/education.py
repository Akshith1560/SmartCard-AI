from fastapi import APIRouter

router = APIRouter(prefix="/education", tags=["Financial Knowledge Centre"])

ARTICLES = [
    {
        "id": "upi-vs-cards",
        "category": "UPI & Debit",
        "title": "UPI vs Debit Card vs Credit Card: When Each Actually Wins",
        "read_time": "4 min read",
        "summary": "Why UPI wins on micro-spends & zero surcharges while bank cards win on high-value instant discounts—plus how RuPay UPI bridges both.",
        "key_takeaways": [
            "Zero MDR and instant settlement make UPI safest for everyday merchant QRs under ₹500.",
            "Bank instant discounts (10% up to ₹1,500) during online sales typically beat 1–2% base card rewards.",
            "Never open a credit card just to chase cashback if you might carry a revolving balance at 36–42% p.a. APR.",
        ],
    },
    {
        "id": "reward-points-truth",
        "category": "Reward Points",
        "title": "The Real Rupee Value of Reward Points (Why 1 Point ≠ ₹1)",
        "read_time": "5 min read",
        "summary": "Banks advertise '10X points', but point conversion ranges from ₹0.10 to ₹1.00 depending on redemption channel.",
        "key_takeaways": [
            "Statement cash credit often yields ₹0.20–₹0.25/pt, while flight/hotel transfers can reach ₹0.50–₹1.00/pt.",
            "Factor in ₹99 + 18% GST redemption fees charged by many Indian banks.",
            "SmartCard applies a conservative realisability factor so you never overestimate paper rewards.",
        ],
    },
    {
        "id": "no-cost-emi-myth",
        "category": "EMI & Interest",
        "title": "The Truth About 'No-Cost EMI': Processing Fees, GST & Foregone Cashback",
        "read_time": "6 min read",
        "summary": "Even when the merchant covers interest subvention, RBI rules require banks to charge 18% GST on the interest component plus processing fees.",
        "key_takeaways": [
            "18% GST on the bank's interest component is NOT waived in most No-Cost EMI checkouts.",
            "Choosing EMI frequently forfeits an upfront instant bank discount or card reward points.",
            "Always run our EMI Intelligence calculator before splitting a purchase.",
        ],
    },
    {
        "id": "cashback-caps-fine-print",
        "category": "Cashback",
        "title": "Reading Offer Fine Print: Caps, Minimum Spends & MCC Exclusions",
        "read_time": "4 min read",
        "summary": "How '10% Cashback' becomes 2% on a ₹25,000 laptop due to a ₹500 cap—and why rent, wallet loads, and gold are excluded.",
        "key_takeaways": [
            "Always check max discount cap ÷ percentage = optimal spend ceiling.",
            "Excluded categories (rent, education, fuel, jewellery, EMI) earn 0 base points on many cards.",
            "Verify offer validity timestamps and redemption limits per calendar month.",
        ],
    },
    {
        "id": "credit-score-habits",
        "category": "Credit Score",
        "title": "Responsible Credit Habits & Credit Utilisation Explained",
        "read_time": "5 min read",
        "summary": "How paying full statement balance on time and keeping utilisation below 30% supports long-term credit health without gimmicks.",
        "key_takeaways": [
            "Never pay only the Minimum Amount Due—interest starts accruing from transaction date on all fresh spends.",
            "Keep credit utilisation under 30% across cards.",
            "No app can guarantee a specific credit score jump; steady on-time payments build history naturally.",
        ],
    },
    {
        "id": "banking-fees-gst",
        "category": "Banking Fees",
        "title": "Hidden Banking Charges: Fuel Surcharges, Forex Markup & 18% GST",
        "read_time": "4 min read",
        "summary": "Understanding why a ₹1,000 annual fee actually costs ₹1,180 after GST, plus how Dynamic Currency Conversion silently adds 3–5%.",
        "key_takeaways": [
            "18% GST applies to annual fees, late fees, EMI processing fees, and interest charges.",
            "Always pay international transactions in local currency rather than INR DCC.",
            "Track annual fee waiver spend milestones to decide whether renewing a card makes net financial sense.",
        ],
    },
]

GLOSSARY = [
    {"term": "MCC (Merchant Category Code)", "definition": "A 4-digit code classifying a merchant's business (e.g. 5411 Grocery, 5541 Fuel) that determines card reward multipliers and exclusions."},
    {"term": "Instant Discount", "definition": "Immediate price reduction applied on the checkout screen, reducing the actual rupee outflow today."},
    {"term": "Cashback Cap", "definition": "Maximum rupee benefit allowed per transaction, billing cycle, or calendar month regardless of spend size."},
    {"term": "Reducing Balance EMI", "definition": "Loan amortisation where interest is calculated monthly on the remaining principal balance rather than original principal."},
    {"term": "Fuel Surcharge Waiver", "definition": "Reversal of the 1% card surcharge levied at petrol pumps (note: the 18% GST on surcharge is often not waived)."},
    {"term": "DPDP Act 2023", "definition": "India's Digital Personal Data Protection framework governing explicit user consent, data minimisation, access, and erasure."},
]


ARTICLE_REFERENCE_META = {
    "upi-vs-cards": {
        "source_name": "NPCI UPI Product Framework & RBI Zero-MDR Guidelines",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-01-15",
        "last_updated": "2026-11-01",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Assumes retail merchant P2M UPI checkout without gateway-specific surcharge and timely credit card statement settlement (no revolving balance)."
        ],
        "limitations": [
            "Certain utility, rent, or credit-card-on-UPI transactions above issuer thresholds may attract merchant or bank convenience charges."
        ],
    },
    "reward-points-truth": {
        "source_name": "Major Indian Issuer Reward Terms (HDFC / SBI / Axis / ICICI)",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-01-20",
        "last_updated": "2026-11-10",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Default SmartCard conservative realisable factor of 85% models typical statement-credit/catalogue haircuts and point expiry attrition."
        ],
        "limitations": [
            "Not a universal rule: airline/hotel transfer partners can yield higher ₹/point for travellers, whereas ₹99 + 18% GST redemption fees lower small redemptions."
        ],
    },
    "no-cost-emi-myth": {
        "source_name": "RBI Consumer Credit Master Directions & GST Fee Framework",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-02-01",
        "last_updated": "2026-11-05",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Calculations apply 18% GST on bank interest and processing fees on standard No-Cost EMI checkouts."
        ],
        "limitations": [
            "Foregone upfront instant discounts frequently make No-Cost EMI costlier than paying upfront via an eligible card or UPI."
        ],
    },
    "cashback-caps-fine-print": {
        "source_name": "Issuer Offer T&C Benchmarks & SmartCard Audit Rules",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-02-12",
        "last_updated": "2026-11-12",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Evaluates per-transaction and calendar-month promotional caps deterministically using user-declared usage."
        ],
        "limitations": [
            "MCC exclusions (rent, utilities, fuel, wallet loads, EMI) vary by issuer billing cycle and must be verified against card T&Cs."
        ],
    },
    "credit-score-habits": {
        "source_name": "RBI Credit Information Companies (CIC) Fair Practice Guidelines",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-03-01",
        "last_updated": "2026-11-01",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Keeping revolving credit utilisation under 30% and zero late payments generally preserves healthy Bureau profiles."
        ],
        "limitations": [
            "Educational summary only — Bureau scoring weights are proprietary and SmartCard does not access or pull external CIBIL/Experian files."
        ],
    },
    "banking-fees-gst": {
        "source_name": "Indian Financial Services GST (18%) & RBI Fee Disclosure Norms",
        "source_url": "https://www.rbi.org.in/",
        "published_at": "2026-03-10",
        "last_updated": "2026-11-15",
        "last_verified": "2026-11-30",
        "assumptions": [
            "Standard 18% GST applies to card annual fees, convenience fees, processing fees, forex markups, and EMI interest components."
        ],
        "limitations": [
            "Statutory tax rates or bank surcharge waiver limits (e.g., ₹400–₹4,000 fuel brackets) may change upon regulatory or issuer revision."
        ],
    },
}


@router.get("/guides")
async def get_education_guides():
    enriched = [
        {**art, **ARTICLE_REFERENCE_META.get(art["id"], {})}
        for art in ARTICLES
    ]
    return {"articles": enriched, "glossary": GLOSSARY}
