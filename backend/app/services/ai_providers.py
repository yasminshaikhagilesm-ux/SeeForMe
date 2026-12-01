"""Provider-independent AI interfaces and free-tier backend adapters."""

import base64
import json
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import get_settings
from app.schemas.ai import AIResponse, DetectedObject, FeatureMode, ProviderInfo, TranscriptionResponse


class ProviderNotConfiguredError(Exception):
    """Raised when no real AI provider key is configured and dev simulation is disabled."""


class ProviderExecutionError(Exception):
    """Raised when an upstream AI provider returns an invalid response or times out."""


MODULE_INSTRUCTIONS: Dict[FeatureMode, str] = {
    "worldlens": (
        "Describe visible surroundings, rooms, furniture, doors, and objects cautiously. "
        "State spatial relationships only when visible, and clearly state uncertainty."
    ),
    "readanything": (
        "Perform careful OCR on all visible text (documents, menus, signs, handwriting, labels). "
        "Return full readable text in extracted_text and a clear spoken summary."
    ),
    "smartshop": (
        "Identify visible product packaging, brand, size/volume, price, ingredients, and expiry date if readable. "
        "Never claim a product was selected or purchased."
    ),
    "currencysense": (
        "Identify visible banknotes and denominations (prioritizing INR and common currencies). "
        "If blurry, folded, or poorly lit, report low confidence and ask for a clearer photo."
    ),
    "safepath": (
        "Describe visible obstacles, stairs, steps, doors, and pathway layout cautiously as supplementary awareness. "
        "Never claim a path is completely safe."
    ),
    "medassist": (
        "Read visible medicine packaging, name, dosage instructions, and expiry date in plain language. "
        "Never prescribe medication or recommend changing dosage."
    ),
    "general": (
        "Act as a calm, helpful visual companion for a blind or visually impaired user. "
        "Be accurate, concise, and transparent about uncertainty."
    ),
}


def build_system_prompt(feature: FeatureMode, language: str) -> str:
    lang_label = "Hindi (hi)" if language.startswith("hi") else "English (en)"
    return (
        "You are SeeForMe, an accessible AI visual companion for blind and visually impaired people.\n"
        f"Active module: {feature}. Instruction: {MODULE_INSTRUCTIONS[feature]}\n"
        f"Respond naturally in {lang_label}.\n"
        "Never fabricate objects, prices, dates, or text that are not clearly visible.\n"
        "Return ONLY valid JSON matching this schema:\n"
        "{\n"
        '  "response_text": "string",\n'
        '  "spoken_response": "concise natural spoken text",\n'
        '  "detected_objects": [{"label": "string", "confidence": 0.0, "position_hint": "string or null"}],\n'
        '  "extracted_text": "string",\n'
        '  "confidence": 0.0,\n'
        '  "intent": "' + feature + '",\n'
        '  "warnings": ["string"],\n'
        '  "requires_human_assistance": false,\n'
        '  "suggested_follow_up": ["string"]\n'
        "}"
    )


def _parse_json_payload(raw_text: str, feature: FeatureMode) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
    try:
        data = json.loads(cleaned)
        if isinstance(data, dict):
            return data
    except json.JSONDecodeError:
        pass
    return {
        "response_text": raw_text.strip(),
        "spoken_response": raw_text.strip(),
        "detected_objects": [],
        "extracted_text": "",
        "confidence": 0.65,
        "intent": feature,
        "warnings": [],
        "requires_human_assistance": False,
        "suggested_follow_up": [],
    }


def _to_ai_response(data: Dict[str, Any], feature: FeatureMode, provider: ProviderInfo) -> AIResponse:
    raw_objs = data.get("detected_objects") or []
    objects: List[DetectedObject] = []
    for item in raw_objs:
        if isinstance(item, dict) and item.get("label"):
            objects.append(
                DetectedObject(
                    label=str(item["label"])[:120],
                    confidence=min(1.0, max(0.0, float(item.get("confidence", 0.7)))),
                    position_hint=item.get("position_hint"),
                )
            )
    conf = min(1.0, max(0.0, float(data.get("confidence", 0.75))))
    return AIResponse(
        response_text=str(data.get("response_text") or ""),
        spoken_response=str(data.get("spoken_response") or data.get("response_text") or ""),
        detected_objects=objects,
        extracted_text=str(data.get("extracted_text") or ""),
        confidence=conf,
        intent=feature,
        warnings=[str(w) for w in (data.get("warnings") or []) if w],
        requires_human_assistance=bool(data.get("requires_human_assistance", False)),
        suggested_follow_up=[str(s) for s in (data.get("suggested_follow_up") or [])[:3] if s],
        provider_info=provider,
    )


class BaseVisionProvider(ABC):
    @abstractmethod
    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        feature: FeatureMode,
        question: str,
        language: str,
        context_summary: Optional[str] = None,
    ) -> AIResponse:
        ...

    @abstractmethod
    async def converse(
        self,
        feature: FeatureMode,
        question: str,
        language: str,
        history_turns: List[Dict[str, str]],
        visual_context: Optional[str] = None,
    ) -> AIResponse:
        ...


