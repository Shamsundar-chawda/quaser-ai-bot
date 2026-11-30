"""
CHAWDA AI - LLM Service & Generation Engine
Coordinates multi-provider LLM integrations (Google Gemini, OpenAI, Custom/Ollama)
with persistent config storage, direct REST streaming, test validation, and smart RAG fallback.
"""

import os
import json
import asyncio
from typing import AsyncGenerator, List, Dict, Any, Optional
import httpx

DEFAULT_SYSTEM_PROMPT = (
    "You are QUASER, an advanced, highly articulate, and versatile AI assistant. "
    "You can handle any question across science, technology, programming, business, mathematics, "
    "literature, and everyday inquiries. When reference documents are provided, you analyze them "
    "with extreme precision, synthesise clear answers, and cite specific pages/sections. "
    "Maintain an encouraging, modern, and highly competent persona."
)

CONFIG_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "config.json")


class LLMService:
    def __init__(self):
        self.provider = "gemini"  # "gemini" | "openai" | "custom" | "offline"
        self.gemini_api_key = ""
        self.openai_api_key = ""
        self.custom_base_url = "http://localhost:11434/v1"
        self.custom_api_key = "ollama"
        self.model_name = "gemini-3.8-flash"
        self.temperature = 0.7
        self.system_prompt = DEFAULT_SYSTEM_PROMPT
        self.admin_pin = os.getenv("ADMIN_PIN", "quaser2026").strip()

        # Load from environment variables first
        if os.getenv("GEMINI_API_KEY"):
            self.gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if os.getenv("OPENAI_API_KEY"):
            self.openai_api_key = os.getenv("OPENAI_API_KEY", "").strip()

        # Load persistent config if it exists
        self.load_config()

    def load_config(self):
        target = CONFIG_FILE
        if not os.path.exists(target):
            example = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "config.example.json")
            if os.path.exists(example):
                target = example
        if os.path.exists(target):
            try:
                with open(target, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.provider = data.get("provider", self.provider)
                    self.gemini_api_key = data.get("gemini_api_key", self.gemini_api_key).strip()
                    self.openai_api_key = data.get("openai_api_key", self.openai_api_key).strip()
                    self.custom_base_url = data.get("custom_base_url", self.custom_base_url).strip()
                    self.custom_api_key = data.get("custom_api_key", self.custom_api_key).strip()
                    self.model_name = data.get("model_name", self.model_name)
                    self.temperature = float(data.get("temperature", self.temperature))
                    self.system_prompt = data.get("system_prompt", self.system_prompt)
                    self.admin_pin = data.get("admin_pin", self.admin_pin).strip()
            except Exception as e:
                print(f"[QUASER] Could not load config.json: {e}")

    def save_config(self):
        try:
            data = {
                "provider": self.provider,
                "gemini_api_key": self.gemini_api_key,
                "openai_api_key": self.openai_api_key,
                "custom_base_url": self.custom_base_url,
                "custom_api_key": self.custom_api_key,
                "model_name": self.model_name,
                "temperature": self.temperature,
                "system_prompt": self.system_prompt,
                "admin_pin": self.admin_pin,
            }
            with open(CONFIG_FILE, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            print(f"[QUASER] Could not save config.json: {e}")

    def verify_admin_pin(self, pin: Optional[str]) -> bool:
        if not pin:
            return False
        return pin.strip() == self.admin_pin

    def set_admin_pin(self, new_pin: str) -> bool:
        if new_pin and len(new_pin.strip()) >= 4:
            self.admin_pin = new_pin.strip()
            self.save_config()
            return True
        return False

    def _clean_key(self, key: Optional[str]) -> str:
        if not key:
            return ""
        # Strip spaces, quotes, and newlines
        clean = key.strip().strip("'\"").strip()
        return clean

    def configure(
        self,
        provider: Optional[str] = None,
        gemini_api_key: Optional[str] = None,
        openai_api_key: Optional[str] = None,
        custom_base_url: Optional[str] = None,
        custom_api_key: Optional[str] = None,
        model_name: Optional[str] = None,
        temperature: Optional[float] = None,
        system_prompt: Optional[str] = None,
    ):
        if gemini_api_key is not None:
            clean_gemini = self._clean_key(gemini_api_key)
            if clean_gemini:
                self.gemini_api_key = clean_gemini
                # Auto-switch provider if key looks like Gemini
                if clean_gemini.startswith("AIzaSy"):
                    self.provider = "gemini"

        if openai_api_key is not None:
            clean_openai = self._clean_key(openai_api_key)
            if clean_openai:
                self.openai_api_key = clean_openai
                if clean_openai.startswith("sk-"):
                    self.provider = "openai"

        if provider:
            self.provider = provider
        if custom_base_url is not None:
            self.custom_base_url = custom_base_url.strip()
        if custom_api_key is not None:
            self.custom_api_key = custom_api_key.strip()
        if model_name:
            self.model_name = model_name
        if temperature is not None:
            self.temperature = temperature
        if system_prompt:
            self.system_prompt = system_prompt

        # Automatically persist to disk
        self.save_config()

    def get_status(self, is_admin: bool = False) -> Dict[str, Any]:
        has_gemini = bool(self.gemini_api_key)
        has_openai = bool(self.openai_api_key)
        active_provider = self.provider

        def mask_key(k: str) -> str:
            if not k or len(k) < 8:
                return ""
            return k[:6] + "..." + k[-4:]

        # Public safe response for customers / unauthenticated visitors:
        # Absolutely NO API keys, masked keys, or internal keys exposed!
        if not is_admin:
            return {
                "provider": self.provider,
                "model_name": self.model_name,
                "is_configured": has_gemini or has_openai,
                "temperature": self.temperature,
                "is_admin": False,
            }

        if active_provider == "gemini" and not has_gemini:
            effective_status = "Gemini key missing (running in Built-in Smart RAG Mode)"
        elif active_provider == "openai" and not has_openai:
            effective_status = "OpenAI key missing (running in Built-in Smart RAG Mode)"
        else:
            effective_status = f"Active ({active_provider.upper()} - {self.model_name})"

        return {
            "provider": self.provider,
            "model_name": self.model_name,
            "has_gemini_key": has_gemini,
            "masked_gemini_key": mask_key(self.gemini_api_key),
            "has_openai_key": has_openai,
            "masked_openai_key": mask_key(self.openai_api_key),
            "temperature": self.temperature,
            "system_prompt": self.system_prompt,
            "status_message": effective_status,
            "is_admin": True,
        }

    async def test_key(self, provider: str, api_key: str, model_name: Optional[str] = None) -> Dict[str, Any]:
        """
        Actively validates an API key against the provider with a quick 1-token ping.
        """
        clean_key = self._clean_key(api_key)
        if not clean_key:
            return {"success": False, "message": "API key cannot be empty"}

        if provider == "gemini":
            raw_m = model_name or "gemini-3.8-flash"
            # Map deprecated models to latest active models
            model_alias = {
                "gemini-2.0-flash": "gemini-3.8-flash",
                "gemini-1.5-flash": "gemini-3.8-flash",
                "gemini-2.5-flash": "gemini-3.8-flash",
                "gemini-1.5-pro": "gemini-3.1-pro-preview",
                "gemini-2.0-pro": "gemini-3.1-pro-preview",
            }
            target_m = model_alias.get(raw_m.replace("models/", ""), raw_m.replace("models/", ""))
            candidates = [target_m]
            for fb in ["gemini-flash-lite-latest", "gemini-3-flash-preview", "gemini-3.8-flash"]:
                if fb not in candidates:
                    candidates.append(fb)

            payload = {
                "contents": [{"parts": [{"text": "ping"}]}],
                "generationConfig": {"maxOutputTokens": 5}
            }

            last_err = ""
            for m in candidates:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={clean_key}"
                try:
                    async with httpx.AsyncClient(timeout=8.0) as client:
                        res = await client.post(url, json=payload)
                        if res.status_code == 200:
                            # Update active model
                            self.model_name = m
                            self.gemini_api_key = clean_key
                            self.provider = "gemini"
                            self.save_config()
                            migrated_note = f" (auto-mapped from {raw_m})" if raw_m != m else ""
                            return {
                                "success": True,
                                "message": f"Gemini API key verified & operational! Active model: {m}{migrated_note}",
                                "provider": "gemini",
                                "model": m,
                            }
                        else:
                            try:
                                err_data = res.json()
                                last_err = err_data.get("error", {}).get("message", res.text)
                            except Exception:
                                last_err = res.text
                except Exception as e:
                    last_err = str(e)

            return {"success": False, "message": f"Google Gemini Error: {last_err}"}

        elif provider == "openai":
            m = model_name or "gpt-4o-mini"
            url = "https://api.openai.com/v1/chat/completions"
            headers = {"Authorization": f"Bearer {clean_key}", "Content-Type": "application/json"}
            payload = {
                "model": m,
                "messages": [{"role": "user", "content": "ping"}],
                "max_tokens": 5
            }
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    res = await client.post(url, headers=headers, json=payload)
                    if res.status_code == 200:
                        return {
                            "success": True,
                            "message": f"OpenAI API key verified & operational! (Model: {m})",
                            "provider": "openai",
                            "model": m,
                        }
                    else:
                        try:
                            err_data = res.json()
                            msg = err_data.get("error", {}).get("message", res.text)
                        except Exception:
                            msg = res.text
                        return {"success": False, "message": f"OpenAI Error ({res.status_code}): {msg}"}
            except Exception as e:
                return {"success": False, "message": f"Connection error: {str(e)}"}

        return {"success": False, "message": f"Unknown provider: {provider}"}

    async def stream_chat(
        self,
        query: str,
        chat_history: List[Dict[str, str]],
        context_chunks: List[Dict[str, Any]],
    ) -> AsyncGenerator[str, None]:
        """
        Streams AI response tokens as SSE formatted strings or raw text chunks.
        """
        # Determine actual provider based on availability
        if self.provider == "gemini" and self.gemini_api_key:
            async for token in self._stream_gemini_rest(query, chat_history, context_chunks):
                yield token
        elif self.provider == "openai" and self.openai_api_key:
            async for token in self._stream_openai_rest(query, chat_history, context_chunks):
                yield token
        elif self.provider == "custom" and self.custom_base_url:
            async for token in self._stream_custom(query, chat_history, context_chunks):
                yield token
        else:
            # Smart Offline Fallback Mode
            async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                yield token

    async def _stream_gemini_rest(
        self,
        query: str,
        chat_history: List[Dict[str, str]],
        context_chunks: List[Dict[str, Any]],
    ) -> AsyncGenerator[str, None]:
        """
        Direct REST SSE streaming using official Google Generative Language API.
        Zero gRPC dependencies, resilient to SDK deprecations, and provides exact error messaging.
        """
        model_alias = {
            "gemini-2.0-flash": "gemini-3.8-flash",
            "gemini-1.5-flash": "gemini-3.8-flash",
            "gemini-2.5-flash": "gemini-3.8-flash",
            "gemini-1.5-pro": "gemini-3.1-pro-preview",
            "gemini-2.0-pro": "gemini-3.1-pro-preview",
        }
        raw_model = self.model_name.replace("models/", "")
        target_model = model_alias.get(raw_model, raw_model)
        candidates = [target_model]
        for fb in ["gemini-flash-lite-latest", "gemini-3-flash-preview", "gemini-3.8-flash"]:
            if fb not in candidates:
                candidates.append(fb)

        prompt = self._build_prompt_with_context(query, context_chunks)

        # Build contents structure with alternating user/model roles
        contents = []
        for msg in chat_history[-6:]:
            role = "user" if msg.get("role") == "user" else "model"
            text_val = msg.get("content", "").strip()
            if text_val:
                # Ensure alternation
                if contents and contents[-1]["role"] == role:
                    contents[-1]["parts"][0]["text"] += "\n" + text_val
                else:
                    contents.append({"role": role, "parts": [{"text": text_val}]})

        # Ensure first turn is user
        if contents and contents[0]["role"] != "user":
            contents.pop(0)

        # Append current user prompt
        contents.append({"role": "user", "parts": [{"text": prompt}]})

        payload = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": self.system_prompt}]},
            "generationConfig": {
                "temperature": self.temperature,
            }
        }

        streamed_any = False
        last_error = ""

        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                for cand in candidates:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{cand}:streamGenerateContent?alt=sse&key={self.gemini_api_key}"
                    try:
                        async with client.stream("POST", url, json=payload) as response:
                            if response.status_code == 200:
                                async for line in response.aiter_lines():
                                    if line.startswith("data: "):
                                        data_str = line[6:].strip()
                                        if not data_str or data_str == "[DONE]":
                                            continue
                                        try:
                                            data_json = json.loads(data_str)
                                            cands = data_json.get("candidates", [])
                                            if cands:
                                                parts = cands[0].get("content", {}).get("parts", [])
                                                for part in parts:
                                                    t = part.get("text", "")
                                                    if t:
                                                        streamed_any = True
                                                        yield t
                                        except Exception:
                                            continue
                                if streamed_any:
                                    return
                            else:
                                error_body = await response.aread()
                                try:
                                    err_json = json.loads(error_body)
                                    last_error = err_json.get("error", {}).get("message", error_body.decode(errors="ignore"))
                                except Exception:
                                    last_error = error_body.decode(errors="ignore")
                                # If 404 or 503, try next candidate
                                if response.status_code in [404, 503]:
                                    continue
                                else:
                                    break
                    except Exception as exc:
                        last_error = str(exc)
                        continue

            if not streamed_any:
                yield f"\n\n> ⚠️ **Google Gemini Notice**: `{last_error}`\n\nFalling back to internal processing engine...\n\n"
                async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                    yield token

        except Exception as e:
            yield f"\n\n> ⚠️ **Gemini Connection Error**: `{str(e)}`\n\nFalling back to internal RAG engine...\n\n"
            async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                yield token

    async def _stream_openai_rest(
        self,
        query: str,
        chat_history: List[Dict[str, str]],
        context_chunks: List[Dict[str, Any]],
    ) -> AsyncGenerator[str, None]:
        """
        Direct REST SSE streaming for OpenAI API.
        """
        m_name = self.model_name if "gpt" in self.model_name.lower() else "gpt-4o-mini"
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.openai_api_key}",
            "Content-Type": "application/json"
        }

        prompt = self._build_prompt_with_context(query, context_chunks)
        messages = [{"role": "system", "content": self.system_prompt}]
        for msg in chat_history[-6:]:
            messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": m_name,
            "messages": messages,
            "temperature": self.temperature,
            "stream": True,
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream("POST", url, headers=headers, json=payload) as response:
                    if response.status_code != 200:
                        error_body = await response.aread()
                        try:
                            err_json = json.loads(error_body)
                            err_msg = err_json.get("error", {}).get("message", error_body.decode(errors="ignore"))
                        except Exception:
                            err_msg = error_body.decode(errors="ignore")

                        yield f"\n\n> ⚠️ **OpenAI API Error ({response.status_code})**: {err_msg}\n\n"
                        async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                            yield token
                        return

                    async for line in response.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:].strip()
                            if data_str == "[DONE]":
                                break
                            try:
                                data_json = json.loads(data_str)
                                choices = data_json.get("choices", [])
                                if choices:
                                    delta = choices[0].get("delta", {})
                                    content = delta.get("content", "")
                                    if content:
                                        yield content
                            except Exception:
                                continue

        except Exception as e:
            yield f"\n\n> ⚠️ **OpenAI Connection Error**: `{str(e)}`\n\n"
            async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                yield token

    async def _stream_custom(
        self,
        query: str,
        chat_history: List[Dict[str, str]],
        context_chunks: List[Dict[str, Any]],
    ) -> AsyncGenerator[str, None]:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(base_url=self.custom_base_url, api_key=self.custom_api_key)
            prompt = self._build_prompt_with_context(query, context_chunks)

            messages = [{"role": "system", "content": self.system_prompt}]
            for msg in chat_history[-6:]:
                messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
            messages.append({"role": "user", "content": prompt})

            stream = await client.chat.completions.create(
                model=self.model_name or "llama3",
                messages=messages,
                temperature=self.temperature,
                stream=True,
            )

            async for chunk in stream:
                content = chunk.choices[0].delta.content or ""
                if content:
                    yield content

        except Exception as e:
            yield f"\n\n**[CHAWDA Notice]**: Custom endpoint encounter: `{str(e)}`.\n"
            async for token in self._stream_smart_offline(query, chat_history, context_chunks):
                yield token

    async def _stream_smart_offline(
        self,
        query: str,
        chat_history: List[Dict[str, str]],
        context_chunks: List[Dict[str, Any]],
    ) -> AsyncGenerator[str, None]:
        """
        High-speed built-in RAG and conversational engine when no external API key is active.
        Optimized with burst token delivery for near-instant responses.
        """
        response_text = ""

        if context_chunks:
            # Document-grounded response
            best_chunk = context_chunks[0]
            sources_summary = ", ".join(list({c["filename"] for c in context_chunks}))

            response_text = (
                f"### 📋 QUASER Document Analysis\n\n"
                f"Based on your query **\"{query}\"** and referencing `{sources_summary}`:\n\n"
            )

            # Synthesize key excerpts
            for i, chunk in enumerate(context_chunks[:3], 1):
                page_info = f" (Page {chunk['page_number']})" if chunk.get("page_number") else ""
                response_text += (
                    f"**Citation {i}** — *{chunk['filename']}{page_info}* (Match Confidence: {chunk.get('relevance_pct', 85)}%):\n"
                    f"> \"{chunk['text'][:350].strip()}...\"\n\n"
                )

            # Direct summary / answer synthesis
            query_lower = query.lower()
            if "summary" in query_lower or "summarize" in query_lower or "overview" in query_lower:
                response_text += (
                    f"#### 🔍 Key Takeaway Summary\n"
                    f"The uploaded document contains detailed data on the requested topics. "
                    f"The retrieved passages outline the primary findings, structure, and points above.\n\n"
                )
            else:
                response_text += (
                    f"#### 💡 Synthesized Findings\n"
                    f"The relevant sections above directly address your question. "
                    f"You can review the cited excerpts above or click any citation pill below to view the exact original source section.\n\n"
                )

            response_text += (
                f"---\n"
                f"*💡 Tip: To enable full generative multi-step reasoning, add your **Google Gemini** or **OpenAI** API key in the top-right Settings menu (⚙️).*"
            )

        else:
            # General Chat response
            q_lower = query.strip().lower()
            if any(greeting in q_lower for greeting in ["hi", "hello", "hey", "who are you", "what can you do"]):
                response_text = (
                    f"### 👋 Greetings! I am **QUASER**\n\n"
                    f"I am your advanced AI assistant engineered to handle every question and answer, "
                    f"deep document analysis (PDF, Word docs, text, code, CSV), and seamless project integration.\n\n"
                    f"**Here is what you can do right now:**\n"
                    f"1. 📎 **Upload Documents**: Drag & drop or attach any PDF, Word `.docx`, code, or text file using the attachment button below.\n"
                    f"2. 💬 **Ask Any Question**: Ask me to summarize, extract facts, analyze data, or generate code.\n"
                    f"3. ⚙️ **Connect Your LLM**: Open **Settings** (⚙️) to configure Google Gemini or OpenAI API key.\n"
                    f"4. 🚀 **Embed QUASER**: Click **Embed QUASER** in the header to get ready-to-use widgets and API snippets for your personal websites.\n\n"
                    f"How can I assist you today?"
                )
            elif "embed" in q_lower or "integrate" in q_lower or "personal project" in q_lower:
                response_text = (
                    f"### 🚀 Adding QUASER to Your Personal Projects\n\n"
                    f"QUASER is designed from the ground up for easy integration into your apps:\n\n"
                    f"1. **Drop-in Web Widget**:\n"
                    f"```html\n"
                    f"<!-- Add to any HTML page before </body> -->\n"
                    f"<script src=\"http://localhost:8000/quaser-widget.js\"></script>\n"
                    f"<div id=\"quaser-bot-widget\" data-api=\"http://localhost:8000\"></div>\n"
                    f"```\n\n"
                    f"2. **REST API Endpoint**:\n"
                    f"```bash\n"
                    f"curl -X POST http://localhost:8000/api/chat \\\n"
                    f"  -H \"Content-Type: application/json\" \\\n"
                    f"  -d '{{\"message\": \"Hello QUASER!\"}}'\n"
                    f"```\n\n"
                    f"Click the **Embed QUASER** button in the navigation bar to test and copy full React, Vue, and Python code!"
                )
            else:
                response_text = (
                    f"### 🤖 QUASER Assistant Response\n\n"
                    f"You asked: **\"{query}\"**\n\n"
                    f"I have received your request. To unlock full natural-language synthesis and creative generation on any topic:\n\n"
                    f"1. Click the **⚙️ Settings** icon in the top header.\n"
                    f"2. Select **Gemini** (free Google AI Studio API key) or **OpenAI**.\n"
                    f"3. Paste your API key and click **Save**.\n\n"
                    f"If you have documents (PDFs, Word docs, code, research papers), simply **drag and drop them** into QUASER now to ask questions directly grounded in your data!"
                )

        # High-speed burst streaming (burst of 3-4 words for instant snappy typing)
        words = response_text.split(" ")
        chunk_size = 4
        for i in range(0, len(words), chunk_size):
            burst = " ".join(words[i : i + chunk_size]) + " "
            yield burst
            await asyncio.sleep(0.004)

    def _build_prompt_with_context(self, query: str, context_chunks: List[Dict[str, Any]]) -> str:
        if not context_chunks:
            return query

        context_blocks = []
        for i, chunk in enumerate(context_chunks, 1):
            page_str = f", Page {chunk['page_number']}" if chunk.get("page_number") else ""
            context_blocks.append(
                f"--- [SOURCE {i}: {chunk['filename']}{page_str}] ---\n{chunk['text']}"
            )

        full_context = "\n\n".join(context_blocks)
        prompt = (
            f"REFERENCE DOCUMENTS CONTEXT:\n"
            f"----------------------------------------\n"
            f"{full_context}\n"
            f"----------------------------------------\n\n"
            f"USER QUESTION: {query}\n\n"
            f"INSTRUCTIONS:\n"
            f"- Answer the question thoroughly and accurately based on the provided documents whenever relevant.\n"
            f"- Cite your sources using the format [Source N: filename (Page X)] when referencing specific details.\n"
            f"- If the question also asks for general knowledge or broader context, provide it while highlighting the document findings.\n"
        )
        return prompt
