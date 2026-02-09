import hashlib
from typing import List

import numpy as np

from app.config import EMBEDDING_PROVIDER, EMBEDDING_API_KEY


def _hash_embedding(text: str, dim: int = 384) -> List[float]:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    seed = int.from_bytes(digest[:4], "little")
    rng = np.random.default_rng(seed)
    vec = rng.normal(0, 1, dim).astype("float32")
    vec /= np.linalg.norm(vec) + 1e-8
    return vec.tolist()


def embed_texts(texts: List[str]) -> List[List[float]]:
    if EMBEDDING_PROVIDER == "openai" and EMBEDDING_API_KEY:
        try:
            from openai import OpenAI

            client = OpenAI(api_key=EMBEDDING_API_KEY)
            resp = client.embeddings.create(
                model="text-embedding-3-small",
                input=texts,
            )
            return [item.embedding for item in resp.data]
        except Exception:
            return [_hash_embedding(text) for text in texts]

    if EMBEDDING_PROVIDER == "gemini" and EMBEDDING_API_KEY:
        try:
            import google.generativeai as genai
            import time

            genai.configure(api_key=EMBEDDING_API_KEY)
            embeddings = []
            
            # Batching to reduce request count (RPM)
            # Gemini typical limit is 100 per call, let's be safe with 50
            batch_size = 50
            
            for i in range(0, len(texts), batch_size):
                batch = texts[i : i + batch_size]
                try:
                    # Rate limit guard: sleep 3s between batches to stay under 15 RPM
                    if i > 0:
                        time.sleep(3.0)
                    
                    # embed_content with list input works as batching
                    resp = genai.embed_content(
                        model="models/text-embedding-004",
                        content=batch,
                        task_type="retrieval_document"
                    )
                    # Response should contain 'embedding' list of lists
                    batch_embs = resp.get("embedding", [])
                    if not batch_embs:
                        # Fallback for some SDK versions
                        batch_embs = resp.get("embeddings", [])
                    
                    # If valid, extend
                    if batch_embs:
                        embeddings.extend(batch_embs)
                    else:
                        # Unexpected format, fallback to hash for this batch
                        print(f"Gemini batch embedding returned empty: {resp.keys()}")
                        embeddings.extend([_hash_embedding(t) for t in batch])
                        
                except Exception as e:
                    print(f"Gemini batch embedding failed: {e}")
                    # Fallback for this batch so indices stay aligned
                    embeddings.extend([_hash_embedding(t) for t in batch])
            
            return embeddings
        except Exception as e:
            print(f"Gemini embedding setup failed: {e}")
            return [_hash_embedding(text) for text in texts]

    return [_hash_embedding(text) for text in texts]
