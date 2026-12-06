"""Shared detectors for payment credentials that must never be stored or sent to an external model."""
import re

# A payment card number (PAN) is 12-19 digits. People write it as one run or in groups split by a
# single space or dash (4-4-4-4 Visa/Mastercard/RuPay, 4-6-5 Amex, 4-4-4-4-3 for 19 digits).
# Commas are not separators, so rupee amounts such as "1,25,000" never match.
CARD_NUMBER_RE = re.compile(r"(?<![\d-])\d(?:[ -]?\d){11,18}(?![\d-])")


def contains_card_number(text: str | None) -> bool:
    return bool(text) and CARD_NUMBER_RE.search(text) is not None
