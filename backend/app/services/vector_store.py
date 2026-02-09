import json
import os
from typing import List, Tuple

import numpy as np

try:
    import faiss  # type: ignore
except Exception:
    faiss = None


def _l2_normalize(mat: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms


class _FaissVectorStore:
    def __init__(self, index_dir: str, dim: int = 384):
        self.index_dir = index_dir
        self.index_path = os.path.join(index_dir, "faiss.index")
        self.meta_path = os.path.join(index_dir, "meta.json")
        self.dim = dim
        self.index = None
        self.chunk_ids: List[str] = []
        self._load()

    def _load(self) -> None:
        os.makedirs(self.index_dir, exist_ok=True)
        if os.path.exists(self.index_path):
            self.index = faiss.read_index(self.index_path)
        else:
            self.index = faiss.IndexFlatIP(self.dim)
        if os.path.exists(self.meta_path):
            with open(self.meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
                self.chunk_ids = meta.get("chunk_ids", [])
        else:
            self.chunk_ids = []

    def _persist(self) -> None:
        faiss.write_index(self.index, self.index_path)
        with open(self.meta_path, "w", encoding="utf-8") as f:
            json.dump({"chunk_ids": self.chunk_ids}, f, indent=2)

    def add(self, chunk_ids: List[str], vectors: List[List[float]]) -> int:
        if not chunk_ids:
            return 0
        vecs = np.array(vectors, dtype="float32")
        faiss.normalize_L2(vecs)
        self.index.add(vecs)
        self.chunk_ids.extend(chunk_ids)
        self._persist()
        return len(chunk_ids)

    def search(self, query_vector: List[float], top_k: int) -> List[Tuple[str, float]]:
        if self.index.ntotal == 0:
            return []
        vec = np.array([query_vector], dtype="float32")
        faiss.normalize_L2(vec)
        scores, idxs = self.index.search(vec, top_k)
        results: List[Tuple[str, float]] = []
        for score, idx in zip(scores[0], idxs[0]):
            if idx < 0 or idx >= len(self.chunk_ids):
                continue
            results.append((self.chunk_ids[idx], float(score)))
        return results


class _NumpyVectorStore:
    def __init__(self, index_dir: str, dim: int = 384):
        self.index_dir = index_dir
        self.vectors_path = os.path.join(index_dir, "vectors.npy")
        self.meta_path = os.path.join(index_dir, "meta.json")
        self.dim = dim
        self.vectors = np.empty((0, dim), dtype="float32")
        self.chunk_ids: List[str] = []
        self._load()

    def _load(self) -> None:
        os.makedirs(self.index_dir, exist_ok=True)
        if os.path.exists(self.vectors_path):
            loaded = np.load(self.vectors_path)
            if loaded.ndim == 1:
                loaded = loaded.reshape(1, -1)
            self.vectors = loaded.astype("float32")
        if os.path.exists(self.meta_path):
            with open(self.meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
                self.chunk_ids = meta.get("chunk_ids", [])

    def _persist(self) -> None:
        np.save(self.vectors_path, self.vectors)
        with open(self.meta_path, "w", encoding="utf-8") as f:
            json.dump({"chunk_ids": self.chunk_ids}, f, indent=2)

    def add(self, chunk_ids: List[str], vectors: List[List[float]]) -> int:
        if not chunk_ids:
            return 0
        vecs = np.array(vectors, dtype="float32")
        vecs = _l2_normalize(vecs)
        if self.vectors.size == 0:
            self.vectors = vecs
        else:
            self.vectors = np.vstack([self.vectors, vecs])
        self.chunk_ids.extend(chunk_ids)
        self._persist()
        return len(chunk_ids)

    def search(self, query_vector: List[float], top_k: int) -> List[Tuple[str, float]]:
        if not self.chunk_ids or self.vectors.size == 0:
            return []
        vec = np.array(query_vector, dtype="float32").reshape(1, -1)
        vec = _l2_normalize(vec)
        scores = (self.vectors @ vec.T).flatten()
        if scores.size == 0:
            return []
        k = min(top_k, scores.size)
        idxs = np.argpartition(-scores, k - 1)[:k]
        idxs = idxs[np.argsort(-scores[idxs])]
        results: List[Tuple[str, float]] = []
        for idx in idxs:
            if idx < 0 or idx >= len(self.chunk_ids):
                continue
            results.append((self.chunk_ids[idx], float(scores[idx])))
        return results


FaissVectorStore = _FaissVectorStore if faiss is not None else _NumpyVectorStore
