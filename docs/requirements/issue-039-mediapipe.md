# Requirements — Issue 039: MediaPipe Pose

**Depends on:** Issue 038

## Scope
`modal_app/process_clip.py` runs the PoseLandmarker (heavy) on every 3rd frame; `modal_app/swing_math.py` (numpy only, 9 unit tests) detects address, top, impact and follow-through from hand height and measures: spine angle at address; early extension and early release (DTL); shoulder turn, hip turn, shoulder-hip separation, head drift, lateral sway and stance width (face-on). Frames without a golfer are skipped. Results are stored as a compact JSON of 15 key landmarks per sampled frame (`pose_landmarks_dtl` / `_fo`) and written as `auto_cv` tags with confidence from landmark visibility.

## Limits to know
- **2D estimates, right-handed golfer assumed.** Rotation is `acos(width now / width at address)` on the face-on view; it is not a true 3D angle and cannot tell 100° from 80°. Thresholds (e.g. early extension above 18% of torso length, head drift above 25%) are untuned heuristics; calibrate on real clips before trusting the labels.
- **Ball position relative to stance** is not computed; it needs the ball detected at address, which #040 does only from launch.
- Wrist unhinge rate is approximated by the arm angle mid-downswing.
- Verified on synthetic landmark sequences only; MediaPipe itself has not run.
