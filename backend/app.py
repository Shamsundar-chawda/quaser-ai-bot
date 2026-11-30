"""
CHAWDA AI - Core FastAPI Application Server
Provides REST API, Server-Sent Events (SSE) streaming, Document Ingestion,
Hybrid RAG, and serves the UI and Embeddable Widget.
"""

import os
import json
import asyncio
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from fastapi.middleware.gzip import GZipMiddleware

from document_processor import DocumentProcessor
from rag_engine import HybridRAGEngine
from llm_service import LLMService

app = FastAPI(
    title="QUASER AI Engine",
    description="Intelligent Conversational AI & Document RAG Platform",
    version="1.0.0",
)

# Enable GZip compression for ultra-fast transfers
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Enable CORS for cross-origin embedding into personal projects
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Prevent aggressive browser caching of frontend HTML, CSS, and JS
@app.middleware("http")
async def no_cache_static_middleware(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.endswith((".html", ".css", ".js")):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response

# Initialize singletons
doc_processor = DocumentProcessor(chunk_size=750, chunk_overlap=120)
rag_engine = HybridRAGEngine()
llm_service = LLMService()

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
WIDGET_FILE = os.path.join(PROJECT_ROOT, "embeddable-widget", "chawda-widget.js")
FRONTEND_DIST = os.path.join(PROJECT_ROOT, "frontend", "dist")


# Models
class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []
    stream: Optional[bool] = True
    top_k: Optional[int] = 3


class SettingsRequest(BaseModel):
    provider: Optional[str] = None
    gemini_api_key: Optional[str] = None
    openai_api_key: Optional[str] = None
    custom_base_url: Optional[str] = None
    custom_api_key: Optional[str] = None
    model_name: Optional[str] = None
    temperature: Optional[float] = None
    system_prompt: Optional[str] = None
    new_admin_pin: Optional[str] = None


class AdminVerifyRequest(BaseModel):
    pin: str


@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "bot_name": "QUASER",
        "version": "1.0.0",
        "documents_indexed": len(rag_engine.documents),
        "chunks_indexed": len(rag_engine.chunks),
    }


class TestKeyRequest(BaseModel):
    provider: str
    api_key: str
    model_name: Optional[str] = None


@app.post("/api/admin/verify")
async def verify_admin(req: AdminVerifyRequest):
    """
    Validates developer passcode. Unlocks full developer configuration panel.
    """
    if llm_service.verify_admin_pin(req.pin):
        return {
            "success": True,
            "message": "Developer mode unlocked",
            "settings": llm_service.get_status(is_admin=True),
        }
    raise HTTPException(status_code=401, detail="Invalid developer passcode")


@app.post("/api/test-key")
async def test_key_endpoint(req: TestKeyRequest, x_admin_pin: Optional[str] = Header(None)):
    """
    Protected developer endpoint to test an API key directly.
    """
    if not llm_service.verify_admin_pin(x_admin_pin):
        raise HTTPException(status_code=403, detail="Developer authentication required to test API keys")
    result = await llm_service.test_key(req.provider, req.api_key, req.model_name)
    return result


@app.get("/api/settings")
async def get_settings(x_admin_pin: Optional[str] = Header(None)):
    """
    Returns engine settings. Public visitors receive safe metadata only.
    Authenticated developers receive full configuration details with masked keys.
    """
    is_admin = llm_service.verify_admin_pin(x_admin_pin) if x_admin_pin else False
    return llm_service.get_status(is_admin=is_admin)


@app.post("/api/settings")
async def update_settings(req: SettingsRequest, x_admin_pin: Optional[str] = Header(None)):
    """
    Protected developer endpoint: requires valid developer passcode.
    """
    if not llm_service.verify_admin_pin(x_admin_pin):
        raise HTTPException(status_code=403, detail="Developer authentication required to modify engine settings")
    llm_service.configure(
        provider=req.provider,
        gemini_api_key=req.gemini_api_key,
        openai_api_key=req.openai_api_key,
        custom_base_url=req.custom_base_url,
        custom_api_key=req.custom_api_key,
        model_name=req.model_name,
        temperature=req.temperature,
        system_prompt=req.system_prompt,
    )
    if req.new_admin_pin:
        llm_service.set_admin_pin(req.new_admin_pin)
    return {"status": "success", "settings": llm_service.get_status(is_admin=True)}


@app.get("/api/documents")
async def get_documents():
    return rag_engine.get_stats()


