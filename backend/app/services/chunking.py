from typing import List, Dict


def chunk_text(text: str, chunk_size_chars: int = 1200, overlap_chars: int = 200) -> List[str]:
    if not text:
        return []
    chunks = []
    start = 0
    while start < len(text):
        end = min(len(text), start + chunk_size_chars)
        chunk = text[start:end]
        chunks.append(chunk.strip())
        if end == len(text):
            break
        start = max(0, end - overlap_chars)
    return [c for c in chunks if c]


def build_chunks(doc: Dict[str, str], chunk_size_chars: int = 1200, overlap_chars: int = 200) -> List[Dict[str, str]]:
    text = doc.get("raw_text", "") or ""
    pieces = chunk_text(text, chunk_size_chars=chunk_size_chars, overlap_chars=overlap_chars)
    rows = []
    for idx, piece in enumerate(pieces):
        chunk_id = f"{doc['doc_id']}::chunk_{idx}"
        rows.append(
            {
                "chunk_id": chunk_id,
                "doc_id": doc["doc_id"],
                "chunk_index": idx,
                "text": piece,
                "created_at": doc.get("created_at"),
                "subreddit": doc.get("subreddit"),
                "permalink": doc.get("permalink"),
                "parent_post_permalink": doc.get("parent_post_permalink"),
                "query": doc.get("query"),
                "source": doc.get("source"),
                "namespace": doc.get("namespace"),
                "product_name": doc.get("product_name"),
            }
        )
    return rows
