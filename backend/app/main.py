import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1 import router as api_v1_router
from app.core.config import settings
from app.db.base import AsyncSessionLocal, create_all_tables, get_db
from app.db.seed import seed_if_empty
from app.services.offers.live_catalog import sync_live_verified_offers
from app.middleware.security_headers import SecurityAndRateLimitMiddleware


def _should_bootstrap_db() -> bool:
    """Only auto-create tables and seed outside production unless explicitly opted in."""
    if settings.ENVIRONMENT.lower() != "production":
        return True
    return bool(settings.AUTO_BOOTSTRAP_DB)


logger = logging.getLogger(__name__)


async def _run_background_offer_sync() -> None:
    """Sync verified live offers after startup so cold wakes serve /health immediately."""
    try:
        async with AsyncSessionLocal() as session:
            await sync_live_verified_offers(session)
            await session.commit()
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # pragma: no cover - defensive background guard
        logger.warning("Background live-offer sync skipped: %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_production_safety()
    if _should_bootstrap_db():
        await create_all_tables()
        async with AsyncSessionLocal() as session:
            await seed_if_empty(session)
            await session.commit()
    sync_task = asyncio.create_task(_run_background_offer_sync())
    try:
        yield
    finally:
        if not sync_task.done():
            sync_task.cancel()
            try:
                await sync_task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    description="SmartCard AI — The Intelligent Universal Payment Optimisation Platform",
    lifespan=lifespan,
)

_cors_origins = list(dict.fromkeys([*settings.ALLOWED_ORIGINS, settings.FRONTEND_URL.rstrip("/")]))
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"^https://(?:frontend|smartcard|smart-card)[a-z0-9-]*\.up\.railway\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SecurityAndRateLimitMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=512, compresslevel=5)


@app.exception_handler(RequestValidationError)
async def validation_error_without_input(_: Request, exc: RequestValidationError) -> JSONResponse:
    # FastAPI echoes the rejected value back by default. A rejected value can be a full card number,
    # so return only where and why validation failed.
    errors = [{k: v for k, v in err.items() if k not in ("input", "ctx")} for err in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": jsonable_encoder(errors)})


app.include_router(api_v1_router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
async def health_check():
    git_sha = (
        os.getenv("GIT_SHA")
        or os.getenv("RAILWAY_GIT_COMMIT_SHA")
        or os.getenv("RENDER_GIT_COMMIT")
        or "dev"
    )
    build_id = (
        os.getenv("BUILD_ID")
        or os.getenv("RAILWAY_DEPLOYMENT_ID")
        or os.getenv("RENDER_SERVICE_ID")
        or "local"
    )
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.VERSION,
        "api_version": "v1",
        "git_sha": git_sha,
        "build_id": build_id,
        "environment": settings.ENVIRONMENT,
    }


@app.get("/health/ready", tags=["Health"])
async def readiness_check(db: AsyncSession = Depends(get_db)):
    await db.execute(text("SELECT 1"))
    return {
        "status": "ready",
        "database": "connected",
        "ai_default_provider": settings.AI_PROVIDER,
        "version": settings.VERSION,
    }
