from pydantic import field_validator
from pydantic_settings import BaseSettings
from typing import Optional
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


DEFAULT_INSECURE_SECRET = "CHANGE-THIS-IN-PRODUCTION-USE-256-BIT-KEY"


class Settings(BaseSettings):
    APP_NAME: str = "SmartCard AI"
    VERSION: str = "2.0.0"
    ENVIRONMENT: str = "development"  # development | test | staging | production
    DEBUG: bool = False

    # Database: defaults to local SQLite for zero-setup dev; override with postgresql+asyncpg:// in Docker/Cloud SQL
    DATABASE_URL: str = "sqlite+aiosqlite:///./smartcard_ai.db"
    AUTO_BOOTSTRAP_DB: bool = False
    REDIS_URL: Optional[str] = None

    # JWT
    SECRET_KEY: str = DEFAULT_INSECURE_SECRET
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # CORS
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000", "https://smartcard.ai"]

    # AI Router (pluggable: mock | google | openai | ollama)
    OPENAI_API_KEY: Optional[str] = None
    GOOGLE_AI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    XAI_API_KEY: Optional[str] = None
    PERPLEXITY_API_KEY: Optional[str] = None
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    AI_PROVIDER: str = "mock"
    AI_GEMINI_MODEL: str = "gemini-2.5-flash"
    AI_PII_REDACTION: bool = True
    AI_DAILY_BUDGET_INR: float = 0.0
    ASSISTANT_ENABLE_GENERATIVE: bool = False  # explicit administrator opt-in; no guarantee of free provider usage
    ASSISTANT_GENERATIVE_PROVIDER: Optional[str] = None
    ASSISTANT_GENERATIVE_DAILY_REQUESTS: int = 0
    ASSISTANT_SHOPPING_SEARCH_ENABLED: bool = False
    SERPAPI_API_KEY: Optional[str] = None
    ASSISTANT_SHOPPING_DAILY_REQUESTS: int = 0

    # Optional Cloud Telemetry / Integrations (never mocked as active unless env configured)
    GOOGLE_CLOUD_PROJECT: Optional[str] = None
    FIREBASE_PROJECT_ID: Optional[str] = None
    RESEND_API_KEY: Optional[str] = None
    EMAIL_FROM: str = "SmartCard AI <noreply@smartcard.ai>"

    # SMS OTP Provider (Twilio — never simulated in production unless explicitly configured)
    SMS_PROVIDER: Optional[str] = None
    TWILIO_ACCOUNT_SID: Optional[str] = None
    TWILIO_AUTH_TOKEN: Optional[str] = None
    TWILIO_FROM_NUMBER: Optional[str] = None

    # Social OAuth 2.0 / OIDC (auto-enabled when client ID & secret are set in Railway)
    FRONTEND_URL: str = "https://frontend-production-aaf3eef2.up.railway.app"
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GITHUB_CLIENT_ID: Optional[str] = None
    GITHUB_CLIENT_SECRET: Optional[str] = None

    # Rate limiting
    RATE_LIMIT_PER_MINUTE: int = 120

    model_config = {"env_file": ".env", "case_sensitive": True, "extra": "ignore"}

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Ensure managed PostgreSQL URLs (Railway, Neon, Render) use asyncpg-compatible parameters."""
        if not isinstance(value, str):
            return value
        normalized = value.strip()
        if normalized.startswith("postgres://"):
            normalized = "postgresql+asyncpg://" + normalized[len("postgres://") :]
        elif normalized.startswith("postgresql://"):
            normalized = "postgresql+asyncpg://" + normalized[len("postgresql://") :]

        if normalized.startswith("postgresql+asyncpg://") and "?" in normalized:
            parts = urlsplit(normalized)
            query_items = parse_qsl(parts.query, keep_blank_values=True)
            has_ssl = any(k.lower() == "ssl" for k, _ in query_items)
            cleaned: list[tuple[str, str]] = []
            for k, v in query_items:
                kl = k.lower()
                if kl == "channel_binding":
                    # libpq-only parameter (e.g. Neon default URLs); asyncpg rejects it
                    continue
                if kl == "sslmode":
                    if not has_ssl and v:
                        cleaned.append(("ssl", v))
                        has_ssl = True
                    continue
                cleaned.append((k, v))
            normalized = urlunsplit(
                (parts.scheme, parts.netloc, parts.path, urlencode(cleaned), parts.fragment)
            )
        return normalized

    def resolved_gemini_key(self) -> Optional[str]:
        return self.GEMINI_API_KEY or self.GOOGLE_AI_API_KEY

    def is_email_auth_configured(self) -> bool:
        return bool(self.RESEND_API_KEY)

    def is_sms_configured(self) -> bool:
        return bool(self.TWILIO_ACCOUNT_SID and self.TWILIO_AUTH_TOKEN and self.TWILIO_FROM_NUMBER)

    @field_validator("ENVIRONMENT", mode="before")
    @classmethod
    def normalize_environment(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("ENVIRONMENT must be a string.")
        normalized = value.strip().lower()
        if normalized not in {"development", "test", "staging", "production"}:
            raise ValueError("Invalid ENVIRONMENT; use development, test, staging or production.")
        return normalized

    def validate_production_safety(self) -> None:
        if self.ENVIRONMENT.strip().lower() != "production":
            return

        secret = self.SECRET_KEY.strip()
        if (
            len(secret) < 32
            or secret.casefold().startswith(("change-this", "changeme"))
            or len(set(secret)) < 8
        ):
            raise RuntimeError(
                "Unsafe SECRET_KEY for ENVIRONMENT=production. Inject a randomly generated 256-bit key."
            )
        if self.DEBUG:
            raise RuntimeError("DEBUG must be disabled in production.")
        if not self.AI_PII_REDACTION:
            raise RuntimeError("AI_PII_REDACTION must remain enabled in production.")
        if self.DATABASE_URL.lower().startswith("sqlite"):
            raise RuntimeError("Production requires a configured persistent PostgreSQL database.")
        if not self.ALLOWED_ORIGINS or any(
            not origin.startswith("https://") or "*" in origin
            for origin in self.ALLOWED_ORIGINS
        ):
            raise RuntimeError("Production CORS origins must be explicit HTTPS origins.")


settings = Settings()
