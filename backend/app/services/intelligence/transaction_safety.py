"""
Features 105–116: Intelligent Transaction Understanding & Payment Safety
======================================================================
105. Transaction Decoder
106. Invoice Intelligence
107. Transaction Pattern Explainer
108. Merchant Identity Cross-Checker
109. Unified Payment Records Vault
110. QR Merchant Verification
111. Payment Request Explainer
112. Duplicate Charge Monitor
113. Payment Network Health Monitor
114. Payment Status Reconciliation
115. Mandate Transparency Centre
116. Payment Scam Education Centre
"""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional
from urllib.parse import parse_qs, urlparse
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.analytics import UserTransaction
from app.models.ecosystem import MerchantPaymentAcceptance
from app.models.merchants import Merchant
from app.models.nextgen import CashExpenseRecord, PaymentMandate, PaymentRecordVaultItem, ProviderHealthStatus

TWO_PLACES = Decimal("0.01")


def _r2(v: Decimal) -> Decimal:
    return v.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


AGGREGATOR_PREFIXES = {
    "RAZP": "Razorpay",
    "RAZORPAY": "Razorpay",
    "RAZPAY": "Razorpay",
    "PYTM": "Paytm PG",
    "PAYTM": "Paytm PG",
    "PAYU": "PayU",
    "CF": "Cashfree",
    "CASHFREE": "Cashfree",
    "BILLDESK": "BillDesk",
    "CCAVENUE": "CCAvenue",
    "BHARATPE": "BharatPe",
}

DESCRIPTOR_RULES = [
    (["AMZ", "AMAZON", "AMZN"], "Amazon India", "ECOMMERCE", "5999", "Online marketplace shopping / electronics / household order"),
    (["FLIPKART", "FKRT"], "Flipkart", "ECOMMERCE", "5999", "Online marketplace shopping order"),
    (["SWIGGY", "SWIG", "BUNDL"], "Swiggy", "FOOD", "5812", "Food delivery or Instamart quick commerce order"),
    (["ZOMAT", "ZOMATO", "ETERNAL"], "Zomato", "FOOD", "5812", "Food delivery or dining settlement"),
    (["BLINKIT", "GROFERS"], "Blinkit", "GROCERIES", "5411", "10-minute grocery & essentials delivery"),
    (["BBASKET", "BIGBASKET", "BBNOW"], "BigBasket", "GROCERIES", "5411", "Supermarket groceries & pantry delivery"),
    (["IRCTC"], "IRCTC", "TRAVEL", "4112", "Indian Railways ticket booking / e-catering"),
    (["INDIGO", "6E"], "IndiGo Airlines", "TRAVEL", "4511", "Domestic/international flight ticket"),
    (["MAKEMYTRIP", "MMT"], "MakeMyTrip", "TRAVEL", "4722", "Flight, hotel, or holiday booking"),
    (["IOCL", "INDANE", "BPCL", "HPCL", "INDIANOIL"], "IndianOil / Fuel Station", "FUEL", "5541", "Retail fuel purchase"),
    (["BOOKMYSHOW", "BMS", "BIGTREE"], "BookMyShow", "ENTERTAINMENT", "7832", "Movie or live event ticket booking"),
    (["CROMA", "INFINITI"], "Croma", "ELECTRONICS", "5732", "Consumer electronics retail"),
    (["AIRTEL", "JIO", "VODAFONE", "VI ", "BESCOM", "MSEDCL", "TATAPOWER"], "Telecom / Electricity Utility", "UTILITIES", "4900", "Recurring telecom recharge or utility bill payment"),
    (["YOUTUBE", "GOOGLE", "NETFLIX", "SPOTIFY"], "Digital Media Subscription", "ENTERTAINMENT", "5815", "Streaming or digital app subscription"),
    (["DMART", "RELIANCE", "SMARTBAZAAR"], "Supermarket Retail", "GROCERIES", "5411", "Physical supermarket / department store purchase"),
]

