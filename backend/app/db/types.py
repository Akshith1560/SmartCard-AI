"""
Dialect-agnostic SQLAlchemy column types for PostgreSQL and SQLite compatibility.
Uses native UUID & JSONB on PostgreSQL and portable equivalents on SQLite/other dialects.
"""
from sqlalchemy import JSON, Uuid
from sqlalchemy.dialects.postgresql import JSONB

# Native UUID on PostgreSQL, portable 32-char/36-char string UUID on SQLite
GUID = Uuid(as_uuid=True)

# Native JSONB on PostgreSQL, standard JSON on SQLite
JSONType = JSON().with_variant(JSONB(), "postgresql")
