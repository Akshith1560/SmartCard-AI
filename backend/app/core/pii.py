"""Shared detectors for payment credentials that must never be stored or sent to an external model."""
import re

# A payment card number (PAN) is 12-19 digits.
# Single-line runs allow horizontal whitespace (space/tab), dash, or underscore between digits so
# separate financial amounts across newlines (e.g. "125000\n250000") are not merged into a false PAN.
# Multi-line PANs split cleanly into standard 4-digit (or 4-6-5 Amex) groups are still caught.
CARD_NUMBER_RE = re.compile(
    r"(?<!\d)(?:"
    r"\d(?:[ \t_-]?\d){11,18}"
    r"|\d{4}(?:\r?\n\d{4}){2,3}(?:\r?\n\d{1,3})?"
    r"|\d{4}\r?\n\d{6}\r?\n\d{5}"
    r")(?!\d)"
)


def contains_card_number(text: str | None) -> bool:
    return bool(text) and CARD_NUMBER_RE.search(text) is not None
