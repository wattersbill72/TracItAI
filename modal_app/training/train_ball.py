"""Fine-tune YOLOv8n on labelled golf-ball frames and publish pinned weights. Run: modal run modal_app/training/train_ball.py

Dataset (YOLO format, one class "golf_ball") must already be on the `tracitai-weights` Volume at /weights/dataset/golf_ball:
  data.yaml, images/{train,val}/*.jpg, labels/{train,val}/*.txt   (see ../README_BALL.md for how to build it)
Output: /weights/golf_ball.pt and /weights/golf_ball.version ("<label>\\n<sha256>"), read by ball_model.resolve_weights.
Not run in CI. Ultralytics is AGPL-3.0.
"""
import modal

app = modal.App("tracitai-ball-training")
weights_vol = modal.Volume.from_name("tracitai-weights", create_if_missing=True)
image = modal.Image.debian_slim(python_version="3.11").apt_install("libgl1", "libglib2.0-0").pip_install("ultralytics", "lapx")


@app.function(image=image, gpu="A10G", timeout=4 * 3600, volumes={"/weights": weights_vol})
def train(label: str, epochs: int = 100, imgsz: int = 1280) -> dict:
    import hashlib
    import shutil
    from ultralytics import YOLO

    model = YOLO("yolov8n.pt")  # start from COCO weights
    # Large imgsz keeps the ball a usable number of pixels; mosaic off for tiny objects is a tuning knob to try first.
    result = model.train(data="/weights/dataset/golf_ball/data.yaml", epochs=epochs, imgsz=imgsz, batch=8, project="/weights/runs", name=label, exist_ok=True)
    best = f"{result.save_dir}/weights/best.pt"
    shutil.copy(best, "/weights/golf_ball.pt")
    digest = hashlib.sha256(open("/weights/golf_ball.pt", "rb").read()).hexdigest()
    open("/weights/golf_ball.version", "w").write(f"{label}\n{digest}\n")
    weights_vol.commit()
    return {"label": label, "sha256": digest}


@app.local_entrypoint()
def main(label: str = "v1", epochs: int = 100):
    print(train.remote(label, epochs))
