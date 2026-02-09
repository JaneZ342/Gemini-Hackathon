import os
import sqlite3
from typing import Any, Dict, Iterable, List, Optional, Tuple

from app.config import DATA_DIR


def get_db_path() -> str:
    return os.path.join(DATA_DIR, "app.db")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS documents (
            doc_id TEXT PRIMARY KEY,
            permalink TEXT,
            source TEXT,
            query TEXT,
            subreddit TEXT,
            title TEXT,
            body_text TEXT,
            created_at TEXT,
            raw_text TEXT,
            parent_post_permalink TEXT,
            namespace TEXT,
            product_name TEXT
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS chunks (
            chunk_id TEXT PRIMARY KEY,
            doc_id TEXT,
            chunk_index INTEGER,
            text TEXT,
            created_at TEXT,
            subreddit TEXT,
            permalink TEXT,
            parent_post_permalink TEXT,
            query TEXT,
            source TEXT,
            namespace TEXT,
            product_name TEXT,
            embedded INTEGER DEFAULT 0,
            sentiment_label TEXT,
            sentiment_score REAL,
            aspect_tags TEXT,
            credibility_score REAL,
            user_type TEXT,
            relevance INTEGER DEFAULT 1
        )
        """
    )
    # Migration for existing tables
    try:
        cur.execute("ALTER TABLE chunks ADD COLUMN sentiment_label TEXT")
        cur.execute("ALTER TABLE chunks ADD COLUMN sentiment_score REAL")
        cur.execute("ALTER TABLE chunks ADD COLUMN aspect_tags TEXT")
        cur.execute("ALTER TABLE chunks ADD COLUMN credibility_score REAL")
        cur.execute("ALTER TABLE chunks ADD COLUMN user_type TEXT")
        cur.execute("ALTER TABLE chunks ADD COLUMN relevance INTEGER DEFAULT 1")
    except Exception:
        pass  # Columns likely exist
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            namespace TEXT,
            product_name TEXT,
            doc_id TEXT,
            chunk_id TEXT,
            permalink TEXT,
            corrections_json TEXT,
            note TEXT,
            created_at TEXT
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS overrides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            namespace TEXT,
            product_name TEXT,
            doc_id TEXT,
            chunk_id TEXT,
            field TEXT,
            value_json TEXT,
            created_at TEXT
        )
        """
    )
    conn.commit()
    conn.close()


def upsert_documents(rows: Iterable[Dict[str, Any]]) -> Tuple[int, int]:
    conn = get_conn()
    cur = conn.cursor()
    ingested = 0
    new_docs = 0
    for row in rows:
        ingested += 1
        doc_id = row["doc_id"]
        existing = cur.execute(
            "SELECT doc_id FROM documents WHERE doc_id = ?",
            (doc_id,),
        ).fetchone()
        if existing:
            continue
        cur.execute(
            """
            INSERT INTO documents (
                doc_id, permalink, source, query, subreddit, title, body_text,
                created_at, raw_text, parent_post_permalink, namespace, product_name
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                row.get("doc_id"),
                row.get("permalink"),
                row.get("source"),
                row.get("query"),
                row.get("subreddit"),
                row.get("title"),
                row.get("body_text"),
                row.get("created_at"),
                row.get("raw_text"),
                row.get("parent_post_permalink"),
                row.get("namespace"),
                row.get("product_name"),
            ),
        )
        new_docs += 1
    conn.commit()
    conn.close()
    return ingested, new_docs


def insert_chunks(rows: Iterable[Dict[str, Any]]) -> int:
    conn = get_conn()
    cur = conn.cursor()
    inserted = 0
    for row in rows:
        chunk_id = row["chunk_id"]
        existing = cur.execute(
            "SELECT chunk_id FROM chunks WHERE chunk_id = ?",
            (chunk_id,),
        ).fetchone()
        if existing:
            continue
        cur.execute(
            """
            INSERT INTO chunks (
                chunk_id, doc_id, chunk_index, text, created_at, subreddit, permalink,
                parent_post_permalink, query, source, namespace, product_name, embedded,
                sentiment_label, sentiment_score, aspect_tags, credibility_score, user_type, relevance
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                row.get("chunk_id"),
                row.get("doc_id"),
                row.get("chunk_index"),
                row.get("text"),
                row.get("created_at"),
                row.get("subreddit"),
                row.get("permalink"),
                row.get("parent_post_permalink"),
                row.get("query"),
                row.get("source"),
                row.get("namespace"),
                row.get("product_name"),
                0,
                row.get("sentiment_label"),
                row.get("sentiment_score"),
                row.get("aspect_tags"),
                row.get("credibility_score"),
                row.get("user_type"),
                row.get("relevance", 1),
            ),
        )
        inserted += 1
    conn.commit()
    conn.close()
    return inserted


