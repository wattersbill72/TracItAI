"""Chooses which ball-detector weights to load (pure; no ultralytics import).

Fine-tuned golf weights live on a Modal Volume mounted at WEIGHTS_DIR: `golf_ball.pt` plus `golf_ball.version`
(first line: version label, second line: sha256 of the .pt). When absent, fall back to stock COCO `yolov8n.pt`.
"""
from __future__ import annotations

import hashlib
import os

WEIGHTS_DIR = "/weights"
GOLF_FILE = "golf_ball.pt"
COCO_WEIGHTS = "yolov8n.pt"
COCO_SPORTS_BALL = [32]


def resolve_weights(weights_dir: str = WEIGHTS_DIR) -> dict:
    """Returns {weights, classes, source, version}. `classes` is the ultralytics class filter (None = all)."""
    pt = os.path.join(weights_dir, GOLF_FILE)
    ver = os.path.join(weights_dir, "golf_ball.version")
    if os.path.isfile(pt) and os.path.isfile(ver):
        lines = open(ver).read().split()
        label, want = (lines + ["", ""])[:2]
        got = hashlib.sha256(open(pt, "rb").read()).hexdigest()
        if want and got != want:
            raise RuntimeError(f"golf_ball.pt hash {got[:12]} does not match pinned {want[:12]}")
        return {"weights": pt, "classes": None, "source": "golf", "version": label or got[:12]}
    return {"weights": COCO_WEIGHTS, "classes": COCO_SPORTS_BALL, "source": "coco", "version": "yolov8n-coco"}
