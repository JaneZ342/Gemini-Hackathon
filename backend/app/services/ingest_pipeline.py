import os
import json
from datetime import datetime, timezone
from typing import Dict, List

from app.config import DATA_DIR
from app.services.chunking import build_chunks
from app.services.embeddings import embed_texts
from app.services.ingest_rss import ingest_rss
from app.services.vector_store import FaissVectorStore
from app.services.utils import now_iso
from app.storage.sqlite import upsert_documents, insert_chunks, fetch_unembedded_chunks, mark_chunks_embedded


def _index_dir(namespace: str, product_name: str) -> str:
    return os.path.join(DATA_DIR, "index", namespace, product_name)


def _jsonl_path(namespace: str, query: str) -> str:
    date = datetime.now(timezone.utc).strftime("%Y%m%d")
    base = os.path.join(DATA_DIR, "docs", namespace, query)
    os.makedirs(base, exist_ok=True)
    return os.path.join(base, f"raw_{date}.jsonl")


def _append_jsonl(path: str, rows: List[Dict]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "a", encoding="utf-8") as f:
        for row in rows:
            f.write(f"{json.dumps(row, ensure_ascii=False)}\n")


def ingest_and_index(
    namespace: str,
    product_name: str,
    competitor_names: List[str],
    time_range: str,
    subreddits: List[str],
    max_items: int,
) -> Dict[str, int]:
    docs, comment_docs = ingest_rss(
        namespace,
        product_name,
        competitor_names,
        time_range,
        subreddits,
        max_items,
    )
    all_docs = docs + comment_docs
    ingested, new_docs = upsert_documents(all_docs)

    for doc in all_docs:
        path = _jsonl_path(namespace, doc.get("query", "unknown"))
        _append_jsonl(path, [doc])

    chunks = []
    for doc in all_docs:
        chunks.extend(build_chunks(doc))

    # Enrich chunks with LLM metadata before insertion
    # We only enrich chunks that are likely new or significant.
    # For now, enrich all (assuming max_items restricts volume).
    if chunks:
        from app.services.llm import batch_classify_comments
        # IMPORTANT: LLM classification can trigger rate limits if we label everything.
        # We prioritize labeling *comment chunks* (most useful for relevance/sentiment).
        # EXTREME SAFE MODE: Force 0 to debug the 429 issue.
        if os.getenv("VERCEL"):
            MAX_LLM_LABEL_CHUNKS = 0 
        else:
            MAX_LLM_LABEL_CHUNKS = 0
        comment_chunks = [c for c in chunks if c.get("source") == "reddit_comment_rss"]
        to_label = comment_chunks[:MAX_LLM_LABEL_CHUNKS]

        if to_label:
            chunk_texts = [c["text"] for c in to_label]
            classifications = batch_classify_comments(chunk_texts, product_name)

            # Merge classification results back into chunks
            for i, classification in enumerate(classifications):
                if i < len(to_label):
                    to_label[i].update(classification)
                    # Ensure aspect_tags is a string for SQLite storage
                    if "aspect_tags" in to_label[i] and isinstance(to_label[i]["aspect_tags"], list):
                        to_label[i]["aspect_tags"] = json.dumps(to_label[i]["aspect_tags"])
                    # Ensure relevance is int
                    if "relevance" in to_label[i]:
                        to_label[i]["relevance"] = 1 if to_label[i]["relevance"] else 0

    inserted_chunks = insert_chunks(chunks)

    # DIRECT CONTEXT MODE (RAG DISABLED)
    # To save tokens and avoid 429 errors, we SKIP embedding entirely.
    # We rely on SQLite to store the raw text, and query_engine will fetch recent chunks directly.
    
    # to_embed = fetch_unembedded_chunks(namespace, product_name)
    # if to_embed:
    #     texts = [row["text"] for row in to_embed]
    #     vectors = embed_texts(texts)
    #     store = FaissVectorStore(_index_dir(namespace, product_name), dim=len(vectors[0]))
    #     store.add([row["chunk_id"] for row in to_embed], vectors)
    #     mark_chunks_embedded([row["chunk_id"] for row in to_embed])

    index_path = os.path.join(_index_dir(namespace, product_name), "faiss.index")
    return {
        "ingested_docs": ingested,
        "new_docs": new_docs,
        "embedded_chunks": 0, # RAG Disabled
        "labeled_items": inserted_chunks,
        "index_path": index_path,
        "last_updated": now_iso(),
    }
