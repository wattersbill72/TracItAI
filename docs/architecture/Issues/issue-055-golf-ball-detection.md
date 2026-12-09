# Issue 055 — Golf-Specific Ball Detection Model

**Phase:** 8 — CV Processing (follow-up to #040)
**Labels:** `cv`, `enhancement`
**Depends on:** Issues 040, 041
**Branch:** `feature/issue-055-golf-ball-detection`

---

## Objective

Replace stock COCO `yolov8n.pt` (class 32 "sports ball") in `modal_app/process_clip.py` with a model that reliably detects a golf ball in flight. Ball-flight tracing is the core visual deliverable; COCO weights miss small, fast, low-contrast balls, as noted in the module docstring.

---

## Problem

`track_ball()` runs `YOLO("yolov8n.pt")` with `conf=0.1, classes=[32]`. A golf ball in flight is a few pixels wide, motion-blurred, and often against sky. Expect low recall, broken tracks, and arcs that fail the confidence gate or render wrong. No accuracy has been measured; the existing tests cover `ball_math` post-processing only.

---

## Acceptance Criteria

- [ ] Labelled evaluation set: at least 150 DTL clips or 2,000 frames covering sky, tree-line and dark backgrounds, driver through wedge, GoPro 60 fps
- [ ] Baseline metrics recorded for current COCO model: per-clip ball detected (Y/N), frame recall, apex and landing error in pixels
- [ ] Fine-tuned weights (YOLOv8n or equivalent) trained on golf-ball frames; training script and dataset manifest committed under `modal_app/training/`
- [ ] Weights stored in a Modal Volume or Vercel Blob and pinned by version/hash; no large binaries in git; source and licence documented in code comments (ultralytics is AGPL-3.0)
- [ ] `track_ball()` loads the pinned weights; `classes=[32]` filter replaced with the new single class
- [ ] Target: ball detected with usable arc on at least 80% of clean DTL clips and frame recall at least 60% in flight (confirm thresholds with owner after baseline)
- [ ] Failure path unchanged: no detection returns `confidence: 0` and the UI hides the arc, never errors
- [ ] Metrics script `modal_app/eval_ball.py` runs the evaluation set and prints before/after
- [ ] `ball_math` tests still pass; add tests for any new post-processing (e.g. gap interpolation)

---

## Approach options (decide after baseline)

| Option | Benefit | Cost | Risk |
|---|---|---|---|
| Fine-tune YOLOv8n on labelled golf frames | Same stack, small change | Labelling effort; training run on Modal GPU | Needs enough varied data |
| Frame-differencing candidate stage, then YOLO to confirm | Catches fast blur the detector misses | More Python, tuning | Brittle with wind-moved trees |
| TrackNet-style heatmap model | Built for small fast objects | New dependency and training pipeline | Rejected earlier in #040; revisit only if fine-tune fails |

Recommendation: fine-tune first; add frame differencing only if recall stays under target.

---

## Dependencies and decisions needed

- Source of training footage: owner's own rounds plus labelling tool (CVAT or Roboflow); no new app dependencies
- Modal GPU budget for training
- Confirm acceptable thresholds after baseline
