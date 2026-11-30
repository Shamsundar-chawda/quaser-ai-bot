# ⚡ QUASER AI — Universal Intelligence & Document Platform

**QUASER** is a high-performance conversational AI and Document Intelligence assistant modeled after the design systems of **ChatGPT, Claude, and Cursor**. It answers every question across general and technical domains, deeply comprehends PDFs, Word documents (`.docx`), source code, datasets, and text files, and seamlessly embeds into any personal web or mobile application.

---

## 🌟 Key Highlights

- **🧠 Universal Knowledge & Deep QA**: Handles queries across science, programming, math, system architecture, philosophy, business strategy, and everyday questions.
- **📄 Multi-Format Document Intelligence**:
  - **PDFs**: Full page tracking, clean text extraction with error tolerance.
  - **Word Docs (`.docx`, `.doc`)**: Parses headings, paragraphs, and tables.
  - **Data & Text**: Supports `.csv`, `.tsv`, `.txt`, `.md`, `.json`, `.yaml`.
  - **Source Code**: Ingests `.py`, `.js`, `.ts`, `.html`, `.css`, and other languages.
- **🎯 Hybrid RAG (Retrieval-Augmented Generation)**:
  - BM25 exact lexical term matching + semantic character n-gram cosine similarity.
  - **Perplexity/Claude-Style Source Citations**: Every answer grounded in documents cites exact file names and page numbers with match percentages. Clicking a citation opens a full context preview.
- **✨ Professional UI (ChatGPT / Claude / Cursor Design System)**:
  - Collapsible left navigation sidebar with multi-session chat history (`Ctrl+K` for new chat).
  - Centered reading column (`max-width: 820px`) with high-legibility typography (Inter & JetBrains Mono).
  - Floating bottom input capsule with attached-files preview tray.
  - Cursor-style code blocks with syntax highlighting and 1-click "Copy Code".
  - 🎙️ **Voice Speech-to-Text**: Ask questions with your microphone hands-free.
  - 🔊 **Voice Speech-Synthesis (TTS)**: Reads answers aloud in a crisp audio voice.
- **🔌 1-Line Embeddable Widget**:
  - Drop `<script src="http://localhost:8000/quaser-widget.js"></script>` into **any** personal project to add a floating, animated chat assistant with document support!
  - Pre-built code snippets for React, Next.js, Vue, cURL REST API, and Python.
- **⚙️ Multi-Model Engine**:
  - Built-in support for **Google Gemini 3.8 Flash** (`gemini-3.8-flash`, `gemini-flash-lite-latest`, `gemini-3-flash-preview`).
  - Built-in support for **OpenAI** (`gpt-4o`, `gpt-4o-mini`).
  - Custom / Local LLMs (Ollama, LMStudio, vLLM).
  - Built-in Smart RAG fallback (works out of the box even without an external API key!).

---

## 🚀 Quickstart Guide

### 1. Run QUASER
Navigate to the directory and run:

```bash
python run.py
```

Or run directly with uvicorn:
```bash
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Access the Applications
- **Main Web Application**: Open [http://localhost:8000](http://localhost:8000)
- **Integration Demo Page**: Open [http://localhost:8000/demo.html](http://localhost:8000/demo.html)
- **Interactive REST API Docs**: Open [http://localhost:8000/docs](http://localhost:8000/docs)
- **Standalone Widget Script**: Available at [http://localhost:8000/quaser-widget.js](http://localhost:8000/quaser-widget.js)

---

## 🔌 Integrating QUASER into Your Personal Projects

### HTML / Any Website
```html
<script src="http://localhost:8000/quaser-widget.js" data-api="http://localhost:8000"></script>
```

### React / Next.js
```jsx
import { useEffect } from 'react';

export default function QuaserWidget() {
  useEffect(() => {
    const s = document.createElement("script");
    s.src = "http://localhost:8000/quaser-widget.js";
    s.setAttribute("data-api", "http://localhost:8000");
    document.body.appendChild(s);
  }, []);

  return null;
}
```

### Python REST API Client
```python
import requests

res = requests.post("http://localhost:8000/api/chat", json={
    "message": "Summarize the key findings from my uploaded documents",
    "stream": False
})
print("QUASER:", res.json()["reply"])
```

---

## 📁 Project Architecture

```
chawda-ai-bot/
├── backend/
│   ├── app.py                 # FastAPI core server & endpoints
│   ├── document_processor.py  # PDF, Word, Code, and Data parsers
│   ├── rag_engine.py          # Hybrid BM25 & Semantic RAG engine
│   └── llm_service.py         # Multi-model LLM router (Gemini, OpenAI, Offline)
├── frontend/
│   └── dist/
│       ├── index.html         # ChatGPT / Claude / Cursor layout
│       ├── styles.css         # Elite dark zinc & glassmorphic design system
│       └── app.js             # Session management, SSE streaming, STT/TTS
├── embeddable-widget/
│   ├── quaser-widget.js       # Standalone embeddable JavaScript widget
│   ├── demo.html              # Live integration demonstration site
│   └── README_INTEGRATION.md  # Step-by-step developer integration guide
├── config.example.json        # Template configuration (copy to config.json)
├── config.json                # API key & model configuration (git-ignored)
├── run.py                     # Universal launcher & preflight health checks
└── README.md                  # Complete project documentation
```

---

## 🚀 Quick Start

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Shamsundar-chawda/quaser-ai-bot.git
   cd quaser-ai-bot
   ```

2. **Configure your API Key**:
   - Copy `config.example.json` to `config.json` and insert your [Google AI Studio Gemini API Key](https://aistudio.google.com/):
     ```bash
     copy config.example.json config.json
     ```
   - *Or* set the environment variable:
     ```bash
     set GEMINI_API_KEY=your_key_here
     ```

3. **Install dependencies & Launch**:
   ```bash
   pip install -r requirements.txt
   python run.py
   ```
   *On Windows, you can simply double-click `start.bat`.*

4. **Access the Web Console**:
   Open your browser to `http://localhost:8000`.
