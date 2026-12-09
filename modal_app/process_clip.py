"""Modal app `tracitai-cv`: pose (MediaPipe) and ball flight (YOLOv8n + ByteTrack) for one shot clip.

Deploy:  modal deploy modal_app/process_clip.py
Then set MODAL_DISPATCH_URL in Vercel to the printed URL of `dispatch`, and create a Modal proxy-auth token
(Settings > Proxy Auth Tokens) as MODAL_TOKEN_ID / MODAL_TOKEN_SECRET.
Not run in CI; math lives in swing_math.py / ball_math.py with unit tests (python -m unittest discover -s modal_app/tests).

Model sources (pin these when you change them):
- Pose: MediaPipe PoseLandmarker *heavy* float16, downloaded at image build.
- Ball: fine-tuned `golf_ball.pt` from the `tracitai-weights` Modal Volume when present (version + sha256 pinned in
  `golf_ball.version`, see ball_model.py and training/train_ball.py); otherwise stock ultralytics `yolov8n.pt` (COCO,
  class 32 "sports ball"), which misses small golf balls in flight. Tracked with bytetrack.yaml. Ultralytics is AGPL-3.0.
"""
import modal

app = modal.App("tracitai-cv")
weights_vol = modal.Volume.from_name("tracitai-weights", create_if_missing=True)

POSE_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task"

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libgl1", "libglib2.0-0", "wget")
    .pip_install("mediapipe>=0.10", "opencv-python-headless", "torch", "ultralytics", "lapx", "requests", "numpy", "fastapi[standard]")
    .run_commands(f"wget -q -O /root/pose_landmarker_heavy.task {POSE_MODEL_URL}", "python -c \"from ultralytics import YOLO; YOLO('yolov8n.pt')\"")
    .add_local_python_source("swing_math", "ball_math", "ball_model", "ball_eval")
)

SAMPLE_EVERY = 3  # every 3rd frame: 20 fps from 60 fps footage
MAX_FRAMES = 1800  # hard stop: 30 s at 60 fps


def _download(url: str, path: str) -> None:
    import requests
    with requests.get(url, stream=True, timeout=120) as r:
        r.raise_for_status()
        with open(path, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)


def extract_pose(video_path: str) -> tuple[list[dict], list[dict]]:
    """Returns (frames for swing_math, compact landmarks to store)."""
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision
    from swing_math import KEY

    opts = vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path="/root/pose_landmarker_heavy.task"),
        running_mode=vision.RunningMode.VIDEO,
    )
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 60.0
    frames, store = [], []
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        i = 0
        while i < MAX_FRAMES:
            ok, bgr = cap.read()
            if not ok:
                break
            if i % SAMPLE_EVERY == 0:
                res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)), int(i / fps * 1000))
                if res.pose_landmarks:
                    pts = res.pose_landmarks[0]
                    frame = {name: (pts[idx].x, pts[idx].y, pts[idx].visibility) for name, idx in KEY.items()}
                else:
                    frame = {}  # golfer not detected in this frame
                frames.append(frame)
                store.append({"frame": i, **{n: [round(v[0], 4), round(v[1], 4), round(v[2], 2)] for n, v in frame.items()}})
            i += 1
    cap.release()
    return frames, store


def track_ball(video_path: str) -> tuple[list[dict], tuple[int, int]]:
    """YOLOv8n + ByteTrack over every frame. Returns (processed path, (width, height))."""
    import cv2
    from ultralytics import YOLO
    from ball_math import postprocess
    from ball_model import resolve_weights

    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 60.0
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    chosen = resolve_weights()
    print(f"ball detector: {chosen['source']} {chosen['version']}")
    model = YOLO(chosen["weights"])
    raw = []
    for n, r in enumerate(model.track(source=video_path, persist=True, tracker="bytetrack.yaml", classes=chosen["classes"], conf=0.1, stream=True, verbose=False)):
        if n >= MAX_FRAMES:
            break
        if r.boxes is None or len(r.boxes) == 0:
            continue
        best = max(range(len(r.boxes)), key=lambda k: float(r.boxes.conf[k]))
        x1, y1, x2, y2 = (float(v) for v in r.boxes.xyxy[best])
        raw.append({"frame": n, "x": (x1 + x2) / 2 / w, "y": (y1 + y2) / 2 / h, "confidence": float(r.boxes.conf[best])})
    return postprocess(raw, fps), (w, h)


