from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLog
from app.models.notifications import Notification, NotificationType
from app.models.users import User

METHOD_LABELS = {
    "password": "Email & Password",
    "password_totp": "Email, Password & Authenticator (2FA)",
    "passkey": "Passkey (WebAuthn)",
    "email_otp": "Email One-Time Code",
    "magic_link": "Magic Sign-In Link",
    "sms_otp": "Mobile SMS One-Time Code",
    "totp": "Authenticator App (TOTP)",
    "quick_pin": "6-Digit Quick PIN",
    "recovery_code": "2FA Backup Recovery Code",
    "oauth_google": "Google OAuth",
    "oauth_github": "GitHub OAuth",
    "guest": "Guest Exploration Session",
}


async def record_signin_event(
    db: AsyncSession,
    user: User,
    method: str,
    ip_address: Optional[str] = None,
) -> None:
    """Update last_login_at, write an audit log entry, and emit a sign-in notification."""
    now = datetime.now(timezone.utc)
    user.last_login_at = now
    label = METHOD_LABELS.get(method, method)
    db.add(
        AuditLog(
            user_id=user.id,
            action=f"user.login.{method}" if method != "password" else "user.login",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=ip_address,
        )
    )
    db.add(
        Notification(
            user_id=user.id,
            type=NotificationType.SYSTEM,
            title=f"New sign-in via {label}",
            body=(
                f"Your SmartCard AI account was signed in using {label} "
                f"at {now.strftime('%Y-%m-%d %H:%M UTC')}"
                + (f" from {ip_address}." if ip_address else ".")
            ),
        )
    )
