"""
CHAWDA AI - Document Processor Module
Handles robust text extraction and smart chunking for PDF, Word (.docx),
Text, Markdown, CSV, JSON, and Source Code files.
"""

import io
import re
import os
import uuid
from typing import List, Dict, Any, Optional

try:
    import pypdf
except ImportError:
    pypdf = None

try:
    import docx
except ImportError:
    docx = None


class DocumentChunk:
    def __init__(
        self,
        chunk_id: str,
        doc_id: str,
        filename: str,
        page_number: Optional[int],
        chunk_index: int,
        text: str,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        self.chunk_id = chunk_id
        self.doc_id = doc_id
        self.filename = filename
        self.page_number = page_number
        self.chunk_index = chunk_index
        self.text = text
        self.metadata = metadata or {}

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "doc_id": self.doc_id,
            "filename": self.filename,
            "page_number": self.page_number,
            "chunk_index": self.chunk_index,
            "text": self.text,
            "metadata": self.metadata,
        }


class DocumentProcessor:
    def __init__(self, chunk_size: int = 700, chunk_overlap: int = 120):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def process_file(self, filename: str, content_bytes: bytes) -> Dict[str, Any]:
        """
        Extracts content from a file and returns processed doc metadata and chunks.
        """
        ext = os.path.splitext(filename)[1].lower()
        doc_id = f"doc_{uuid.uuid4().hex[:10]}"
        raw_sections: List[Dict[str, Any]] = []

        if ext == ".pdf":
            raw_sections = self._extract_pdf(content_bytes)
        elif ext in [".docx", ".doc"]:
            raw_sections = self._extract_docx(content_bytes)
        elif ext in [".txt", ".md", ".markdown", ".rst"]:
            raw_sections = self._extract_text(content_bytes)
        elif ext in [".csv", ".tsv"]:
            raw_sections = self._extract_csv(content_bytes, ext)
        elif ext in [".json", ".yaml", ".yml"]:
            raw_sections = self._extract_structured(content_bytes)
        else:
            # Code or generic text fallback
            raw_sections = self._extract_code_or_plain(content_bytes)

        # Generate intelligent chunks
        chunks = self._chunk_sections(doc_id, filename, raw_sections)
        total_text = " ".join([sec["text"] for sec in raw_sections])
        total_chars = sum([len(sec["text"]) for sec in raw_sections])
        total_words = len(total_text.split())

        return {
            "doc_id": doc_id,
            "filename": filename,
            "file_type": ext.lstrip(".").upper() or "TXT",
            "size_bytes": len(content_bytes),
            "char_count": total_chars,
            "word_count": total_words,
            "page_count": len(raw_sections) if ext == ".pdf" else max(1, len(raw_sections)),
            "chunk_count": len(chunks),
            "chunks": [chunk.to_dict() for chunk in chunks],
            "raw_preview": total_text[:600] + ("..." if len(total_text) > 600 else ""),
        }

    def _extract_pdf(self, content_bytes: bytes) -> List[Dict[str, Any]]:
        sections = []
        if pypdf is None:
            text = content_bytes.decode("utf-8", errors="ignore")
            return [{"page": 1, "text": text}]

        try:
            reader = pypdf.PdfReader(io.BytesIO(content_bytes))
            for i, page in enumerate(reader.pages):
                page_text = page.extract_text() or ""
                # Clean up whitespace while preserving paragraphs
                page_text = re.sub(r"[ \t]+", " ", page_text).strip()
                if page_text:
                    sections.append({"page": i + 1, "text": page_text})
        except Exception as e:
            text = content_bytes.decode("utf-8", errors="ignore")
            sections = [{"page": 1, "text": f"[Error reading PDF pages: {e}]\n{text}"}]

        if not sections:
            sections = [{"page": 1, "text": "[Empty PDF Document or Scanned Image Only]"}]
        return sections

    def _extract_docx(self, content_bytes: bytes) -> List[Dict[str, Any]]:
        sections = []
        if docx is None:
            text = content_bytes.decode("utf-8", errors="ignore")
            return [{"page": 1, "text": text}]

        try:
            doc = docx.Document(io.BytesIO(content_bytes))
            full_text = []
            for p in doc.paragraphs:
                if p.text.strip():
                    full_text.append(p.text.strip())
            
            # Also extract text from tables
            for table in doc.tables:
                for row in table.rows:
                    row_data = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                    if row_data:
                        full_text.append(" | ".join(row_data))

            text_content = "\n\n".join(full_text)
            sections.append({"page": 1, "text": text_content})
        except Exception as e:
            text = content_bytes.decode("utf-8", errors="ignore")
            sections.append({"page": 1, "text": f"[Docx extraction error: {e}]\n{text}"})
        return sections

    def _extract_text(self, content_bytes: bytes) -> List[Dict[str, Any]]:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = content_bytes.decode("latin-1", errors="ignore")
        return [{"page": 1, "text": text.strip()}]

    def _extract_csv(self, content_bytes: bytes, ext: str) -> List[Dict[str, Any]]:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = content_bytes.decode("latin-1", errors="ignore")
        return [{"page": 1, "text": f"Tabular data ({ext}):\n" + text.strip()}]

    def _extract_structured(self, content_bytes: bytes) -> List[Dict[str, Any]]:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = content_bytes.decode("latin-1", errors="ignore")
        return [{"page": 1, "text": text.strip()}]

    def _extract_code_or_plain(self, content_bytes: bytes) -> List[Dict[str, Any]]:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = content_bytes.decode("latin-1", errors="ignore")
        return [{"page": 1, "text": text.strip()}]

    def _chunk_sections(
        self, doc_id: str, filename: str, sections: List[Dict[str, Any]]
    ) -> List[DocumentChunk]:
        """
        Splits sections into overlapping chunks while respecting sentence/paragraph boundaries.
        """
        all_chunks: List[DocumentChunk] = []
        chunk_idx = 0

        for sec in sections:
            page_num = sec.get("page")
            text = sec.get("text", "").strip()
            if not text:
                continue

            # Split paragraphs
            paragraphs = re.split(r"\n\s*\n", text)
            current_buffer = ""

            for p in paragraphs:
                p = p.strip()
                if not p:
                    continue

                if len(current_buffer) + len(p) + 2 <= self.chunk_size:
                    if current_buffer:
                        current_buffer += "\n\n" + p
                    else:
                        current_buffer = p
                else:
                    if current_buffer:
                        chunk_id = f"chk_{doc_id}_{chunk_idx}"
                        all_chunks.append(
                            DocumentChunk(
                                chunk_id=chunk_id,
                                doc_id=doc_id,
                                filename=filename,
                                page_number=page_num,
                                chunk_index=chunk_idx,
                                text=current_buffer,
                            )
                        )
                        chunk_idx += 1
                        # Retain overlap
                        overlap_start = max(0, len(current_buffer) - self.chunk_overlap)
                        overlap_str = current_buffer[overlap_start:]
                        current_buffer = overlap_str + "\n\n" + p if overlap_str else p
                    else:
                        # Single paragraph is larger than chunk_size, split by sentences
                        sentences = re.split(r"(?<=[.!?])\s+", p)
                        for s in sentences:
                            if len(current_buffer) + len(s) + 1 <= self.chunk_size:
                                current_buffer += (" " if current_buffer else "") + s
                            else:
                                if current_buffer:
                                    chunk_id = f"chk_{doc_id}_{chunk_idx}"
                                    all_chunks.append(
                                        DocumentChunk(
                                            chunk_id=chunk_id,
                                            doc_id=doc_id,
                                            filename=filename,
                                            page_number=page_num,
                                            chunk_index=chunk_idx,
                                            text=current_buffer,
                                        )
                                    )
                                    chunk_idx += 1
                                    overlap_start = max(0, len(current_buffer) - self.chunk_overlap)
                                    overlap_str = current_buffer[overlap_start:]
                                    current_buffer = overlap_str + " " + s if overlap_str else s
                                else:
                                    # Hard split
                                    for sub in range(0, len(s), self.chunk_size - self.chunk_overlap):
                                        sub_str = s[sub : sub + self.chunk_size]
                                        if sub_str:
                                            chunk_id = f"chk_{doc_id}_{chunk_idx}"
                                            all_chunks.append(
                                                DocumentChunk(
                                                    chunk_id=chunk_id,
                                                    doc_id=doc_id,
                                                    filename=filename,
                                                    page_number=page_num,
                                                    chunk_index=chunk_idx,
                                                    text=sub_str,
                                                )
                                            )
                                            chunk_idx += 1
                                    current_buffer = ""

            if current_buffer.strip():
                chunk_id = f"chk_{doc_id}_{chunk_idx}"
                all_chunks.append(
                    DocumentChunk(
                        chunk_id=chunk_id,
                        doc_id=doc_id,
                        filename=filename,
                        page_number=page_num,
                        chunk_index=chunk_idx,
                        text=current_buffer.strip(),
                    )
                )
                chunk_idx += 1

        return all_chunks
