"""Ball-detection scoring (numpy only). Truth and predictions are normalised 0..1 points: {frame, x, y}.

Truth per clip: {"points": [{frame, x, y}], "apex": {frame, x, y}, "landing": {frame, x, y}}. Labelled once per clip,
in flight only. `tol` is the hit radius as a fraction of frame width.
"""
from __future__ import annotations

import math


def _dist(a: dict, b: dict) -> float:
    return math.hypot(a["x"] - b["x"], a["y"] - b["y"])


def score_clip(path: list[dict], truth: dict, tol: float = 0.02) -> dict:
    """path: output of ball_math.postprocess (may be empty). Returns per-clip metrics."""
    pts = truth["points"]
    by_frame = {p["frame"]: p for p in path}
    hits = 0
    for t in pts:
        # Nearest predicted frame within 2 frames: the post-processed path is smoothed and sampled.
        near = [by_frame[f] for f in range(t["frame"] - 2, t["frame"] + 3) if f in by_frame]
        if near and min(_dist(t, p) for p in near) <= tol:
            hits += 1
    apex = next((p for p in path if p.get("is_apex")), None)
    landing = next((p for p in path if p.get("is_landing")), None)
    return {
        "usable": bool(path),
        "recall": hits / len(pts) if pts else 0.0,
        "apex_err": _dist(apex, truth["apex"]) if apex and truth.get("apex") else None,
        "landing_err": _dist(landing, truth["landing"]) if landing and truth.get("landing") else None,
    }


def summarise(results: list[dict], min_recall: float = 0.6) -> dict:
    """Clip is a success when an arc exists and recall >= min_recall. Targets from issue 055: 80% success."""
    n = len(results)
    if n == 0:
        return {"clips": 0, "detected_pct": 0.0, "success_pct": 0.0, "mean_recall": 0.0, "median_apex_err": None, "median_landing_err": None}

    def med(key: str):
        v = sorted(r[key] for r in results if r.get(key) is not None)
        return v[len(v) // 2] if v else None

    return {
        "clips": n,
        "detected_pct": round(100 * sum(r["usable"] for r in results) / n, 1),
        "success_pct": round(100 * sum(r["usable"] and r["recall"] >= min_recall for r in results) / n, 1),
        "mean_recall": round(sum(r["recall"] for r in results) / n, 3),
        "median_apex_err": med("apex_err"),
        "median_landing_err": med("landing_err"),
    }
