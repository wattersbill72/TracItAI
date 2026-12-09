# Golf ball detector: build, evaluate, train (issue 055)

The model is only as good as the labelled data. Nothing here runs without footage.

1. **Collect** DTL GoPro clips (60 fps): sky, tree-line and dark backgrounds; driver through wedge. Target 150+ clips.
2. **Evaluation set** (never trained on, about 40 clips): label the ball centre on in-flight frames, plus apex and landing.
   Save as a manifest (`ball_eval.py` documents the schema) with clip URLs (Vercel Blob).
3. **Baseline**: `modal run modal_app/eval_ball.py --manifest eval.json --coco`. Record the numbers in the issue.
4. **Training set**: export frames (about every 2nd frame in flight) and label in CVAT or Roboflow, one class `golf_ball`,
   export YOLO format. Upload to the `tracitai-weights` Volume at `/weights/dataset/golf_ball` (`modal volume put`).
5. **Train**: `modal run modal_app/training/train_ball.py --label v1`. Writes `golf_ball.pt` + `golf_ball.version` (sha256 pin).
6. **Compare**: rerun step 3 without `--coco`. Success: 80% of clean clips with a usable arc and 60% in-flight frame recall.
7. **Deploy**: `modal deploy modal_app/process_clip.py`. The detector picks up the Volume weights automatically; delete
   `golf_ball.version` to roll back to COCO.