class GeminiFreeProvider(BaseVisionProvider):
    """Google Gemini API free-tier multimodal adapter."""

    def __init__(self, api_key: str, model: str = "gemini-2.5-flash") -> None:
        self.api_key = api_key
        self.model = model
        self.provider_info = ProviderInfo(provider="gemini_free", model=model, is_simulated=False)

    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        feature: FeatureMode,
        question: str,
        language: str,
        context_summary: Optional[str] = None,
    ) -> AIResponse:
        b64 = base64.b64encode(image_bytes).decode("ascii")
        user_prompt = question
        if context_summary:
            user_prompt = f"Previous visual context: {context_summary}\nUser question: {question}"

        payload = {
            "system_instruction": {"parts": [{"text": build_system_prompt(feature, language)}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": user_prompt},
                        {"inline_data": {"mime_type": mime_type, "data": b64}},
                    ],
                }
            ],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, params={"key": self.api_key}, json=payload)
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"Gemini API error ({resp.status_code}).")
            body = resp.json()

        text = (
            body.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        return _to_ai_response(_parse_json_payload(text, feature), feature, self.provider_info)

    async def converse(
        self,
        feature: FeatureMode,
        question: str,
        language: str,
        history_turns: List[Dict[str, str]],
        visual_context: Optional[str] = None,
    ) -> AIResponse:
        contents = []
        if visual_context:
            contents.append(
                {
                    "role": "user",
                    "parts": [{"text": f"Visual context from this session: {visual_context}"}],
                }
            )
        for turn in history_turns[-8:]:
            role = "model" if turn["role"] == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": turn["content"]}]})
        contents.append({"role": "user", "parts": [{"text": question}]})

        payload = {
            "system_instruction": {"parts": [{"text": build_system_prompt(feature, language)}]},
            "contents": contents,
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3},
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(url, params={"key": self.api_key}, json=payload)
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"Gemini API error ({resp.status_code}).")
            body = resp.json()

        text = (
            body.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        return _to_ai_response(_parse_json_payload(text, feature), feature, self.provider_info)

    async def transcribe_audio(self, audio_bytes: bytes, mime_type: str, language: str) -> TranscriptionResponse:
        b64 = base64.b64encode(audio_bytes).decode("ascii")
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": f"Transcribe the spoken audio accurately in language '{language}'. Return ONLY JSON: {{\"text\": \"...\"}}."
                        },
                        {"inline_data": {"mime_type": mime_type, "data": b64}},
                    ],
                }
            ],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0},
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(url, params={"key": self.api_key}, json=payload)
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"Gemini STT error ({resp.status_code}).")
            body = resp.json()

        raw = (
            body.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "{}")
        )
        parsed = _parse_json_payload(raw, "general")
        return TranscriptionResponse(
            text=str(parsed.get("text") or ""),
            language=language,
            confidence=0.88,
            provider_info=self.provider_info,
        )


class OpenRouterFreeProvider(BaseVisionProvider):
    """OpenRouter free-tier multimodal adapter."""

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model
        self.provider_info = ProviderInfo(provider="openrouter_free", model=model, is_simulated=False)

    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        feature: FeatureMode,
        question: str,
        language: str,
        context_summary: Optional[str] = None,
    ) -> AIResponse:
        data_uri = f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": build_system_prompt(feature, language)},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": question},
                        {"type": "image_url", "image_url": {"url": data_uri}},
                    ],
                },
            ],
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json=payload,
            )
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"OpenRouter error ({resp.status_code}).")
            content = resp.json()["choices"][0]["message"]["content"]
        return _to_ai_response(_parse_json_payload(content, feature), feature, self.provider_info)

    async def converse(
        self,
        feature: FeatureMode,
        question: str,
        language: str,
        history_turns: List[Dict[str, str]],
        visual_context: Optional[str] = None,
    ) -> AIResponse:
        messages: List[Dict[str, str]] = [
            {"role": "system", "content": build_system_prompt(feature, language)}
        ]
        if visual_context:
            messages.append({"role": "system", "content": f"Visual context: {visual_context}"})
        for turn in history_turns[-8:]:
            messages.append({"role": turn["role"], "content": turn["content"]})
        messages.append({"role": "user", "content": question})

        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={"model": self.model, "messages": messages},
            )
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"OpenRouter error ({resp.status_code}).")
            content = resp.json()["choices"][0]["message"]["content"]
        return _to_ai_response(_parse_json_payload(content, feature), feature, self.provider_info)


class GroqFreeSTTClient:
    """Groq free-tier Whisper STT adapter."""

    def __init__(self, api_key: str, model: str = "whisper-large-v3-turbo") -> None:
        self.api_key = api_key
        self.model = model

    async def transcribe(self, audio_bytes: bytes, filename: str, language: str) -> TranscriptionResponse:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                data={"model": self.model, "language": language[:2]},
                files={"file": (filename, audio_bytes)},
            )
            if resp.status_code >= 400:
                raise ProviderExecutionError(f"Groq STT error ({resp.status_code}).")
            text = resp.json().get("text", "")
        return TranscriptionResponse(
            text=text.strip(),
            language=language,
            confidence=0.9,
            provider_info=ProviderInfo(provider="groq_free", model=self.model, is_simulated=False),
        )


