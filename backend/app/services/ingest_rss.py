import os
import random
import time
from datetime import datetime, timezone
from typing import Dict, List, Tuple

import feedparser
import requests
from dateutil import parser as dateparser

from app.config import DATA_DIR
from app.services.utils import now_iso, parse_time_range, sha256_text, write_json, read_json

USER_AGENT = "RedditInsightsHackathon/0.1 (contact: demo@hackathon.local)"
# Reduce limits significantly to prevent 429 quota exhaustion on Free Tier
MAX_POSTS_TO_ENRICH = 10
MAX_COMMENTS_PER_POST = 20


def _rss_time_param(time_range: str) -> str:
    if time_range == "24h":
        return "day"
    if time_range == "7d":
        return "week"
    return "month"


def _build_rss_urls(query: str, subreddits: List[str], time_range: str) -> List[str]:
    t_param = _rss_time_param(time_range)
    urls = []
    limit = 100  # Request more items from Reddit
    if "all" in [s.lower() for s in subreddits]:
        urls.append(f"https://www.reddit.com/search.rss?q={query}&sort=new&t={t_param}&limit={limit}")
    else:
        for sub in subreddits:
            urls.append(
                f"https://www.reddit.com/r/{sub}/search.rss?q={query}&restrict_sr=1&sort=new&t={t_param}&limit={limit}"
            )
    return urls


def _parse_datetime(entry: Dict) -> datetime:
    raw = entry.get("published") or entry.get("updated") or ""
    try:
        return dateparser.parse(raw).astimezone(timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)


def _strip_html(text: str) -> str:
    # Basic strip
    text = (
        text.replace("<br/>", "\n")
        .replace("<br />", "\n")
        .replace("<p>", "")
        .replace("</p>", "")
    )
    # Aggressive strip for other tags
    import re
    clean = re.compile('<.*?>')
    text = re.sub(clean, '', text)
    # Unescape entities
    import html
    text = html.unescape(text)
    return text


def _normalize_entry(entry: Dict, query: str, namespace: str, product_name: str) -> Dict:
    doc_id = entry.get("id") or entry.get("link")
    title = entry.get("title", "")
    summary = entry.get("summary", "")
    body_text = _strip_html(summary)
    created_dt = _parse_datetime(entry)
    subreddit = entry.get("subreddit", "unknown")
    link = entry.get("link", "")
    if subreddit == "unknown" and "/r/" in link:
        try:
            subreddit = link.split("/r/")[1].split("/")[0]
        except Exception:
            subreddit = "unknown"
    return {
        "doc_id": doc_id,
        "source": "reddit_rss",
        "query": query,
        "subreddit": subreddit,
        "title": title,
        "body_text": body_text,
        "created_at": created_dt.isoformat(),
        "permalink": link,
        "raw_text": f"{title}\n{body_text}".strip(),
        "namespace": namespace,
        "product_name": product_name,
        "parent_post_permalink": None,
    }


def _fetch_feed(url: str) -> feedparser.FeedParserDict:
    headers = {"User-Agent": USER_AGENT}
    response = requests.get(url, headers=headers, timeout=15)
    response.raise_for_status()
    return feedparser.parse(response.text)


def _comment_cache_path(permalink: str) -> str:
    base = os.path.join(DATA_DIR, "cache", "comment_rss")
    return os.path.join(base, f"{sha256_text(permalink)}.json")


def _fetch_comment_rss(post_permalink: str) -> List[Dict]:
    cache_path = _comment_cache_path(post_permalink)
    cached = read_json(cache_path, default=None)
    if cached:
        expires = cached.get("expires_at")
        if expires:
            try:
                if dateparser.parse(expires) > datetime.now(timezone.utc):
                    return cached.get("items", [])
            except Exception:
                pass

    url = post_permalink.rstrip("/") + "/.rss"
    headers = {"User-Agent": USER_AGENT}
    try:
        response = requests.get(url, headers=headers, timeout=15)
        response.raise_for_status()
        parsed = feedparser.parse(response.text)
        items = []
        for entry in parsed.entries[:MAX_COMMENTS_PER_POST]:
            comment_id = entry.get("id") or entry.get("link")
            summary = entry.get("summary", "")
            body_text = _strip_html(summary)
            created_dt = _parse_datetime(entry)
            subreddit = entry.get("subreddit", "unknown")
            if subreddit == "unknown" and "/r/" in post_permalink:
                try:
                    subreddit = post_permalink.split("/r/")[1].split("/")[0]
                except Exception:
                    subreddit = "unknown"
            items.append(
                {
                    "doc_id": comment_id,
                    "source": "reddit_comment_rss",
                    "subreddit": subreddit,
                    "title": "",
                    "body_text": body_text,
                    "created_at": created_dt.isoformat(),
                    "permalink": entry.get("link"),
                    "raw_text": body_text.strip(),
                    "parent_post_permalink": post_permalink,
                }
            )
        payload = {
            "expires_at": (datetime.now(timezone.utc) + parse_time_range("24h")).isoformat(),
            "items": items,
        }
        write_json(cache_path, payload)
        return items
    except Exception:
        return []


def ingest_rss(
    namespace: str,
    product_name: str,
    competitor_names: List[str],
    time_range: str,
    subreddits: List[str],
    max_items: int,
) -> Tuple[List[Dict], List[Dict]]:
    queries = [product_name] + competitor_names
    all_docs: List[Dict] = []
    comment_docs: List[Dict] = []
    time_window = parse_time_range(time_range)
    min_dt = datetime.now(timezone.utc) - time_window

    for query in queries:
        urls = _build_rss_urls(query, subreddits, time_range)
        for url in urls:
            try:
                feed = _fetch_feed(url)
            except Exception:
                continue
            for entry in feed.entries[:max_items]:
                created_dt = _parse_datetime(entry)
                if created_dt < min_dt:
                    continue
                doc = _normalize_entry(entry, query, namespace, product_name)
                all_docs.append(doc)
            time.sleep(random.uniform(0.5, 1.0))

    all_docs.sort(key=lambda d: d.get("created_at", ""), reverse=True)
    recent_posts = [doc for doc in all_docs if doc.get("source") == "reddit_rss"][:MAX_POSTS_TO_ENRICH]
    for post in recent_posts:
        comments = _fetch_comment_rss(post.get("permalink"))
        for comment in comments:
            # Strict Relevance Filter:
            # Only keep comments that explicitly mention the product name (case-insensitive).
            # This dramatically reduces noise from "off-topic" sub-threads.
            if product_name.lower() not in comment["body_text"].lower():
                continue
            
            comment["query"] = post.get("query")
            comment["namespace"] = namespace
            comment["product_name"] = product_name
            comment_docs.append(comment)
        time.sleep(random.uniform(0.2, 0.5))

    return all_docs, comment_docs
