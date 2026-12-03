# Database schema — canonical pointers
Read [DATABASE.md](DATABASE.md) for the existing ER narrative. Authoritative schema: backend/app/models/, backend/app/db/models_registry.py, backend/alembic/versions/. PostgreSQL is the production target; SQLite is a compatible local/test option.
| Domain | Entities / source |
|---|---|
| Identity | users, preferences; models/users.py |
| Catalog | banks, card products, merchants, categories; banks.py, merchants.py |
| Wallet | payment methods; payment_methods.py |
| Offers | offers and eligibility/provenance; offers.py |
| Comparison | purchase queries, recommendations, calculation steps; recommendations.py |
| Extended intelligence | ai_ecosystem.py, ecosystem.py, nextgen.py |
| Ops | audit, notifications, analytics models |
## Constraints
Use foreign keys, explicit ownership, unique natural keys where appropriate, Numeric/Decimal for money and UTC timestamps. Never store full PAN, PIN, CVV or OTP. Review deletion/cascade behavior against privacy requirements.
## Migration discipline
Run alembic heads/current and upgrade head on disposable SQLite and PostgreSQL; inspect generated migrations, test restore and rollback plan. The exact columns, indexes and latest revision must be derived from model/migration inspection; this entry point intentionally does not invent a full DDL dump.
