from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1 import router as api_v1_router
from app.core.config import settings
from app.db.base import AsyncSessionLocal, create_all_tables, get_db
from app.db.seed import seed_if_empty
from app.middleware.security_headers import SecurityAndRateLimitMiddleware
from app.models.offers import Offer


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_production_safety()
    await create_all_tables()
    async with AsyncSessionLocal() as session:
        await seed_if_empty(session)
        if settings.ENVIRONMENT == "production":
            await session.execute(
                update(Offer).where(
                    Offer.is_active.is_(True),
                    or_(
                        Offer.title.ilike("[demo]%"),
                        Offer.source_url == "https://smartcard.ai/demo-data",
                    ),
                ).values(is_active=False)
            )
        await session.commit()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    description="SmartCard AI — The Intelligent Universal Payment Optimisation Platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SecurityAndRateLimitMiddleware)

app.include_router(api_v1_router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.VERSION,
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
