"""
CHAWDA AI - RAG (Retrieval Augmented Generation) Engine
High-performance hybrid semantic and lexical retrieval engine with
in-memory indexing, BM25 keyword matching, and vector cosine similarity.
"""

import math
import re
from collections import Counter
from typing import List, Dict, Any, Optional, Tuple


class HybridRAGEngine:
    def __init__(self):
        # List of all chunks across all uploaded documents
        self.chunks: List[Dict[str, Any]] = []
        # Map of doc_id -> doc metadata
        self.documents: Dict[str, Dict[str, Any]] = {}
        # Precomputed IDF table for fast retrieval
        self.idf_cache: Dict[str, float] = {}
        self.avg_doc_len: float = 0.0

    def add_document(self, doc_data: Dict[str, Any]) -> None:
        """
        Registers a document and indexes its chunks.
        """
        doc_id = doc_data["doc_id"]
        # Remove existing if already present
        if doc_id in self.documents:
            self.remove_document(doc_id)

        self.documents[doc_id] = {
            "doc_id": doc_id,
            "filename": doc_data["filename"],
            "file_type": doc_data["file_type"],
            "size_bytes": doc_data["size_bytes"],
            "char_count": doc_data["char_count"],
            "word_count": doc_data["word_count"],
            "page_count": doc_data["page_count"],
            "chunk_count": doc_data["chunk_count"],
            "raw_preview": doc_data.get("raw_preview", ""),
        }

        for chk in doc_data["chunks"]:
            # Pre-tokenize chunk text
            tokens = self._tokenize(chk["text"])
            chk_copy = dict(chk)
            chk_copy["tokens"] = tokens
            chk_copy["token_counts"] = Counter(tokens)
            chk_copy["char_ngrams"] = self._char_ngrams(chk["text"], n=3)
            self.chunks.append(chk_copy)

        self._rebuild_index()

    def remove_document(self, doc_id: str) -> bool:
        """
        Removes a document and all associated chunks.
        """
        if doc_id not in self.documents:
            return False
        del self.documents[doc_id]
        self.chunks = [c for c in self.chunks if c["doc_id"] != doc_id]
        self._rebuild_index()
        return True

    def clear(self) -> None:
        """
        Clears all stored documents and chunks.
        """
        self.documents.clear()
        self.chunks.clear()
        self.idf_cache.clear()
        self.avg_doc_len = 0.0

    def get_stats(self) -> Dict[str, Any]:
        """
        Returns summary statistics of the RAG knowledge base.
        """
        total_words = sum([d["word_count"] for d in self.documents.values()])
        return {
            "document_count": len(self.documents),
            "chunk_count": len(self.chunks),
            "total_words": total_words,
            "documents": list(self.documents.values()),
        }

    def search(self, query: str, top_k: int = 4) -> List[Dict[str, Any]]:
        """
        Performs hybrid BM25 + N-gram Semantic search to find the most relevant chunks.
        Returns top_k chunks sorted by relevance score with source citations.
        """
        if not self.chunks or not query.strip():
            return []

        query_tokens = self._tokenize(query)
        query_ngrams = self._char_ngrams(query, n=3)
        query_ngram_set = set(query_ngrams)

        if not query_tokens and not query_ngram_set:
            return []

        # Parameters for BM25
        k1 = 1.5
        b = 0.75
        scored_results: List[Tuple[float, Dict[str, Any]]] = []

        for chk in self.chunks:
            # 1. BM25 Lexical Score
            bm25_score = 0.0
            doc_len = len(chk["tokens"])
            token_counts = chk["token_counts"]

            for q_tok in query_tokens:
                if q_tok in token_counts:
                    tf = token_counts[q_tok]
                    idf = self.idf_cache.get(q_tok, 1.0)
                    denom = tf + k1 * (1 - b + b * (doc_len / (self.avg_doc_len or 1.0)))
                    bm25_score += idf * ((tf * (k1 + 1)) / (denom if denom > 0 else 1.0))

            # 2. Semantic N-Gram Cosine Similarity
            chk_ngrams = chk["char_ngrams"]
            if chk_ngrams and query_ngram_set:
                overlap = len(query_ngram_set.intersection(chk_ngrams))
                semantic_score = overlap / (math.sqrt(len(query_ngram_set)) * math.sqrt(len(chk_ngrams)) or 1.0)
            else:
                semantic_score = 0.0

            # 3. Exact Substring Boost
            clean_query = query.strip().lower()
            substring_boost = 0.5 if clean_query in chk["text"].lower() else 0.0

            # Hybrid Combined Score
            total_score = (bm25_score * 0.5) + (semantic_score * 2.0) + substring_boost

            if total_score > 0.01:
                result_item = {
                    "chunk_id": chk["chunk_id"],
                    "doc_id": chk["doc_id"],
                    "filename": chk["filename"],
                    "page_number": chk.get("page_number"),
                    "chunk_index": chk["chunk_index"],
                    "text": chk["text"],
                    "score": round(float(total_score), 4),
                    "relevance_pct": min(100, int(total_score * 35)),
                }
                scored_results.append((total_score, result_item))

        # Sort descending by score
        scored_results.sort(key=lambda x: x[0], reverse=True)
        top_chunks = [item for _, item in scored_results[:top_k]]
        return top_chunks

    def _tokenize(self, text: str) -> List[str]:
        """
        Tokenizes text into lowercase alphanumeric words.
        """
        return re.findall(r"\b[a-zA-Z0-9_]{2,}\b", text.lower())

    def _char_ngrams(self, text: str, n: int = 3) -> set:
        """
        Extracts character n-grams for semantic fuzzy and typo-resistant matching.
        """
        clean_text = re.sub(r"\s+", " ", text.lower().strip())
        if len(clean_text) < n:
            return {clean_text}
        return {clean_text[i : i + n] for i in range(len(clean_text) - n + 1)}

    def _rebuild_index(self) -> None:
        """
        Recalculates IDF values and average doc lengths across all active chunks.
        """
        num_docs = len(self.chunks)
        if num_docs == 0:
            self.idf_cache.clear()
            self.avg_doc_len = 0.0
            return

        total_tokens = sum(len(chk["tokens"]) for chk in self.chunks)
        self.avg_doc_len = total_tokens / num_docs

        df_counts: Dict[str, int] = Counter()
        for chk in self.chunks:
            for tok in set(chk["tokens"]):
                df_counts[tok] += 1

        self.idf_cache = {}
        for tok, df in df_counts.items():
            # BM25 IDF formula with smoothing
            self.idf_cache[tok] = math.log((num_docs - df + 0.5) / (df + 0.5) + 1.0)
