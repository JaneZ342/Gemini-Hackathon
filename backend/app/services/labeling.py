import re
from typing import Dict, List, Tuple

from app.services.utils import simple_tokenize


ASPECT_KEYWORDS = {
    "pricing": ["price", "pricing", "expensive", "cheaper", "cost", "billing", "subscription"],
    "support": ["support", "ticket", "helpdesk", "sla", "response time", "customer service"],
    "features": ["feature", "capability", "workflow", "functionality"],
    "onboarding": ["onboarding", "setup", "implementation", "training", "documentation"],
    "reliability": ["bug", "crash", "down", "outage", "broken", "unreliable", "uptime"],
    "reporting": ["reporting", "dashboard", "analytics", "metrics", "report"],
    "integrations": ["integration", "integrate", "api", "webhook", "connect"],
    "performance": ["latency", "slow", "performance", "speed", "fast"],
    "security": ["security", "compliance", "soc2", "gdpr", "hipaa", "permission"],
    "ux": ["ui", "ux", "interface", "design", "usability", "clunky", "intuitive"],
}

SENTIMENT_POS = [
    "love", "great", "excellent", "amazing", "solid", "happy", "works well", "fast", "reliable",
    "awesome", "good", "fantastic", "perfect", "favorite", "best", "smooth", "easy", "clean",
    "helpful", "game changer", "impressive", "quality", "worth it"
]
SENTIMENT_NEG = [
    "hate", "bad", "terrible", "awful", "buggy", "slow", "down", "expensive", "frustrating",
    "annoying", "broken", "worst", "garbage", "useless", "clunky", "hard to use", "confusing",
    "disappointed", "fail", "mess", "sucks", "horrible", "waste", "avoid"
]

MANIPULATION_PATTERNS = [
    r"\btry now\b",
    r"\buse my code\b",
    r"\bclick here\b",
    r"\bfree trial\b",
    r"\bbest ever\b",
    r"\bworst ever\b",
    r"\bguaranteed\b",
    r"\b100% sure\b",
]

USER_TYPE_PATTERNS = {
    "current_customer": [r"\bwe use\b", r"\busing now\b", r"\bwe've been using\b"],
    "former_customer": [r"\bused to\b", r"\bstopped using\b", r"\bno longer use\b"],
    "evaluating": [r"\blooking at\b", r"\bconsidering\b", r"\bevaluating\b", r"\btrial\b"],
    "competitor_user": [r"\bwe use (their|that) competitor\b", r"\busing competitor\b"],
    "industry_peer": [r"\bin our industry\b", r"\bpeer company\b"],
    "employee": [r"\bi work at\b", r"\bwe built\b", r"\bfrom the team\b"],
}

USAGE_STATUS_PATTERNS = {
    "using_now": [r"\busing now\b", r"\bwe use\b", r"\bcurrently using\b"],
    "used_before": [r"\bused to\b", r"\bpreviously used\b"],
    "trialing": [r"\btrial\b", r"\bpilot\b"],
    "considering": [r"\bconsidering\b", r"\blooking at\b"],
    "not_using": [r"\bnot using\b", r"\bnever used\b"],
}


def label_aspects(text: str) -> List[str]:
    lower = text.lower()
    aspects = []
    for aspect, keywords in ASPECT_KEYWORDS.items():
        if any(keyword in lower for keyword in keywords):
            aspects.append(aspect)
    return aspects or ["other"]


def label_sentiment(text: str) -> Tuple[str, float]:
    lower = text.lower()
    score = 0.0
    
    # Simple negation check
    def is_negated(word_idx: int, words: List[str]) -> bool:
        if word_idx > 0 and words[word_idx - 1] in ["not", "no", "never", "don't", "cant", "cannot", "won't"]:
            return True
        if word_idx > 1 and words[word_idx - 2] in ["not", "no", "never"]:
            return True
        return False

    words = simple_tokenize(lower)
    
    for i, word in enumerate(words):
        if word in SENTIMENT_POS:
            if is_negated(i, words):
                score -= 0.3  # "not good" -> negative
            else:
                score += 0.4
        elif word in SENTIMENT_NEG:
            if is_negated(i, words):
                score += 0.3  # "not bad" -> positive-ish
            else:
                score -= 0.4

    if abs(score) <= 0.15:
        return "neutral", score
    if score > 0.15:
        return "positive", min(score, 1.0)
    return "negative", max(score, -1.0)


def infer_user_group(text: str) -> Tuple[str, str, float, List[str]]:
    lower = text.lower()
    signals: List[str] = []
    user_type = "unknown"
    usage_status = "unclear"
    confidence = 0.0

    for key, patterns in USER_TYPE_PATTERNS.items():
        if any(re.search(pat, lower) for pat in patterns):
            user_type = key
            signals.append(key)
            confidence = 0.85 if key in ["current_customer", "former_customer"] else 0.65
            break

    for key, patterns in USAGE_STATUS_PATTERNS.items():
        if any(re.search(pat, lower) for pat in patterns):
            usage_status = key
            if confidence < 0.6:
                confidence = 0.6
            signals.append(key)
            break

    if not signals:
        confidence = 0.1

    return user_type, usage_status, confidence, signals


def manipulation_score(text: str) -> float:
    lower = text.lower()
    hits = 0
    for pattern in MANIPULATION_PATTERNS:
        if re.search(pattern, lower):
            hits += 1
    tokens = simple_tokenize(text)
    exclamations = text.count("!")
    score = min(1.0, 0.1 * hits + 0.05 * exclamations + (0.1 if len(tokens) < 8 else 0.0))
    return score


def specificity_score(text: str) -> float:
    tokens = simple_tokenize(text)
    details = sum(1 for token in tokens if any(char.isdigit() for char in token))
    detail_phrases = ["we used", "we deployed", "in production", "for months", "for weeks"]
    phrase_hits = sum(1 for phrase in detail_phrases if phrase in text.lower())
    raw = min(1.0, 0.15 * details + 0.2 * phrase_hits)
    return raw


def review_quality(text: str) -> str:
    tokens = simple_tokenize(text)
    detail_count = sum(1 for token in tokens if any(char.isdigit() for char in token))
    if detail_count >= 2:
        return "high"
    if detail_count == 1:
        return "medium"
    return "low"