MCC_LABELS = {
    "5411": ("Grocery Stores & Supermarkets", "GROCERIES"),
    "5812": ("Eating Places & Restaurants", "FOOD"),
    "5814": ("Fast Food / Food Delivery", "FOOD"),
    "5541": ("Service Stations / Fuel Pumps", "FUEL"),
    "5732": ("Electronics Stores", "ELECTRONICS"),
    "5999": ("Miscellaneous / E-Commerce Retail", "ECOMMERCE"),
    "4112": ("Passenger Railways", "TRAVEL"),
    "4511": ("Airlines", "TRAVEL"),
    "4900": ("Utilities — Electric/Gas/Water", "UTILITIES"),
    "0000": ("Personal / Unclassified P2P Account", "PEER_TO_PEER"),
}

SCAM_SCENARIOS = [
    {
        "id": "qr-receive-money",
        "title": "Buyer asks you to scan a UPI QR & enter PIN to 'receive' refund/payment",
        "channel": "UPI QR / OLX / Marketplace",
        "risk_level": "CRITICAL",
        "red_flags": [
            "Claiming you must scan a QR code or enter your UPI PIN to RECEIVE money",
            "Small ₹1 or ₹10 'test credit' followed by a high-value collect/QR ask",
        ],
        "correct_rule": "Scanning a QR and entering a UPI PIN ONLY DEBITS your account — receiving funds never requires a PIN or QR scan.",
        "quiz_question": "A buyer on a classifieds site sends a QR code saying 'Scan & enter your PIN to receive your ₹8,500 sofa payment.' What is happening?",
        "options": [
            "Normal verification required by NPCI before receiving funds",
            "A malicious debit attempt — entering your PIN will pay ₹8,500 OUT of your account",
            "A temporary hold that auto-reverses",
        ],
        "correct_option_index": 1,
    },
    {
        "id": "fake-bank-kyc",
        "title": "Urgent SMS/Call threatening Card/UPI block unless you share OTP or install AnyDesk",
        "channel": "SMS / Phone Impersonation",
        "risk_level": "CRITICAL",
        "red_flags": [
            "Creates false urgency ('Account blocks in 2 hours')",
            "Asks to install screen-sharing apps (AnyDesk/QuickSupport/TeamViewer) or share 6-digit OTP/CVV",
            "Uses non-bank mobile numbers or shortened URLs (bit.ly / .xyz / -kyc.com)",
        ],
        "correct_rule": "Banks NEVER request OTP, CVV, PIN, or remote screen-sharing apps for KYC.",
        "quiz_question": "An SMS claims your HDFC credit card will be suspended tonight unless you complete KYC via bit.ly link and confirm OTP. What should you do?",
        "options": [
            "Ignore the link and check directly inside your official bank mobile app or toll-free number on back of your card",
            "Open the link quickly to prevent card suspension",
            "Share the OTP only if the caller knows your card's first 6 digits",
        ],
        "correct_option_index": 0,
    },
    {
        "id": "courier-collect",
        "title": "Fake Courier ₹20 Re-delivery / Customs Fee UPI Collect Request",
        "channel": "UPI Collect / SMS Link",
        "risk_level": "HIGH",
        "red_flags": [
            "Unsolicited SMS for a parcel you never ordered",
            "Asks for a small ₹10–₹50 'address update fee' via a third-party card capture website",
        ],
        "correct_rule": "Small-fee phishing portals steal full 16-digit card credentials/international auto-debits in the background.",
        "quiz_question": "Why do scam links often ask for just ₹2 or ₹20 for parcel re-delivery by card?",
        "options": [
            "Courier companies always use unknown personal websites for ₹2 fees",
            "To capture your full card number, expiry, CVV, and trick you into entering a higher-amount OTP",
            "Because UPI does not support transfers under ₹50",
        ],
        "correct_option_index": 1,
    },
]


