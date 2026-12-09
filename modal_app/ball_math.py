"""Pure ball-flight post-processing (numpy only)."""
from __future__ import annotations

import numpy as np


def postprocess(raw: list[dict], fps: float) -> list[dict]:
    """raw: [{frame, x, y, confidence}] for frames where something was detected (any order).
    Removes outliers, smooths, flags apex and landing. Returns [] when there is no usable trajectory."""
    pts = sorted((p for p in raw if p.get("confidence", 0) > 0), key=lambda p: p["frame"])
    if len(pts) < 5:
        return []
    f = np.array([p["frame"] for p in pts], dtype=float)
    x = np.array([p["x"] for p in pts], dtype=float)
    y = np.array([p["y"] for p in pts], dtype=float)
    c = np.array([p["confidence"] for p in pts], dtype=float)

    # Outliers: points far from a running median of their neighbours.
    keep = np.ones(len(pts), dtype=bool)
    for i in range(len(pts)):
        lo, hi = max(0, i - 3), min(len(pts), i + 4)
        mx, my = np.median(x[lo:hi]), np.median(y[lo:hi])
        if np.hypot(x[i] - mx, y[i] - my) > 0.12:
            keep[i] = False
    f, x, y, c = f[keep], x[keep], y[keep], c[keep]
    if len(f) < 5:
        return []

    k = 2
    def smooth(v: np.ndarray) -> np.ndarray:
        return np.convolve(np.pad(v, k, mode="edge"), np.ones(2 * k + 1) / (2 * k + 1), mode="valid")
    xs, ys = smooth(x), smooth(y)
    apex = int(np.argmin(ys))
    out = [
        {"frame": int(f[i]), "timestamp_ms": round(float(f[i]) / fps * 1000, 1), "x": round(float(xs[i]), 4), "y": round(float(ys[i]), 4),
         "confidence": round(float(c[i]), 3), "is_apex": i == apex, "is_landing": i == len(f) - 1}
        for i in range(len(f))
    ]
    return out


def curve_direction(path: list[dict], threshold: float = 0.02) -> str | None:
    """'draw' / 'fade' / 'straight' for a right-handed golfer filmed down the line (left in the image is left of target).
    Compares the landing x with the straight-line extension of the launch segment."""
    if len(path) < 8:
        return None
    n = max(3, len(path) // 4)
    first = path[:n]
    t = np.array([p["frame"] for p in first], dtype=float)
    xs = np.array([p["x"] for p in first])
    if np.ptp(t) < 1:
        return None
    slope = np.polyfit(t, xs, 1)  # horizontal drift per frame early in flight
    end = path[-1]
    dev = float(end["x"] - np.polyval(slope, end["frame"]))
    if abs(dev) <= threshold:
        return "straight"
    return "draw" if dev < 0 else "fade"
