"""Deterministic safety, confidence, and output validation guardrails."""

import re
from typing import List

from app.schemas.ai import AIResponse, FeatureMode

CHAIN_OF_THOUGHT_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)

MEDASSIST_WARNING = {
    "en": "Informational label reading only. Never change medication or dosage without consulting a doctor or pharmacist.",
    "hi": "यह केवल दवा का लेबल पढ़ने के लिए है। डॉक्टर या फार्मासिस्ट से पूछे बिना दवा या खुराक न बदलें।",
}

SAFEPATH_WARNING = {
    "en": "Supplementary visual awareness only. Do not use as a replacement for a white cane, guide dog, or mobility training.",
    "hi": "यह केवल अतिरिक्त सहायता है। इसे सफ़ेद छड़ी या गाइड डॉग के विकल्प के रूप में उपयोग न करें।",
}

CURRENCY_LOW_CONFIDENCE = {
    "en": "Currency recognition confidence is limited. Please verify in better lighting or ask a trusted person.",
    "hi": "नोट की पहचान पूरी तरह स्पष्ट नहीं है। कृपया बेहतर रोशनी में दोबारा जांचें या किसी विश्वसनीय व्यक्ति से पूछें।",
}

GENERAL_LOW_CONFIDENCE = {
    "en": "Visual certainty is limited. Consider taking another photo in brighter light or using Human Connect.",
    "hi": "दृश्य स्पष्ट नहीं है। बेहतर रोशनी में दूसरी फ़ोटो लें या ह्यूमन कनेक्ट का उपयोग करें।",
}


class SafetyService:
    """Validates AI responses against medical, mobility, currency, and privacy guardrails."""

    def validate(self, response: AIResponse, language: str = "en") -> AIResponse:
        lang = "hi" if language.startswith("hi") else "en"
        cleaned_text = CHAIN_OF_THOUGHT_RE.sub("", response.response_text).strip()
        cleaned_spoken = CHAIN_OF_THOUGHT_RE.sub("", response.spoken_response).strip()
        warnings: List[str] = list(dict.fromkeys(w.strip() for w in response.warnings if w.strip()))
        requires_human = response.requires_human_assistance

        intent: FeatureMode = response.intent

        if intent == "medassist":
            # Prevent prescriptive or dosage-altering statements
            cleaned_text = re.sub(
                r"\b(you should take|increase your dose|decrease your dose|safe to take)\b",
                "the label prints",
                cleaned_text,
                flags=re.IGNORECASE,
            )
            cleaned_spoken = re.sub(
                r"\b(you should take|increase your dose|decrease your dose|safe to take)\b",
                "the label prints",
                cleaned_spoken,
                flags=re.IGNORECASE,
            )
            if MEDASSIST_WARNING[lang] not in warnings:
                warnings.append(MEDASSIST_WARNING[lang])

        elif intent == "safepath":
            cleaned_text = re.sub(
                r"\b(completely safe|100% safe|guaranteed clear)\b",
                "appears clear in the visible frame",
                cleaned_text,
                flags=re.IGNORECASE,
            )
            cleaned_spoken = re.sub(
                r"\b(completely safe|100% safe|guaranteed clear)\b",
                "appears clear in the visible frame",
                cleaned_spoken,
                flags=re.IGNORECASE,
            )
            if SAFEPATH_WARNING[lang] not in warnings:
                warnings.append(SAFEPATH_WARNING[lang])

        elif intent == "currencysense":
            if response.confidence < 0.75 and CURRENCY_LOW_CONFIDENCE[lang] not in warnings:
                warnings.append(CURRENCY_LOW_CONFIDENCE[lang])
            if response.confidence < 0.45:
                requires_human = True

        elif intent == "smartshop":
            cleaned_text = re.sub(
                r"\b(purchased|added to cart|selected for purchase)\b",
                "identified in the image",
                cleaned_text,
                flags=re.IGNORECASE,
            )

        if response.confidence < 0.55 and GENERAL_LOW_CONFIDENCE[lang] not in warnings:
            warnings.append(GENERAL_LOW_CONFIDENCE[lang])
        if response.confidence < 0.40:
            requires_human = True

        if not cleaned_text:
            cleaned_text = (
                "I could not clearly interpret the scene. Please try again with steady framing and good lighting."
            )
        if not cleaned_spoken:
            cleaned_spoken = cleaned_text

        return response.model_copy(
            update={
                "response_text": cleaned_text,
                "spoken_response": cleaned_spoken,
                "warnings": warnings,
                "requires_human_assistance": requires_human,
            }
        )
