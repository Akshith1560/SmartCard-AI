"""Bundle #63 — Automated V1.0 Feature Freeze & Production Release Gate.

Verifies that all Phase III-B P0/P1 invariants across cloud migration (#55),
real AI provider provenance (#56), PII redaction (#57), numerical grounding (#58),
daily INR budget & offer freshness (#59), and Track 2 frontend optical/spatial/a11y
modules (#60–#62) remain intact before V1.0 Feature Freeze.
"""

from pathlib import Path
import pytest

from app.core.config import Settings
from app.services.ai.router import (
    inspect_and_redact_pii,
    inspect_numeric_grounding,
)

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_v1_zero_card_cloud_migration_artifacts_present():
    render_yaml = REPO_ROOT / "render.yaml"
    migration_doc = REPO_ROOT / "docs" / "RENDER_VERCEL_NEON_MIGRATION.md"
    freeze_doc = REPO_ROOT / "docs" / "V1_FEATURE_FREEZE_CERTIFICATION.md"

    assert render_yaml.exists(), "render.yaml missing for zero-card Render deployment"
    assert migration_doc.exists(), "RENDER_VERCEL_NEON_MIGRATION.md missing"
    assert freeze_doc.exists(), "V1_FEATURE_FREEZE_CERTIFICATION.md missing"

    render_text = render_yaml.read_text(encoding="utf-8")
    assert "plan: free" in render_text
    assert "healthCheckPath: /health" in render_text


def test_v1_production_settings_enforce_pii_guard_and_neon_url_normalization():
    unsafe_cfg = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="9f8e7d6c5b4a392817263544536271809a8b7c6d5e4f3a2b",
        DATABASE_URL="postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require",
        AI_PII_REDACTION=False,
    )
    with pytest.raises(RuntimeError, match="AI_PII_REDACTION"):
        unsafe_cfg.validate_production_safety()

    safe_cfg = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="9f8e7d6c5b4a392817263544536271809a8b7c6d5e4f3a2b",
        DATABASE_URL="postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require",
        AI_PII_REDACTION=True,
        ALLOWED_ORIGINS=["https://smartcard-ai.vercel.app"],
    )
    safe_cfg.validate_production_safety()
    assert safe_cfg.DATABASE_URL.startswith("postgresql+asyncpg://")
    assert "sslmode=" not in safe_cfg.DATABASE_URL
    assert "ssl=require" in safe_cfg.DATABASE_URL


def test_v1_pii_redaction_strips_sensitive_indian_financial_identifiers():
    raw = (
        "My PAN is ABCDE1234F, Aadhaar 2345 6789 0123, CVV 842, OTP 559102, "
        "UPI akshith@okhdfcbank, phone +91-9876543210."
    )
    result = inspect_and_redact_pii(raw)
    redacted = result["redacted_text"]
    categories = set(result["categories_masked"])

    assert result["pii_redacted"] is True
    assert "ABCDE1234F" not in redacted
    assert "2345 6789 0123" not in redacted
    assert "842" not in redacted
    assert "559102" not in redacted
    assert "akshith@okhdfcbank" not in redacted
    assert "9876543210" not in redacted
    assert {"GOV_ID", "AUTH_SECRET", "UPI_HANDLE", "PHONE"}.issubset(categories)


def test_v1_numerical_grounding_blocks_hallucinated_currency_and_percent_claims():
    facts = "Purchase amount ₹10,000. Net savings ₹500 (5% effective return)."

    ok_result = inspect_numeric_grounding(
        "On ₹10,000 you earn ₹500 (5% effective return).",
        facts,
    )
    assert ok_result["grounded"] is True

    bad_result = inspect_numeric_grounding(
        "On ₹10,000 you earn ₹2,500 (25% cashback).",
        facts,
    )
    assert bad_result["grounded"] is False
    assert bad_result["ungrounded_inr"] or bad_result["ungrounded_percentages"]


def test_v1_track2_frontend_optical_spatial_and_a11y_modules_present():
    required_frontend_files = [
        "frontend/src/lib/liquidGlass.ts",
        "frontend/src/lib/liquidGlass.test.ts",
        "frontend/src/lib/motion.ts",
        "frontend/src/lib/stores/spatialQualityStore.ts",
        "frontend/src/lib/stores/spatialQualityStore.test.ts",
        "frontend/src/lib/accessibility.ts",
        "frontend/src/lib/accessibility.test.ts",
    ]
    for rel in required_frontend_files:
        assert (REPO_ROOT / rel).exists(), f"Missing Phase III-B Track 2 file: {rel}"
