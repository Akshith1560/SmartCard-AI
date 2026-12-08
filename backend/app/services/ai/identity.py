"""First-party conversational identity and honest runtime capability disclosure."""
from __future__ import annotations

import re
from datetime import datetime, timezone

from app.core.config import settings
from app.services.ai.router import is_provider_authorized


_generation_day = ""
_generation_count = 0


def assistant_provider() -> str:
    return (settings.ASSISTANT_GENERATIVE_PROVIDER or settings.AI_PROVIDER).strip().lower()


def reserve_generation() -> bool:
    """Process-local guard, not a shared billing cap. Count before calling the provider."""
    global _generation_day, _generation_count
    day = datetime.now(timezone.utc).date().isoformat()
    if day != _generation_day:
        _generation_day, _generation_count = day, 0
    limit = max(0, min(settings.ASSISTANT_GENERATIVE_DAILY_REQUESTS, 100))
    if not assistant_capabilities()["connected_ai_configured"] or _generation_count >= limit:
        return False
    _generation_count += 1
    return True


def assistant_capabilities() -> dict:
    provider = assistant_provider()
    return {
        "connected_ai_configured": bool(
            settings.ASSISTANT_ENABLE_GENERATIVE and provider not in ("", "mock")
            and settings.ASSISTANT_GENERATIVE_DAILY_REQUESTS > 0
            and is_provider_authorized(provider)
        ),
        "shopping_search_configured": bool(
            settings.ASSISTANT_SHOPPING_SEARCH_ENABLED and settings.SERPAPI_API_KEY
            and settings.ASSISTANT_SHOPPING_DAILY_REQUESTS > 0
        ),
        "public_reference_available": True,
    }


def first_party_reply(message: str) -> tuple[str, str] | None:
    # Explicit, anchored conversational intents; do not intercept questions
    # about a named film/book containing "Tell Me About Yourself".
    text = " ".join(message.lower().replace("’", "'").split()).strip(" ?!.,")
    text = re.sub(r"^(?:please|hey|hi)\s+", "", text)
    text = re.sub(r"\s+please$", "", text)
    if re.fullmatch(r"(?:hi|hello|hey|good morning|good evening|good afternoon)", text):
        return "Hello! I'm SmartCard AI's payment and shopping assistant. What would you like to explore?", "greeting"
    if re.fullmatch(r"(?:thanks|thank you|thank you so much|thanks a lot|okay|ok|got it|cool|great)", text):
        return "You're welcome! Ask another question whenever you're ready.", "conversation"
    if re.fullmatch(r"(?:how are you|how are you doing|how's it going|how is it going|are you ready)", text):
        return "I'm ready to help with payment comparisons, shopping research and public educational questions.", "conversation"
    if re.fullmatch(r"(?:who am i|what is my name|do you know me|what do you know about me|tell me about me)", text):
        return "I can't infer your identity from a chat message. I can use the recent conversation to understand purchase follow-ups, but I don't need your private account details.", "privacy"
    identity = re.fullmatch(
        r"(?:tell me (?:a little )?about yourself|introduce yourself|describe yourself|who are you|what are you|what is your name|what's your name|what is smartcard(?: ai)?|what's smartcard(?: ai)?|tell me about smartcard(?: ai)?|what can you do|how can you help(?: me)?|what are your capabilities|how do you work|are you (?:an? )?(?:ai|chatbot|chat bot)|are you (?:chatgpt|gemini|a human|human)|which (?:ai|model) (?:are you|do you use)|what (?:ai|model) do you use|who (?:made|created|developed|built) you|who is your creator|what are your limitations|can you (?:search|browse) the (?:web|internet)|do you have (?:internet|web) access)",
        text,
    )
    if not identity:
        return None
    caps = assistant_capabilities()
    connected = ("Connected model generation is configured, but provider availability and usage limits still apply."
                 if caps["connected_ai_configured"] else
                 "Connected model generation is not enabled or configured for this assistant.")
    shopping = ("Shopping search is configured; results require a successful provider request and are not guaranteed stock or checkout prices."
                if caps["shopping_search_configured"] else
                "Live shopping search is not configured. I can provide buying criteria, not a verified live product ranking.")
    answer = (
        "**I'm SmartCard AI — your conversational payment and shopping assistant.**\n\n"
        "I'm a software assistant built into SmartCard AI, not a human or a standalone foundation model.\n\n"
        "**What I can do:**\n"
        "• Calculate payment comparisons using SmartCard's financial rules and available catalog data.\n"
        "• Explain payment concepts, fees, rewards and purchase trade-offs.\n"
        "• Use recent user messages for supported purchase and budget follow-ups.\n"
        "• Retrieve public educational references when you enable public lookup.\n\n"
        "**Current capabilities:**\n"
        f"• {shopping}\n• {connected}\n\n"
        "I don't continuously retrain myself or execute payments. I disclose source limitations and avoid inventing prices or savings. "
        "Ask me a question or describe what you're trying to accomplish."
    )
    return answer, "assistant_identity"