def render_arc_overlay(path: list[dict], width: int, height: int) -> bytes:
    """Transparent PNG: smooth arc, start and landing circles, apex marker. Green high confidence, amber medium."""
    import cv2
    import numpy as np

    img = np.zeros((height, width, 4), dtype=np.uint8)
    pts = [p for p in path if p["confidence"] > 0.3]
    if len(pts) < 2:
        return b""
    xy = np.array([[p["x"] * width, p["y"] * height] for p in pts], dtype=np.float32)
    # Catmull-Rom spline through the points (equivalent to a chain of cubic beziers).
    dense = []
    for i in range(len(xy) - 1):
        p0, p1, p2, p3 = xy[max(i - 1, 0)], xy[i], xy[i + 1], xy[min(i + 2, len(xy) - 1)]
        for t in np.linspace(0, 1, 8, endpoint=False):
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3))
    dense.append(xy[-1])
    conf = float(np.mean([p["confidence"] for p in pts]))
    color = (80, 200, 90, 255) if conf >= 0.5 else (30, 170, 245, 255)  # BGRA
    cv2.polylines(img, [np.array(dense, dtype=np.int32)], False, color, max(3, width // 300), cv2.LINE_AA)
    cv2.circle(img, tuple(int(v) for v in xy[0]), max(6, width // 150), (255, 255, 255, 255), -1, cv2.LINE_AA)
    cv2.circle(img, tuple(int(v) for v in xy[-1]), max(6, width // 150), color, -1, cv2.LINE_AA)
    apex = next((p for p in pts if p["is_apex"]), None)
    if apex:
        cv2.drawMarker(img, (int(apex["x"] * width), int(apex["y"] * height)), (255, 255, 255, 255), cv2.MARKER_DIAMOND, max(14, width // 80), 2, cv2.LINE_AA)
    ok, png = cv2.imencode(".png", img)
    return png.tobytes() if ok else b""


@app.function(image=image, cpu=4, memory=8192, timeout=600, retries=1, volumes={"/weights": weights_vol})
def process_shot_clip(clip_url: str, camera_angle: str, shot_clip_id: str, callback_url: str, auth_token: str) -> dict:
    import base64
    import tempfile
    import requests
    from ball_math import curve_direction
    from swing_math import measure_swing

    def post(payload: dict) -> None:
        requests.post(callback_url, json=payload, headers={"Authorization": f"Bearer {auth_token}"}, timeout=60).raise_for_status()

    try:
        with tempfile.NamedTemporaryFile(suffix=".mp4") as tmp:
            _download(clip_url, tmp.name)
            frames, store = extract_pose(tmp.name)
            view = "dtl" if camera_angle == "dtl" else "face_on"
            attributes = measure_swing([f for f in frames], view) if any(frames) else []
            payload: dict = {"shotClipId": shot_clip_id, "status": "complete", "cameraAngle": view, "poseLandmarks": store, "attributes": attributes}
            if view == "dtl":
                path, (w, h) = track_ball(tmp.name)
                payload["ballFlightData"] = path
                shape = curve_direction(path)
                if shape and shape != "straight":
                    payload["attributes"].append({"category": "ball_flight", "tagKey": shape, "tagValue": shape, "measuredValue": "from tracked arc", "confidence": 0.5})
                png = render_arc_overlay(path, w, h) if path else b""
                if png:
                    payload["arcOverlayPngBase64"] = base64.b64encode(png).decode()
        post(payload)
        return {"status": "complete"}
    except Exception as e:  # report the failure so the UI can offer a retry
        post({"shotClipId": shot_clip_id, "status": "failed", "error": f"{type(e).__name__}: {e}"[:500]})
        return {"status": "failed"}


@app.function(image=image)
@modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
def dispatch(body: dict) -> dict:
    call = process_shot_clip.spawn(body["clip_url"], body["camera_angle"], body["shot_clip_id"], body["callback_url"], body["auth_token"])
    return {"job_id": call.object_id}
