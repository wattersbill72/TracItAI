# Requirements — Issue 040: Ball Flight Tracking

**Depends on:** Issue 038

## Scope
YOLOv8n (COCO "sports ball" class) with ByteTrack via ultralytics, DTL clips only. `modal_app/ball_math.py` (numpy only, tested) post-processes: drops detections that disagree with their neighbours' running median, smooths, flags apex (highest point) and landing (last point), and returns `{frame, timestamp_ms, x, y, confidence, is_apex, is_landing}` normalised 0..1. No detections, or fewer than five usable ones, return an empty list and the job still completes. A launch-curve helper labels a draw or fade for a right-handed golfer from the tracked arc, written as a `ball_flight` tag at 0.5 confidence.

## Limits to know
- **Recall is the open risk.** Pretrained COCO weights are built for larger balls; a golf ball in flight is a few pixels. Expect gaps and false tracks until the detector is fine-tuned on labelled golf frames. The output format does not change when the weights do.
- The first frames (ball at rest) and the end of flight are the most reliable detections; the middle of the arc is where the overlay will break up first.
- Ultralytics is AGPL-3.0 (accepted in the spec).
- Verified on synthetic arcs only.