@app.post("/api/upload")
async def upload_documents(files: List[UploadFile] = File(...)):
    """
    Ingests PDFs, Word documents, Text, Markdown, CSV, and code files.
    """
    uploaded_docs = []
    for file in files:
        try:
            content = await file.read()
            processed = doc_processor.process_file(file.filename, content)
            rag_engine.add_document(processed)
            uploaded_docs.append({
                "doc_id": processed["doc_id"],
                "filename": processed["filename"],
                "file_type": processed["file_type"],
                "size_bytes": processed["size_bytes"],
                "char_count": processed["char_count"],
                "word_count": processed["word_count"],
                "page_count": processed["page_count"],
                "chunk_count": processed["chunk_count"],
                "raw_preview": processed["raw_preview"],
            })
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error processing {file.filename}: {str(e)}")

    return {
        "status": "success",
        "uploaded": uploaded_docs,
        "total_stats": rag_engine.get_stats(),
    }


@app.delete("/api/documents/{doc_id}")
async def delete_document(doc_id: str):
    removed = rag_engine.remove_document(doc_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"status": "success", "doc_id": doc_id, "stats": rag_engine.get_stats()}


@app.delete("/api/documents")
async def clear_all_documents():
    rag_engine.clear()
    return {"status": "success", "message": "All documents cleared", "stats": rag_engine.get_stats()}


@app.post("/api/chat")
async def chat_endpoint(req: ChatRequest):
    query = req.message.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    # Retrieve relevant context from uploaded documents
    top_k = req.top_k or 4
    citations = rag_engine.search(query, top_k=top_k)

    history_dicts = [{"role": m.role, "content": m.content} for m in req.history or []]

    if req.stream:
        async def event_generator():
            # Send citations metadata event first
            citations_payload = json.dumps({"citations": citations})
            yield f"event: citations\ndata: {citations_payload}\n\n"

            # Stream generation tokens
            async for token in llm_service.stream_chat(query, history_dicts, citations):
                token_payload = json.dumps({"token": token})
                yield f"event: token\ndata: {token_payload}\n\n"

            # Send done event
            yield f"event: done\ndata: {json.dumps({'done': True})}\n\n"

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )
    else:
        # Full non-streaming response
        tokens = []
        async for token in llm_service.stream_chat(query, history_dicts, citations):
            tokens.append(token)
        reply = "".join(tokens)
        return {
            "reply": reply,
            "citations": citations,
            "provider": llm_service.provider,
            "model": llm_service.model_name,
        }


QUASER_WIDGET_FILE = os.path.join(PROJECT_ROOT, "embeddable-widget", "quaser-widget.js")

@app.get("/quaser-widget.js")
@app.get("/chawda-widget.js")
async def serve_widget():
    """
    Serves the embeddable JavaScript widget for external web projects.
    """
    if os.path.exists(QUASER_WIDGET_FILE):
        return FileResponse(QUASER_WIDGET_FILE, media_type="application/javascript")
    if os.path.exists(WIDGET_FILE):
        return FileResponse(WIDGET_FILE, media_type="application/javascript")
    raise HTTPException(status_code=404, detail="Widget script not found")


@app.get("/demo.html")
async def serve_demo():
    """
    Serves the demo website showing how QUASER embeds into personal projects.
    """
    demo_path = os.path.join(PROJECT_ROOT, "embeddable-widget", "demo.html")
    if os.path.exists(demo_path):
        return FileResponse(demo_path, media_type="text/html")
    raise HTTPException(status_code=404, detail="Demo page not found")


@app.get("/download")
@app.get("/api/download")
async def download_project_archive():
    """
    Direct 1-click download of the complete QUASER AI project ZIP archive.
    """
    zip_path = os.path.join(PROJECT_ROOT, "quaser-ai-bot.zip")
    if os.path.exists(zip_path):
        return FileResponse(
            zip_path,
            media_type="application/zip",
            filename="quaser-ai-bot.zip",
            headers={
                "Content-Disposition": "attachment; filename=quaser-ai-bot.zip",
                "Cache-Control": "no-cache",
            }
        )
    raise HTTPException(status_code=404, detail="Project archive not found")


# Mount static frontend build if it exists
if os.path.exists(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
else:
    @app.get("/")
    async def fallback_root():
        return {
            "bot": "QUASER AI",
            "message": "QUASER API is active and ready. Start the frontend development server or build the UI.",
            "docs": "/docs",
            "endpoints": {
                "chat": "/api/chat",
                "upload": "/api/upload",
                "documents": "/api/documents",
                "settings": "/api/settings",
                "widget": "/quaser-widget.js",
            },
        }
