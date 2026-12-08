from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    ai_ecosystem,
    analytics,
    assistant,
    auth,
    auth_methods,
    ecosystem,
    education,
    financial_intel,
    innovation,
    notifications,
    offers,
    passkeys,
    password_recovery,
    payment_intel,
    payment_methods,
    price_platform,
    recommendations,
    rewards,
    shopping_intel,
    transaction_safety,
    trust,
)

router = APIRouter()
router.include_router(auth.router)
router.include_router(auth_methods.router)
router.include_router(password_recovery.router)
router.include_router(passkeys.router)
router.include_router(payment_methods.router)
router.include_router(recommendations.router)
router.include_router(offers.router)
router.include_router(rewards.router)
router.include_router(analytics.router)
router.include_router(notifications.router)
router.include_router(assistant.router)
router.include_router(education.router)
router.include_router(innovation.router)
router.include_router(admin.router)
router.include_router(payment_intel.router)
router.include_router(financial_intel.router)
router.include_router(shopping_intel.router)
router.include_router(trust.router)
router.include_router(ecosystem.router)
router.include_router(transaction_safety.router)
router.include_router(price_platform.router)
router.include_router(ai_ecosystem.router)