def fetch_unembedded_chunks(namespace: str, product_name: str) -> List[Dict[str, Any]]:
    conn = get_conn()
    cur = conn.cursor()
    rows = cur.execute(
        """
        SELECT * FROM chunks
        WHERE embedded = 0 AND namespace = ? AND product_name = ?
        """,
        (namespace, product_name),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def mark_chunks_embedded(chunk_ids: List[str]) -> None:
    if not chunk_ids:
        return
    conn = get_conn()
    cur = conn.cursor()
    cur.executemany(
        "UPDATE chunks SET embedded = 1 WHERE chunk_id = ?",
        [(cid,) for cid in chunk_ids],
    )
    conn.commit()
    conn.close()


def fetch_chunks_by_ids(chunk_ids: List[str]) -> List[Dict[str, Any]]:
    if not chunk_ids:
        return []
    conn = get_conn()
    cur = conn.cursor()
    placeholders = ",".join(["?"] * len(chunk_ids))
    rows = cur.execute(
        f"SELECT * FROM chunks WHERE chunk_id IN ({placeholders})",
        chunk_ids,
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def fetch_chunks_by_namespace(namespace: str, product_name: str) -> List[Dict[str, Any]]:
    conn = get_conn()
    cur = conn.cursor()
    rows = cur.execute(
        """
        SELECT * FROM chunks WHERE namespace = ? AND product_name = ?
        """,
        (namespace, product_name),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def insert_feedback(
    namespace: str,
    product_name: str,
    doc_id: str,
    chunk_id: Optional[str],
    permalink: str,
    corrections_json: str,
    note: Optional[str],
    created_at: str,
) -> None:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO feedback (
            namespace, product_name, doc_id, chunk_id, permalink,
            corrections_json, note, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            namespace,
            product_name,
            doc_id,
            chunk_id,
            permalink,
            corrections_json,
            note,
            created_at,
        ),
    )
    conn.commit()
    conn.close()


def upsert_override(
    namespace: str,
    product_name: str,
    doc_id: str,
    chunk_id: Optional[str],
    field: str,
    value_json: str,
    created_at: str,
) -> None:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO overrides (
            namespace, product_name, doc_id, chunk_id, field, value_json, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            namespace,
            product_name,
            doc_id,
            chunk_id,
            field,
            value_json,
            created_at,
        ),
    )
    conn.commit()
    conn.close()


def fetch_overrides(namespace: str, product_name: str) -> List[Dict[str, Any]]:
    conn = get_conn()
    cur = conn.cursor()
    rows = cur.execute(
        """
        SELECT * FROM overrides WHERE namespace = ? AND product_name = ?
        """,
        (namespace, product_name),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def feedback_stats(namespace: str, product_name: str) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    total = cur.execute(
        """
        SELECT COUNT(*) as cnt FROM feedback
        WHERE namespace = ? AND product_name = ?
        """,
        (namespace, product_name),
    ).fetchone()["cnt"]
    rows = cur.execute(
        """
        SELECT field, COUNT(*) as cnt FROM overrides
        WHERE namespace = ? AND product_name = ?
        GROUP BY field
        """,
        (namespace, product_name),
    ).fetchall()
    corrections_by_field = {row["field"]: row["cnt"] for row in rows}
    conn.close()
    return {"total": total, "corrections_by_field": corrections_by_field}
