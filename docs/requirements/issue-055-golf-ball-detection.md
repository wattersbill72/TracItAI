# Requirements — Issue 055: Golf-Specific Ball Detection

## Built (code, tested where noted)
- `modal_app/ball_model.py`: `resolve_weights()` loads `golf_ball.pt` from the `tracitai-weights` Volume when a `golf_ball.version` file (label + sha256) is present; a hash mismatch raises; otherwise falls back to COCO `yolov8n.pt` with class 32. Unit-tested.
- `modal_app/ball_eval.py`: `score_clip` and `summarise` (usable arc, frame recall, apex/landing error, success % against the 80% / 60% targets). Unit-tested.
- `process_clip.py`: `track_ball` uses `resolve_weights`; the Volume is mounted on `process_shot_clip`; the chosen detector is logged. Failure path unchanged.
- `modal_app/eval_ball.py` (baseline vs fine-tuned scoring) and `modal_app/training/train_ball.py` (A10G fine-tune, publishes pinned weights): written, **not run**.
- `modal_app/README_BALL.md`: the runbook.

## Not done (needs the owner)
- Footage, the labelled evaluation set and training set, and the Modal GPU spend. No baseline numbers exist and no weights have been trained, so the 80% / 60% acceptance targets are **unverified**. Until step 5 of the runbook is complete, production still uses COCO weights.
- Thresholds to be confirmed after the baseline.

## Decision
Gap interpolation was not added: with no data to show it helps, it risks drawing arcs through frames the ball was not seen in.