class OcrSpaceFreeClient:
    """OCR.space free-tier OCR fallback adapter."""

    def __init__(self, api_key: str) -> None:
        self.api_key = api_key

    async def extract_text(self, image_bytes: bytes) -> str:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://api.ocr.space/parse/image",
                headers={"apikey": self.api_key},
                data={"language": "eng", "OCREngine": "2"},
                files={"file": ("capture.jpg", image_bytes, "image/jpeg")},
            )
            if resp.status_code >= 400:
                return ""
            parsed = resp.json().get("ParsedResults") or []
            return "\n".join(item.get("ParsedText", "").strip() for item in parsed).strip()


class DevSimulatedProvider(BaseVisionProvider):
    """Explicit development-only provider used only when DEV_SIMULATED_AI=true and no live keys exist."""

    provider_info = ProviderInfo(
        provider="dev_simulated",
        model="seeforme-dev-mode",
        is_simulated=True,
    )

    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        feature: FeatureMode,
        question: str,
        language: str,
        context_summary: Optional[str] = None,
    ) -> AIResponse:
        hi = language.startswith("hi")
        size_kb = max(1, len(image_bytes) // 1024)
        sim_notice = (
            "Development mode: configure GEMINI_API_KEY in backend/.env for live AI vision analysis."
            if not hi
            else "डेवलपमेंट मोड: लाइव AI विश्लेषण के लिए backend/.env में GEMINI_API_KEY जोड़ें।"
        )

        text_map = {
            "worldlens": (
                f"[Dev Mode] Image received ({size_kb} KB). Live vision analysis requires GEMINI_API_KEY. "
                "When connected, WorldLens will describe visible objects and layout cautiously."
            ),
            "readanything": (
                f"[Dev Mode] Document image received ({size_kb} KB). Configure GEMINI_API_KEY or OCR_SPACE_API_KEY "
                "for live OCR text extraction."
            ),
            "smartshop": (
                f"[Dev Mode] Product image received ({size_kb} KB). Configure GEMINI_API_KEY to identify packaging, "
                "ingredients, price, and expiry dates."
            ),
            "currencysense": (
                f"[Dev Mode] Banknote image received ({size_kb} KB). Live currency recognition requires GEMINI_API_KEY; "
                "currency denomination is not asserted without live vision inference."
            ),
            "safepath": (
                f"[Dev Mode] Pathway frame received ({size_kb} KB). Configure GEMINI_API_KEY for live obstacle and "
                "stairway descriptions."
            ),
            "medassist": (
                f"[Dev Mode] Medicine packaging image received ({size_kb} KB). Configure GEMINI_API_KEY to read "
                "printed dosage instructions safely."
            ),
            "general": (
                f"[Dev Mode] Visual frame received ({size_kb} KB). Configure GEMINI_API_KEY for live multimodal answers."
            ),
        }

        return AIResponse(
            response_text=text_map[feature],
            spoken_response=text_map[feature],
            detected_objects=[],
            extracted_text="",
            confidence=0.60,
            intent=feature,
            warnings=[sim_notice],
            requires_human_assistance=False,
            suggested_follow_up=[
                "What else is in front of me?",
                "Read any visible text",
            ],
            provider_info=self.provider_info,
        )

    async def converse(
        self,
        feature: FeatureMode,
        question: str,
        language: str,
        history_turns: List[Dict[str, str]],
        visual_context: Optional[str] = None,
    ) -> AIResponse:
        context_note = f" (Session context available: {visual_context[:80]})" if visual_context else ""
        msg = (
            f"[Dev Mode] Received your question: '{question}'{context_note}. "
            "Set GEMINI_API_KEY in backend/.env to enable live conversational AI."
        )
        return AIResponse(
            response_text=msg,
            spoken_response=msg,
            detected_objects=[],
            extracted_text="",
            confidence=0.60,
            intent=feature,
            warnings=["Development simulation active because no live AI provider key is set."],
            requires_human_assistance=False,
            suggested_follow_up=["Describe what is in front of me"],
            provider_info=self.provider_info,
        )


def resolve_vision_provider() -> BaseVisionProvider:
    settings = get_settings()
    if settings.AI_PRIMARY_PROVIDER == "openrouter" and settings.OPENROUTER_API_KEY:
        return OpenRouterFreeProvider(settings.OPENROUTER_API_KEY, settings.OPENROUTER_MODEL)
    if settings.GEMINI_API_KEY:
        return GeminiFreeProvider(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)
    if settings.OPENROUTER_API_KEY:
        return OpenRouterFreeProvider(settings.OPENROUTER_API_KEY, settings.OPENROUTER_MODEL)
    if settings.DEV_SIMULATED_AI and not settings.is_production:
        return DevSimulatedProvider()
    raise ProviderNotConfiguredError(
        "No AI provider key is configured on the server. Please configure GEMINI_API_KEY or OPENROUTER_API_KEY."
    )