class TransactionSafetyService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # Feature 105: Transaction Decoder
    async def decode_transaction(
        self,
        raw_description: str,
        amount: Optional[Decimal] = None,
        channel: str = "CARD",
    ) -> dict:
        text = raw_description.strip()
        upper = text.upper()

        aggregator = None
        for prefix, name in AGGREGATOR_PREFIXES.items():
            if re.search(rf"\b{re.escape(prefix)}\b|\*{re.escape(prefix)}|{re.escape(prefix)}\*", upper):
                aggregator = name
                break

        if upper.startswith("UPI/") or "UPI" in upper:
            aggregator = aggregator or "NPCI UPI Switch"

        cleaned = re.sub(r"\b(POS|UPI|VPS|IPS|DR|CR|IMPS|NEFT|BIL|IN)\b", " ", upper)
        cleaned = re.sub(r"\d{4,}", " ", cleaned)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()

        # Check live DB Merchants first
        merchants = (await self.db.execute(select(Merchant))).scalars().all()
        matched_merchant = None
        matched_category = "GENERAL"
        matched_mcc = None
        purpose = "Merchant retail or service payment"
        confidence = "HEURISTIC_PATTERN"

        for m in merchants:
            tokens = [m.name.upper()] + [str(a).upper() for a in (m.aliases or [])]
            if any(tok and tok in upper for tok in tokens):
                matched_merchant = m.name
                confidence = "VERIFIED_MERCHANT_MATCH" if m.is_verified else "MERCHANT_ALIAS_MATCH"
                break

        for keywords, canon_name, cat, mcc, desc in DESCRIPTOR_RULES:
            if any(kw in upper for kw in keywords):
                matched_merchant = matched_merchant or canon_name
                matched_category = cat
                matched_mcc = mcc
                purpose = desc
                if confidence == "HEURISTIC_PATTERN":
                    confidence = "VERIFIED_RULE_MATCH"
                break

        if not matched_merchant:
            # Extract best human token from cleaned narration
            parts = [p for p in re.split(r"[\*/\- ]+", cleaned) if len(p) >= 3 and p not in AGGREGATOR_PREFIXES]
            matched_merchant = " ".join(parts[:3]).title() if parts else "Unidentified Merchant"
            confidence = "LOW_CONFIDENCE"
            purpose = "Description lacks a recognised registered merchant code; verify against your receipt."

        return {
            "raw_description": text,
            "channel": channel,
            "amount_inr": float(amount) if amount is not None else None,
            "decoded_merchant": matched_merchant,
            "category": matched_category,
            "probable_mcc": matched_mcc,
            "payment_intermediary": aggregator or ("Card Network POS/Online" if channel == "CARD" else channel),
            "plain_english_purpose": purpose,
            "confidence": confidence,
            "safety_note": "Verify unfamiliar charges against GST invoices or check Duplicate Charge Monitor before disputing.",
        }

    # Feature 106: Invoice Intelligence (+ optional save to Feature 109 Vault)
    async def parse_invoice(
        self,
        raw_text: str,
        merchant_name: Optional[str] = None,
        stated_total: Optional[Decimal] = None,
        save_to_vault: bool = False,
        user_id: Optional[UUID] = None,
    ) -> dict:
        lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
        inferred_merchant = merchant_name or (lines[0][:80] if lines else "Merchant Invoice")

        items = []
        subtotal = Decimal("0.00")
        tax = Decimal("0.00")
        discount = Decimal("0.00")
        extra_fees = Decimal("0.00")
        detected_total = stated_total

        for ln in lines:
            lower = ln.lower()
            amt_match = re.findall(r"(?:₹|rs\.?|inr)?\s*(-?\d+(?:,\d{3})*(?:\.\d{1,2})?)", ln, flags=re.I)
            last_num = Decimal(amt_match[-1].replace(",", "")) if amt_match else None

            if last_num is None:
                continue
            if any(k in lower for k in ["cgst", "sgst", "igst", "gst", "tax"]):
                tax += abs(last_num)
            elif any(k in lower for k in ["discount", "coupon", "promo off", "instant off", "saved"]):
                discount += abs(last_num)
            elif any(k in lower for k in ["delivery", "shipping", "platform fee", "convenience", "packaging", "handling"]):
                extra_fees += abs(last_num)
            elif any(k in lower for k in ["grand total", "total payable", "net payable", "amount paid", "invoice total"]):
                detected_total = abs(last_num)
            elif "subtotal" in lower or "item total" in lower:
                subtotal = abs(last_num)
            else:
                val = abs(last_num)
                if val > Decimal("0"):
                    label = re.sub(r"(?:₹|rs\.?|inr)\s*-?\d[\d,]*(?:\.\d{1,2})?", "", ln, flags=re.I).strip(" -:|")
                    if label:
                        items.append({"name": label[:100], "qty": 1, "price": float(val)})
                        subtotal += val

        if items and subtotal > Decimal("0") and sum(Decimal(str(i["price"])) for i in items) != subtotal:
            # Prefer explicit subtotal if line had item subtotal
            pass
        elif subtotal == Decimal("0") and detected_total:
            subtotal = max(Decimal("0.00"), detected_total - tax - extra_fees + discount)

        computed_payable = _r2(max(Decimal("0.00"), subtotal + tax + extra_fees - discount))
        final_payable = _r2(detected_total) if detected_total is not None else computed_payable
        mismatch = _r2(abs(final_payable - computed_payable))

        ref_match = re.search(r"(?:order|inv|invoice|ref|utr)[^\w]{0,3}#?([A-Z0-9\-]{5,25})", raw_text, flags=re.I)
        tx_ref = ref_match.group(1) if ref_match else None

        vault_id = None
        if save_to_vault and user_id:
            v = PaymentRecordVaultItem(
                user_id=user_id,
                record_type="INVOICE",
                merchant_name=inferred_merchant,
                transaction_ref=tx_ref,
                subtotal_amount=_r2(subtotal),
                tax_amount=_r2(tax),
                discount_amount=_r2(discount),
                extra_fees=_r2(extra_fees),
                total_amount=final_payable,
                extracted_items=items,
                tags=["parsed-invoice"],
                raw_text=raw_text[:4000],
                notes=f"Auto-parsed invoice explanation; computed ₹{computed_payable:,.2f}.",
            )
            self.db.add(v)
            await self.db.flush()
            vault_id = str(v.id)

        explanation = [
            f"Base item subtotal: ₹{_r2(subtotal):,.2f}",
            f"Taxes (GST / CGST / SGST): +₹{_r2(tax):,.2f}",
            f"Delivery / platform / convenience fees: +₹{_r2(extra_fees):,.2f}",
            f"Discounts & coupons deducted: -₹{_r2(discount):,.2f}",
            f"Calculated final payable: ₹{computed_payable:,.2f}"
            + (f" (matches stated total)" if mismatch <= Decimal("2.00") else f" (differs by ₹{mismatch:,.2f} — verify rounding or hidden surcharge)"),
        ]

        return {
            "merchant_name": inferred_merchant,
            "transaction_ref": tx_ref,
            "extracted_items": items,
            "subtotal_inr": float(_r2(subtotal)),
            "tax_inr": float(_r2(tax)),
            "extra_fees_inr": float(_r2(extra_fees)),
            "discount_inr": float(_r2(discount)),
            "computed_payable_inr": float(computed_payable),
            "stated_total_inr": float(final_payable),
            "reconciliation_gap_inr": float(mismatch),
            "itemised_explanation": explanation,
            "saved_vault_id": vault_id,
        }

    # Feature 107: Transaction Pattern Explainer
    async def explain_transaction_patterns(self, user_id: UUID) -> dict:
        txns = (
            await self.db.execute(
                select(UserTransaction)
                .where(UserTransaction.user_id == user_id)
                .order_by(UserTransaction.transaction_at.desc())
            )
        ).scalars().all()
        cash_rows = (
            await self.db.execute(select(CashExpenseRecord).where(CashExpenseRecord.user_id == user_id))
        ).scalars().all()

        if not txns and not cash_rows:
            return {
                "has_sufficient_data": False,
                "transactions_analysed": 0,
                "recurring_merchants": [],
                "unusual_changes": [],
                "summary": "No authorised transactions or cash logs recorded yet.",
            }

        by_merch: dict[str, list[Decimal]] = defaultdict(list)
        digital_total = Decimal("0.00")
        for t in txns:
            label = t.merchant_name_raw or "Merchant"
            by_merch[label].append(t.amount)
            digital_total += t.amount
        cash_total = sum((c.amount for c in cash_rows), Decimal("0.00"))

        recurring = []
        unusual = []
        all_amounts = [t.amount for t in txns]
        overall_avg = (sum(all_amounts, Decimal("0.00")) / len(all_amounts)) if all_amounts else Decimal("0.00")

        for merch, vals in by_merch.items():
            avg_m = sum(vals, Decimal("0.00")) / len(vals)
            if len(vals) >= 2:
                recurring.append({
                    "merchant": merch,
                    "occurrences": len(vals),
                    "average_ticket_inr": float(_r2(avg_m)),
                    "total_spent_inr": float(_r2(sum(vals, Decimal("0.00")))),
                })
            if overall_avg > 0 and max(vals) > overall_avg * Decimal("2.0"):
                unusual.append({
                    "merchant": merch,
                    "observed_amount_inr": float(_r2(max(vals))),
                    "baseline_avg_inr": float(_r2(overall_avg)),
                    "reason": f"Spend at {merch} (₹{max(vals):,.2f}) is more than 2x your overall average ticket (₹{overall_avg:,.2f}).",
                })

        return {
            "has_sufficient_data": True,
            "transactions_analysed": len(txns),
            "cash_records_analysed": len(cash_rows),
            "digital_total_inr": float(_r2(digital_total)),
            "cash_total_inr": float(_r2(cash_total)),
            "recurring_merchants": recurring,
            "unusual_changes": unusual,
            "summary": (
                f"Analysed {len(txns)} authorised digital transactions (₹{digital_total:,.2f}) and "
                f"{len(cash_rows)} cash records (₹{cash_total:,.2f})."
            ),
        }

    # Feature 108: Merchant Identity Cross-Checker
    async def cross_check_merchant(
        self,
        claimed_merchant: str,
        statement_descriptor: Optional[str] = None,
        website_domain: Optional[str] = None,
        upi_vpa: Optional[str] = None,
    ) -> dict:
        merchants = (await self.db.execute(select(Merchant))).scalars().all()
        claim_low = claimed_merchant.strip().lower()
        found = next(
            (m for m in merchants if m.name.lower() in claim_low or claim_low in m.name.lower() or any(str(a).lower() in claim_low for a in (m.aliases or []))),
            None,
        )

        findings = []
        risk = "LOW"
        if not found:
            findings.append("Merchant not yet in SmartCard verified merchant directory — treat identity as UNVERIFIED.")
            risk = "MEDIUM"
        else:
            findings.append(f"Matched verified registry entry: {found.name} ({found.website_url or 'no URL stored'}).")

        if website_domain and found and found.website_url:
            official_host = urlparse(found.website_url).netloc.lower().replace("www.", "")
            check_host = website_domain.lower().replace("https://", "").replace("http://", "").split("/")[0].replace("www.", "")
            if official_host and check_host and not (check_host == official_host or check_host.endswith("." + official_host)):
                findings.append(f"DOMAIN MISMATCH: Supplied '{check_host}' does not match official '{official_host}'!")
                risk = "HIGH"

        if statement_descriptor:
            desc_low = statement_descriptor.lower()
            brand_root = (found.name.split()[0].lower() if found else claim_low.split()[0])
            if brand_root and brand_root[:4] not in desc_low and not any(k.lower() in desc_low for k in (found.aliases if found else [])):
                findings.append("Statement descriptor does not visibly contain the claimed merchant name (may be payment aggregator/parent company).")
                if risk == "LOW":
                    risk = "MEDIUM"

        if upi_vpa:
            if "@" not in upi_vpa:
                findings.append("Invalid UPI VPA format (missing @handle).")
                risk = "HIGH"
            elif re.search(r"^\d{10}@", upi_vpa):
                findings.append("VPA uses a 10-digit mobile number — typical of an individual P2P wallet rather than an incorporated corporate merchant.")
                if risk == "LOW":
                    risk = "MEDIUM"

        return {
            "claimed_merchant": claimed_merchant,
            "verified_registry_match": found.name if found else None,
            "official_website": found.website_url if found else None,
            "discrepancy_risk": risk,
            "findings": findings,
        }

    # Feature 110: QR Merchant Verification
    async def verify_qr_merchant(
        self,
        qr_payload: Optional[str] = None,
        vpa: Optional[str] = None,
        payee_name: Optional[str] = None,
        mcc: Optional[str] = None,
        amount: Optional[Decimal] = None,
    ) -> dict:
        parsed_vpa = vpa or ""
        parsed_name = payee_name or ""
        parsed_mcc = mcc or ""
        parsed_amount = amount
        parsed_note = ""

        if qr_payload and qr_payload.strip().lower().startswith("upi://"):
            u = urlparse(qr_payload.strip())
            q = parse_qs(u.query)
            parsed_vpa = parsed_vpa or q.get("pa", [""])[0]
            parsed_name = parsed_name or q.get("pn", [""])[0]
            parsed_mcc = parsed_mcc or q.get("mc", [""])[0]
            parsed_note = q.get("tn", [""])[0]
            if not parsed_amount and "am" in q:
                try:
                    parsed_amount = Decimal(q["am"][0])
                except Exception:
                    pass

        warnings = []
        trust_level = "VERIFIED_MERCHANT_QR"

        if not parsed_vpa or "@" not in parsed_vpa:
            warnings.append("Missing or malformed UPI VPA (`pa`). Do not proceed unless merchant identity is confirmed.")
            trust_level = "SUSPICIOUS"
        else:
            local, handle = parsed_vpa.lower().split("@", 1)
            if re.match(r"^\d{10}$", local):
                warnings.append("VPA points to an individual 10-digit phone number rather than a verified business handle.")
                trust_level = "UNVERIFIED_P2P_OR_SMALL_MERCHANT"
            if any(k in parsed_note.lower() or k in parsed_name.lower() for k in ["refund", "cashback", "prize", "lottery", "kyc"]):
                warnings.append("CRITICAL SCAM FLAG: QR claims 'refund/cashback/prize/KYC'. Entering your UPI PIN DEBITS money — never pay to receive funds!")
                trust_level = "HIGH_RISK_SCAM_INDICATOR"

        mcc_info = MCC_LABELS.get(parsed_mcc, ("Unlisted / Unknown MCC", "GENERAL"))
        if parsed_mcc in ("", "0000") and trust_level == "VERIFIED_MERCHANT_QR":
            trust_level = "P2P_OR_UNVERIFIED_MERCHANT"
            warnings.append("QR has no commercial Merchant Category Code (MCC=0000); card-on-UPI rewards likely excluded.")

        return {
            "vpa": parsed_vpa or None,
            "payee_name": parsed_name or "Not Specified",
            "mcc": parsed_mcc or "Not Provided",
            "mcc_description": mcc_info[0],
            "inferred_category": mcc_info[1],
            "prefilled_amount_inr": float(parsed_amount) if parsed_amount is not None else None,
            "transaction_note": parsed_note or None,
            "trust_classification": trust_level,
            "warnings": warnings,
            "rupay_credit_eligible": parsed_mcc not in ("", "0000") and "@" in parsed_vpa,
            "mandatory_rule": "Scanning a QR & entering PIN ONLY sends money OUT of your bank/card.",
        }

    # Feature 111: Payment Request Explainer
    def explain_payment_request(
        self,
        requester_name: str,
        amount: Decimal,
        request_type: str = "UPI_COLLECT",
        vpa_or_source: Optional[str] = None,
        note: Optional[str] = None,
        claims_to_send_you_money: bool = False,
    ) -> dict:
        risk = "LOW"
        flags = []
        note_l = (note or "").lower()

        if claims_to_send_you_money or any(w in note_l for w in ["refund", "receive", "prize", "lottery", "winner", "kyc"]):
            risk = "CRITICAL"
            flags.append("SCAM ALERT: Approving ANY collect/mandate request moves money FROM your account, NEVER into it.")
        if amount >= Decimal("10000"):
            flags.append("High-value request (≥ ₹10,000): double-check payee legal name & invoice number.")
            if risk == "LOW":
                risk = "MEDIUM"
        if request_type == "AUTOPAY_MANDATE":
            purpose = f"Authorises {requester_name} to debit up to ₹{amount:,.2f} periodically without repeating PIN per cycle."
        elif request_type == "PAYMENT_LINK":
            purpose = f"External checkout link asking you to transfer ₹{amount:,.2f} to {requester_name}."
        else:
            purpose = f"Incoming collect request asking your immediate UPI PIN approval to DEBIT ₹{amount:,.2f} to {requester_name}."

        return {
            "requester_name": requester_name,
            "vpa_or_source": vpa_or_source,
            "request_type": request_type,
            "amount_inr": float(_r2(amount)),
            "what_approval_does": purpose,
            "risk_level": risk,
            "red_flags": flags,
            "pre_approval_checklist": [
                "Confirm YOU initiated a purchase or subscription with this exact business right now.",
                "Verify exact rupee figure matches checkout screen before entering UPI PIN or OTP.",
                "Never approve a collect request to receive refunds, cashback, or OLX buyer payments.",
            ],
        }

    # Feature 112: Duplicate Charge Monitor
    async def detect_duplicate_charges(self, user_id: UUID) -> dict:
        txns = (
            await self.db.execute(
                select(UserTransaction)
                .where(UserTransaction.user_id == user_id)
                .order_by(UserTransaction.transaction_at.desc())
            )
        ).scalars().all()

        suspects = []
        for i in range(len(txns)):
            for j in range(i + 1, len(txns)):
                a, b = txns[i], txns[j]
                hours_apart = abs((a.transaction_at - b.transaction_at).total_seconds()) / 3600.0
                if hours_apart > 48:
                    continue
                m_a = (a.merchant_name_raw or str(a.merchant_id or "")).lower()
                m_b = (b.merchant_name_raw or str(b.merchant_id or "")).lower()
                same_merch = bool(m_a and m_b and (m_a == m_b or (a.merchant_id and a.merchant_id == b.merchant_id)))
                amt_diff = abs(a.amount - b.amount)
                if same_merch and amt_diff <= max(Decimal("1.00"), a.amount * Decimal("0.01")):
                    suspects.append({
                        "merchant": a.merchant_name_raw or "Merchant",
                        "amount_inr": float(a.amount),
                        "first_txn_at": b.transaction_at.isoformat(),
                        "second_txn_at": a.transaction_at.isoformat(),
                        "hours_apart": round(hours_apart, 2),
                        "risk": "POTENTIAL_DUPLICATE",
                        "recommended_action": "Wait for T+1 (UPI) / T+5 (Card) auto-reversal before raising bank chargeback; open Dispute Pack if unreversed.",
                    })

        return {
            "transactions_scanned": len(txns),
            "potential_duplicates_found": len(suspects),
            "flagged_pairs": suspects,
            "status": "ACTION_REQUIRED" if suspects else "CLEAN",
        }

    # Feature 114: Payment Status Reconciliation
    def reconcile_payment_status(
        self,
        rail: str,
        initiated_status: str,
        gateway_status: str,
        bank_settlement_status: str,
        amount_debited_from_bank: bool,
        merchant_order_confirmed: bool,
        hours_elapsed: Decimal = Decimal("1.0"),
        amount: Decimal = Decimal("0.00"),
    ) -> dict:
        tat_hours = 24 if rail.upper() == "UPI" else 120  # RBI T+1 (UPI) vs T+5 days (Cards)

        if amount_debited_from_bank and merchant_order_confirmed and bank_settlement_status.upper() == "SETTLED":
            classification = "SETTLED_MATCHED"
            explanation = "All 3 legs (Initiation, Gateway, Settlement) match — transaction is complete."
            next_step = "No action needed; archive receipt in Vault."
        elif amount_debited_from_bank and not merchant_order_confirmed:
            if hours_elapsed > Decimal(tat_hours):
                classification = "REVERSAL_OVERDUE_COMPENSATION_ELIGIBLE"
                days_late = int((hours_elapsed - Decimal(tat_hours)) / Decimal("24")) + 1
                explanation = (
                    f"Account was debited ₹{amount:,.2f} without merchant confirmation and exceeded RBI {tat_hours//24}-day auto-reversal window "
                    f"(eligible for ₹{days_late * 100} RBI failed-transaction compensation at ₹100/day)."
                )
                next_step = "Escalate immediately to bank Nodal Officer via Feature 95 Dispute Assistant."
            else:
                classification = "HANGING_DEBIT_AUTO_REVERSAL_PENDING"
                explanation = f"Account debited without merchant order confirmation. DO NOT RETRY on same gateway; bank auto-reversal window is T+{tat_hours//24} business days."
                next_step = "Wait for reversal TAT or switch to an independent rail only if urgent."
        elif not amount_debited_from_bank and gateway_status.upper() in ("FAILED", "TIMEOUT"):
            classification = "FAILED_SAFELY_NO_DEBIT"
            explanation = "Gateway failed cleanly with zero bank debit — safe to pay again."
            next_step = "Retry safely using best available card/UPI."
        else:
            classification = "IN_FLIGHT_PENDING"
            explanation = "Settlement confirmation between gateway and issuing bank is still in progress."
            next_step = "Refresh order status after 15–30 minutes before retrying."

        return {
            "rail": rail.upper(),
            "classification": classification,
            "rbi_auto_reversal_tat_days": tat_hours // 24,
            "explanation": explanation,
            "recommended_next_step": next_step,
        }
