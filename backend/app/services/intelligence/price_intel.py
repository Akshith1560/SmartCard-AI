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

from collections import defaultdict
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.nextgen import PriceHistoryRecord, ProductCatalogItem

TWO_PLACES = Decimal("0.01")
FOUR_PLACES = Decimal("0.0001")


def _r2(v: Decimal) -> Decimal:
    return v.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _r4(v: Decimal) -> Decimal:
    return v.quantize(FOUR_PLACES, rounding=ROUND_HALF_UP)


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
        evaluated: list[tuple[Decimal, dict]] = []
        dimensions = set()
        for item in items:
            unit = str(item.get("unit", "")).lower().strip()
            if unit not in UNIT_FACTORS:
                supported = ", ".join(sorted(UNIT_FACTORS.keys()))
                raise ValueError(f"Unsupported unit '{unit}'. Supported units: {supported}.")
            dim, mult, ref_label, ref_qty = UNIT_FACTORS[unit]
            dimensions.add(dim)
            qty = Decimal(str(item["quantity"]))
            pack_size = Decimal(str(item.get("pack_size", 1) or 1))
            price = Decimal(str(item["total_price"]))
            if qty <= 0 or pack_size <= 0 or price <= 0:
                raise ValueError("Price, quantity, and pack size must all be greater than zero.")
            min_supported = Decimal("0.000001")
            max_supported = Decimal("1000000000000")
            if (
                qty < min_supported
                or pack_size < min_supported
                or price < min_supported
                or qty > max_supported
                or pack_size > max_supported
                or price > max_supported
            ):
                raise ValueError(
                    "Price, quantity, and pack size must be between 0.000001 and 1,000,000,000,000."
                )
            base_units = qty * pack_size * mult
            per_ref_exact = (price / base_units) * ref_qty
            try:
                per_ref_display = _r2(per_ref_exact)
                per_ref_exact_4 = _r4(per_ref_exact)
            except InvalidOperation as exc:
                raise ValueError("Computed unit price exceeds supported numeric precision.") from exc
            evaluated.append(
                (
                    per_ref_exact,
                    {
                        "label": item["label"],
                        "total_price_inr": float(_r2(price)),
                        "raw_quantity": float(qty),
                        "pack_size": float(pack_size),
                        "raw_unit": unit,
                        "dimension": dim,
                        "normalized_unit_label": f"₹ per {ref_label}",
                        "normalized_unit_price_inr": float(per_ref_display),
                        "normalized_unit_price_exact_inr": float(per_ref_exact_4),
                    },
                )
            )

        evaluated.sort(key=lambda pair: pair[0])
        ranked = [entry for _, entry in evaluated]
        comparable = len(dimensions) == 1 and len(ranked) >= 2
        savings_pct = Decimal("0.0")
        if comparable and evaluated[-1][0] > 0:
            best_p = evaluated[0][0]
            worst_p = evaluated[-1][0]
            savings_pct = _r2(((worst_p - best_p) / worst_p) * Decimal("100"))

        return {
            "comparable_same_dimension": comparable,
            "best_value_option": ranked[0] if comparable else None,
            "savings_vs_worst_pct": float(savings_pct) if comparable else 0.0,
            "ranked_options": ranked,
            "warning": None
            if comparable
            else "Options span incompatible measurement dimensions (e.g. grams vs millilitres); no single winner can be declared across different dimensions.",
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
        used_user_benchmark = manual_avg_30d is not None or manual_low_90d is not None
        used_catalog_history = False
        used_catalog_mrp = False
        history_as_of: Optional[str] = None
        history_source = "User-supplied benchmark" if used_user_benchmark else "No historical benchmark available"

        if prod:
            recs = (
                await self.db.execute(select(PriceHistoryRecord).where(PriceHistoryRecord.product_id == prod.id))
            ).scalars().all()
            if recs:
                if avg_30d is None:
                    avg_30d = _r2(sum((r.avg_30d_price for r in recs), Decimal("0")) / len(recs))
                    used_catalog_history = True
                if low_90d is None:
                    low_90d = min(r.low_90d_price for r in recs)
                    used_catalog_history = True
                if mrp is None:
                    mrp = recs[0].mrp
                    used_catalog_mrp = True
                if used_catalog_history:
                    latest_ts = max((r.recorded_at for r in recs if r.recorded_at is not None), default=None)
                    history_as_of = latest_ts.isoformat() if latest_ts else None
                    history_source = (
                        f"User-supplied benchmark supplemented with SmartCard Seeded Catalogue Snapshot ({len(recs)} stored listings for {prod.sku}; not a live merchant feed)"
                        if used_user_benchmark
                        else f"SmartCard Seeded Catalogue Snapshot ({len(recs)} stored listings for {prod.sku}; not a live merchant feed)"
                    )

        if used_user_benchmark and used_catalog_history:
            data_origin = "USER_SUPPLIED_AND_SEEDED_CATALOG"
        elif used_user_benchmark:
            data_origin = "USER_SUPPLIED"
        elif used_catalog_history:
            data_origin = "SEEDED_CATALOG_SNAPSHOT"
        else:
            data_origin = "UNAVAILABLE"

        mrp_source = (
            "USER_SUPPLIED"
            if stated_mrp is not None
            else ("SEEDED_CATALOG_SNAPSHOT" if used_catalog_mrp else "UNAVAILABLE")
        )

        banner_disc_pct = Decimal("0.0")
        if mrp and mrp > 0 and listed_price < mrp:
            banner_disc_pct = _r2(((mrp - listed_price) / mrp) * Decimal("100"))

        verdict = "INSUFFICIENT_HISTORY"
        true_delta_vs_avg = Decimal("0.00")
        explanation = "No 30-day historical price benchmark available for this SKU."

        if avg_30d and avg_30d > 0:
            true_delta_vs_avg = _r2(avg_30d - listed_price)
            if low_90d is not None and listed_price <= low_90d:
                verdict = "GENUINE_LOW_PRICE"
                explanation = (
                    f"Genuine deal: ₹{listed_price:,.2f} beats or matches both the 30-day average "
                    f"(₹{avg_30d:,.2f}) and 90-day low (₹{low_90d:,.2f})."
                )
            elif low_90d is None and listed_price <= avg_30d * Decimal("0.90"):
                verdict = "GENUINE_LOW_PRICE"
                explanation = (
                    f"Strong deal: ₹{listed_price:,.2f} is more than 10% below the 30-day average "
                    f"(₹{avg_30d:,.2f}); 90-day low was not provided."
                )
            elif listed_price < avg_30d * Decimal("0.97"):
                verdict = "GENUINE_MODERATE_DISCOUNT"
                explanation = (
                    f"True saving of ₹{true_delta_vs_avg:,.2f} vs 30-day average ₹{avg_30d:,.2f} "
                    "(banner discount vs inflated MRP can exaggerate savings)."
                )
            elif listed_price <= avg_30d * Decimal("1.02"):
                verdict = "TYPICAL_EVERYDAY_PRICE"
                explanation = (
                    f"Banner shows {banner_disc_pct}% off MRP, but ₹{listed_price:,.2f} matches normal "
                    f"30-day selling price (₹{avg_30d:,.2f})."
                )
            else:
                verdict = "MISLEADING_MARKED_UP_PROMO"
                explanation = (
                    f"Warning: Despite '{banner_disc_pct}% off MRP', listed ₹{listed_price:,.2f} is "
                    f"₹{abs(true_delta_vs_avg):,.2f} HIGHER than the 30-day average (₹{avg_30d:,.2f})."
                )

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
            "data_origin": data_origin,
            "mrp_source": mrp_source,
            "history_as_of": history_as_of,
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
            qty = Decimal(str(c.get("quantity", 1) or 1))
            p = Decimal(str(c["standalone_price"])) * qty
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
        elif headline_saving > Decimal("0") and effective_saving_for_you <= Decimal("0") and unneeded:
            verdict = "FORCED_ADDON_TRAP"
            note = (
                f"Bundle looks ₹{headline_saving:,.2f} cheaper vs full retail, BUT excluding unneeded extras "
                f"({', '.join(unneeded)}), buying needed items individually saves ₹{abs(effective_saving_for_you):,.2f}!"
            )
        elif effective_saving_for_you == Decimal("0"):
            verdict = "BREAK_EVEN_BUNDLE"
            note = "Bundle price matches the standalone cost of the items you need (₹0.00 net saving)."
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
        apply_fee_gst: bool = True,
        fee_gst_rate_pct: Decimal = Decimal("18.0"),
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

        effective_fee_gst_rate = (fee_gst_rate_pct / Decimal("100")) if apply_fee_gst else Decimal("0.00")
        fee_gst = _r2(platform_or_convenience_fee * effective_fee_gst_rate)
        total_fees_and_gst = _r2(platform_or_convenience_fee + fee_gst + delivery_fee)
        final_payable = _r2(max(Decimal("0.00"), product_gross + total_fees_and_gst - discount_applied))

        return {
            "listed_price_inr": float(_r2(listed_price)),
            "gst_inclusive_pricing": gst_inclusive,
            "gst_rate_pct": float(gst_rate_pct),
            "base_pre_tax_inr": float(base_pre_gst),
            "product_gst_inr": float(product_gst),
            "platform_convenience_fee_inr": float(_r2(platform_or_convenience_fee)),
            "apply_fee_gst": apply_fee_gst,
            "fee_gst_rate_pct": float(fee_gst_rate_pct if apply_fee_gst else Decimal("0.0")),
            "gst_on_fee_inr": float(fee_gst),
            "gst_on_fee_18pct_inr": float(fee_gst),
            "delivery_fee_inr": float(_r2(delivery_fee)),
            "discount_deducted_inr": float(_r2(discount_applied)),
            "final_payable_inr": float(final_payable),
            "effective_tax_and_fee_load_pct": float(_r2(((product_gst + total_fees_and_gst) / base_pre_gst) * Decimal("100")))
            if base_pre_gst > 0
            else 0.0,
        }

    # Feature 121 & 122: Product Identity Matching + Regional Price Intelligence
    async def match_products_and_regions(
        self,
        query: Optional[str] = None,
        region_filter: Optional[str] = None,
    ) -> dict:
        prods = (await self.db.execute(select(ProductCatalogItem))).scalars().all()
        if query and query.strip():
            ql = query.lower().strip()
            prods = [p for p in prods if ql in p.product_name.lower() or ql in p.sku.lower() or ql in p.brand.lower()]

        cleaned_region = region_filter.strip() if region_filter and region_filter.strip() else None
        rf = cleaned_region.lower() if cleaned_region else None

        records_by_product: dict = defaultdict(list)
        if prods:
            prod_ids = [p.id for p in prods]
            all_recs = (
                await self.db.execute(
                    select(PriceHistoryRecord).where(PriceHistoryRecord.product_id.in_(prod_ids))
                )
            ).scalars().all()
            for r in all_recs:
                records_by_product[r.product_id].append(r)

        results = []
        for p in prods:
            recs = records_by_product.get(p.id, [])
            if rf:
                recs = [r for r in recs if rf in r.region.lower()]
                if not recs:
                    continue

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
                    "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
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

        return {
            "products": results,
            "total_matched": len(results),
            "requested_region": cleaned_region,
            "data_origin": "SEEDED_CATALOG_SNAPSHOT",
            "data_notice": "Catalogue prices are stored SmartCard snapshots, not live merchant quotes.",
        }
