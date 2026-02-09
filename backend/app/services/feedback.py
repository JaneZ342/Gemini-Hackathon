import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List

from app.config import DATA_DIR
from app.services.embeddings import embed_texts
from app.services.vector_store import FaissVectorStore
from app.services.utils import now_iso, simple_tokenize
from app.storage.sqlite import insert_feedback, upsert_override, feedback_stats


def _feedback_dir(namespace: str, product_name: str) -> str:
    return os.path.join(DATA_DIR, "index", "feedback", namespace, product_name)


def _feedback_jsonl(namespace: str, product_name: str) -> str:
    base = os.path.join(DATA_DIR, "docs", namespace, "feedback")
    os.makedirs(base, exist_ok=True)
    return os.path.join(base, f"{product_name}_feedback.jsonl")


def store_feedback(
    namespace: str,
    product_name: str,
    doc_id: str,
    chunk_id: str | None,
    permalink: str,
    corrections: Dict[str, Any],
    note: str | None,
) -> None:
    created_at = now_iso()
    insert_feedback(
        namespace,
        product_name,
        doc_id,
        chunk_id,
        permalink,
        json.dumps(corrections),
        note,
        created_at,
    )
    for field, value in corrections.items():
        if value is None:
            continue
        upsert_override(
            namespace,
            product_name,
            doc_id,
            chunk_id,
            field,
            json.dumps(value),
            created_at,
        )

    payload = {
        "doc_id": doc_id,
        "chunk_id": chunk_id,
        "permalink": permalink,
        "corrections": corrections,
        "note": note,
        "created_at": created_at,
    }
    path = _feedback_jsonl(namespace, product_name)
    with open(path, "a", encoding="utf-8") as f:
        f.write(f"{json.dumps(payload, ensure_ascii=False)}\n")

    text = f"{note or ''} | corrected labels: {json.dumps(corrections)}"
    vectors = embed_texts([text])
    store = FaissVectorStore(_feedback_dir(namespace, product_name), dim=len(vectors[0]))
    store.add([f"{doc_id}::{chunk_id or 'doc'}::{created_at}"], vectors)


def _jaccard(a: str, b: str) -> float:
    set_a = set(simple_tokenize(a))
    set_b = set(simple_tokenize(b))
    if not set_a or not set_b:
        return 0.0
    return len(set_a & set_b) / len(set_a | set_b)


def get_fewshot_feedback(namespace: str, product_name: str, query: str) -> List[Dict[str, Any]]:
    path = _feedback_jsonl(namespace, product_name)
    if not os.path.exists(path):
        return []
    with open(path, "r", encoding="utf-8") as f:
        lines = f.readlines()[-200:]
    entries = [json.loads(line) for line in lines if line.strip()]
    if not entries:
        return []

    try:
        store = FaissVectorStore(_feedback_dir(namespace, product_name))
        qvec = embed_texts([query])[0]
        results = store.search(qvec, top_k=3)
        ids = [rid for rid, _ in results]
        chosen = []
        for entry in entries:
            entry_id = f"{entry['doc_id']}::{entry.get('chunk_id') or 'doc'}::{entry['created_at']}"
            if entry_id in ids:
                chosen.append(entry)
        return chosen[:3]
    except Exception:
        scored = [(entry, _jaccard(query, json.dumps(entry))) for entry in entries]
        scored.sort(key=lambda x: x[1], reverse=True)
        return [item for item, _ in scored[:3]]


def feedback_stats_summary(namespace: str, product_name: str) -> Dict[str, Any]:
    stats = feedback_stats(namespace, product_name)
    return {
        "status": "ok",
        "total_feedback": stats.get("total", 0),
        "corrections_by_field": stats.get("corrections_by_field", {}),
        "spam_rate_delta": 0.0,
        "top_corrected_aspects": [],
    }
