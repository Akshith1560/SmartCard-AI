"""
All SQLAlchemy models imported here so Alembic and Base.metadata.create_all discover them.
"""
from app.db.base import Base  # noqa: F401

from app.models.users import AdminUser, User, UserPreferences  # noqa: F401
from app.models.passkeys import Passkey, PasskeyChallenge  # noqa: F401
from app.models.auth_methods import (  # noqa: F401
    AuthChallenge,
    UserApiKey,
    UserQuickPin,
    UserRecoveryCode,
    UserTotp,
)
from app.models.banks import Bank, CardBenefit, CardProduct, RewardProgramme, RewardValuation  # noqa: F401
from app.models.merchants import Merchant, MerchantCategory  # noqa: F401
from app.models.payment_methods import PaymentMethod  # noqa: F401
from app.models.offers import Offer, OfferCondition, OfferEligibility, VerificationRecord  # noqa: F401
from app.models.recommendations import PurchaseQuery, Recommendation, RecommendationCalculation  # noqa: F401
from app.models.analytics import SavingsRecord, UserTransaction  # noqa: F401
from app.models.notifications import Notification  # noqa: F401
from app.models.audit import AuditLog, InnovationProposal  # noqa: F401
from app.models.ecosystem import (  # noqa: F401
    ApiAccessGrant,
    BenefitChangeLog,
    LoyaltyProgramme,
    MerchantPaymentAcceptance,
    PromoCalendarEvent,
    ReceiptReconciliation,
    RecommendationBiasAudit,
    ShoppingPassport,
)
from app.models.nextgen import (  # noqa: F401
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
from app.models.ai_ecosystem import (  # noqa: F401
    AIModelConfig,
    AIModelInvocation,
    FinancialDataReviewItem,
    SyncCheckpoint,
)
