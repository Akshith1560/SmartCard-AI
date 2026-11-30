"""
Features 117–122: Advanced Price and Purchase Intelligence
==========================================================
117. Unit Price Intelligence
118. Promotional Price Authenticity
119. Bundle Value Intelligence
120. Tax and Fee Breakdown
121. Product Identity Matching
122. Regional Price Intelligence
"""
from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.nextgen import PriceHistoryRecord, ProductCatalogItem

TWO_PLACES = Decimal("0.01")


def _r2(v: Decimal) -> Decimal:
    return v.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


# Normalize mass to grams, volume to millilitres, count to pieces
UNIT_FACTORS = {
    "mg": ("MASS", Decimal("0.001"), "100g", Decimal("100")),
    "g": ("MASS", Decimal("1"), "100g", Decimal("100")),
    "kg": ("MASS", Decimal("1000"), "100g", Decimal("100")),
    "ml": ("VOLUME", Decimal("1"), "100ml", Decimal("100")),
    "l": ("VOLUME", Decimal("1000"), "100ml", Decimal("100")),
    "pcs": ("COUNT", Decimal("1"), "unit", Decimal("1")),
    "unit": ("COUNT", Decimal("1"), "unit", Decimal("1")),
    "pack": ("COUNT", Decimal("1"), "unit", Decimal("1")),
}


class PriceIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # Feature 117: Unit Price Intelligence
    def compare_unit_prices(self, items: list[dict]) -> dict:
        evaluated = []
        dimensions = set()
        for item in items:
            unit = str(item.get("unit", "unit")).lower().strip()
            dim, mult, ref_label, ref_qty = UNIT_FACTORS.get(unit, ("COUNT", Decimal("1"), "unit", Decimal("1")))
            dimensions.add(dim)
            qty = Decimal(str(item["quantity"]))
            price = Decimal(str(item["total_price"]))
            base_units = qty * mult
            per_ref = _r2((price / base_units) * ref_qty) if base_units > 0 else Decimal("0.00")
            evaluated.append({
                "label": item["label"],
                "total_price_inr": float(_r2(price)),
                "raw_quantity": float(qty),
                "raw_unit": unit,
                "dimension": dim,
                "normalized_unit_label": f"₹ per {ref_label}",
                "normalized_unit_price_inr": float(per_ref),
            })

        ranked = sorted(evaluated, key=lambda x: x["normalized_unit_price_inr"])
        comparable = len(dimensions) <= 1 and len(ranked) >= 2
        savings_pct = Decimal("0.0")
        if comparable and ranked[-1]["normalized_unit_price_inr"] > 0:
            best_p = Decimal(str(ranked[0]["normalized_unit_price_inr"]))
            worst_p = Decimal(str(ranked[-1]["normalized_unit_price_inr"]))
            savings_pct = _r2(((worst_p - best_p) / worst_p) * Decimal("100"))

        return {
            "comparable_same_dimension": comparable,
            "best_value_option": ranked[0] if ranked else None,
            "savings_vs_worst_pct": float(savings_pct),
            "ranked_options": ranked,
            "warning": None if comparable else "Options span incompatible measurement dimensions (e.g. grams vs millilitres); compare within identical dimensions.",
        }

    # Feature 118: Promotional Price Authenticity
    async def check_promo_price_authenticity(
        self,
        product_query: str,
        listed_price: Decimal,
        stated_mrp: Optional[Decimal] = None,
        manual_avg_30d: Optional[Decimal] = None,
        manual_low_90d: Optional[Decimal] = None,
    ) -> dict:
        q_low = product_query.lower().strip()
        prods = (await self.db.execute(select(ProductCatalogItem))).scalars().all()
        prod = next((p for p in prods if q_low in p.product_name.lower() or q_low in p.sku.lower()), None)

        avg_30d = manual_avg_30d
        low_90d = manual_low_90d
        mrp = stated_mrp
        history_source = "User-supplied benchmark"

        if prod:
            recs = (
                await self.db.execute(select(PriceHistoryRecord).where(PriceHistoryRecord.product_id == prod.id))
            ).scalars().all()
            if recs:
                avg_30d = avg_30d or _r2(sum((r.avg_30d_price for r in recs), Decimal("0")) / len(recs))
                low_90d = low_90d or min(r.low_90d_price for r in recs)
                mrp = mrp or recs[0].mrp
                history_source = f"SmartCard Price History ({len(recs)} merchant listings for {prod.sku})"

        banner_disc_pct = Decimal("0.0")
        if mrp and mrp > 0 and listed_price < mrp:
            banner_disc_pct = _r2(((mrp - listed_price) / mrp) * Decimal("100"))

        verdict = "INSUFFICIENT_HISTORY"
        true_delta_vs_avg = Decimal("0.00")
        explanation = "No 30-day historical price benchmark available for this SKU."

        if avg_30d and avg_30d > 0:
            true_delta_vs_avg = _r2(avg_30d - listed_price)
            if listed_price <= (low_90d or avg_30d):
                verdict = "GENUINE_LOW_PRICE"
                explanation = f"Genuine deal: ₹{listed_price:,.2f} beats both 30-day average (₹{avg_30d:,.2f}) and 90-day low (₹{low_90d:,.2f})."
            elif listed_price < avg_30d * Decimal("0.97"):
                verdict = "GENUINE_MODERATE_DISCOUNT"
                explanation = f"True saving of ₹{true_delta_vs_avg:,.2f} vs 30-day average ₹{avg_30d:,.2f} (banner discount vs inflated MRP can exaggerate savings)."
            elif listed_price <= avg_30d * Decimal("1.02"):
                verdict = "TYPICAL_EVERYDAY_PRICE"
                explanation = f"Banner shows {banner_disc_pct}% off MRP, but ₹{listed_price:,.2f} matches normal 30-day selling price (₹{avg_30d:,.2f})."
            else:
                verdict = "MISLEADING_MARKED_UP_PROMO"
                explanation = f"Warning: Despite '{banner_disc_pct}% off MRP', listed ₹{listed_price:,.2f} is ₹{abs(true_delta_vs_avg):,.2f} HIGHER than the 30-day average (₹{avg_30d:,.2f})."

        return {
            "product_query": product_query,
            "matched_sku": prod.sku if prod else None,
            "listed_price_inr": float(_r2(listed_price)),
            "stated_mrp_inr": float(_r2(mrp)) if mrp else None,
            "avg_30d_price_inr": float(_r2(avg_30d)) if avg_30d else None,
            "low_90d_price_inr": float(_r2(low_90d)) if low_90d else None,
            "advertised_mrp_discount_pct": float(banner_disc_pct),
            "true_saving_vs_30d_avg_inr": float(true_delta_vs_avg),
            "authenticity_verdict": verdict,
            "history_source": history_source,
            "explanation": explanation,
        }

    # Feature 119: Bundle Value Intelligence
    def evaluate_bundle_value(
        self,
        bundle_name: str,
        bundle_price: Decimal,
        components: list[dict],
    ) -> dict:
        all_total = Decimal("0.00")
        needed_total = Decimal("0.00")
        unneeded = []
        for c in components:
            p = Decimal(str(c["standalone_price"]))
            all_total += p
            if c.get("needed_by_user", True):
                needed_total += p
            else:
                unneeded.append(c["name"])

        headline_saving = _r2(all_total - bundle_price)
        effective_saving_for_you = _r2(needed_total - bundle_price)

        if effective_saving_for_you > Decimal("0"):
            verdict = "WORTH_BUYING_BUNDLE"
            note = f"Genuine savings of ₹{effective_saving_for_you:,.2f} even counting ONLY the items you actually want."
        elif headline_saving > Decimal("0") and effective_saving_for_you <= Decimal("0"):
            verdict = "FORCED_ADDON_TRAP"
            note = (
                f"Bundle looks ₹{headline_saving:,.2f} cheaper vs full retail, BUT excluding unneeded extras "
                f"({', '.join(unneeded)}), buying needed items individually saves ₹{abs(effective_saving_for_you):,.2f}!"
            )
        else:
            verdict = "OVERPRICED_BUNDLE"
            note = f"Buying individual items separately costs ₹{abs(headline_saving):,.2f} less than the bundle."

        return {
            "bundle_name": bundle_name,
            "bundle_price_inr": float(_r2(bundle_price)),
            "all_components_standalone_inr": float(_r2(all_total)),
            "needed_components_standalone_inr": float(_r2(needed_total)),
            "headline_bundle_discount_inr": float(headline_saving),
            "true_personal_net_value_inr": float(effective_saving_for_you),
            "verdict": verdict,
            "explanation": note,
        }

    # Feature 120: Tax and Fee Breakdown
    def breakdown_taxes_and_fees(
        self,
        listed_price: Decimal,
        gst_rate_pct: Decimal = Decimal("18.0"),
        gst_inclusive: bool = True,
        platform_or_convenience_fee: Decimal = Decimal("0.00"),
        delivery_fee: Decimal = Decimal("0.00"),
        discount_applied: Decimal = Decimal("0.00"),
    ) -> dict:
        rate = gst_rate_pct / Decimal("100")
        if gst_inclusive:
            base_pre_gst = _r2(listed_price / (Decimal("1") + rate)) if rate > 0 else _r2(listed_price)
            product_gst = _r2(listed_price - base_pre_gst)
            product_gross = _r2(listed_price)
        else:
            base_pre_gst = _r2(listed_price)
            product_gst = _r2(listed_price * rate)
            product_gross = _r2(base_pre_gst + product_gst)

        fee_gst = _r2(platform_or_convenience_fee * Decimal("0.18"))
        total_fees_and_gst = _r2(platform_or_convenience_fee + fee_gst + delivery_fee)
        final_payable = _r2(max(Decimal("0.00"), product_gross + total_fees_and_gst - discount_applied))

        return {
            "listed_price_inr": float(_r2(listed_price)),
            "gst_inclusive_pricing": gst_inclusive,
            "gst_rate_pct": float(gst_rate_pct),
            "base_pre_tax_inr": float(base_pre_gst),
            "product_gst_inr": float(product_gst),
            "platform_convenience_fee_inr": float(_r2(platform_or_convenience_fee)),
            "gst_on_fee_18pct_inr": float(fee_gst),
            "delivery_fee_inr": float(_r2(delivery_fee)),
            "discount_deducted_inr": float(_r2(discount_applied)),
            "final_payable_inr": float(final_payable),
            "effective_tax_and_fee_load_pct": float(_r2(((product_gst + total_fees_and_gst) / base_pre_gst) * Decimal("100"))) if base_pre_gst > 0 else 0.0,
        }

    # Feature 121 & 122: Product Identity Matching + Regional Price Intelligence
    async def match_products_and_regions(
        self,
        query: Optional[str] = None,
        region_filter: Optional[str] = None,
    ) -> dict:
        prods = (await self.db.execute(select(ProductCatalogItem))).scalars().all()
        if query:
            ql = query.lower().strip()
            prods = [p for p in prods if ql in p.product_name.lower() or ql in p.sku.lower() or ql in p.brand.lower()]

        results = []
        for p in prods:
            recs = (
                await self.db.execute(select(PriceHistoryRecord).where(PriceHistoryRecord.product_id == p.id))
            ).scalars().all()
            if region_filter:
                rf = region_filter.lower()
                filtered_recs = [r for r in recs if rf in r.region.lower()]
                if filtered_recs:
                    recs = filtered_recs
            listings = [
                {
                    "merchant_name": r.merchant_name,
                    "region": r.region,
                    "listed_price_inr": float(r.listed_price),
                    "delivery_fee_inr": float(r.delivery_fee),
                    "landed_price_inr": float(_r2(r.listed_price + r.delivery_fee)),
                    "avg_30d_price_inr": float(r.avg_30d_price),
                    "low_90d_price_inr": float(r.low_90d_price),
                    "is_verified_listing": r.is_verified_listing,
                    "product_url": r.product_url,
                }
                for r in recs
            ]
            listings.sort(key=lambda x: x["landed_price_inr"])
            results.append({
                "sku": p.sku,
                "product_name": p.product_name,
                "brand": p.brand,
                "category": p.category,
                "specs": p.specs,
                "unit_quantity": float(p.unit_quantity),
                "unit_type": p.unit_type,
                "matched_listings": listings,
                "lowest_landed_option": listings[0] if listings else None,
            })

        return {"products": results, "total_matched": len(results)}
