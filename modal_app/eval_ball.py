"""Score the ball detector on a labelled evaluation set. Run: modal run modal_app/eval_ball.py --manifest eval.json [--coco]

Manifest: [{"clip_url": "...", "truth": {points, apex, landing}}]  (schema in ball_eval.py). Prints per-run summary;
run once with --coco for the baseline and once without for the fine-tuned weights, then compare.
Not run in CI.
"""
import modal

from process_clip import app, image, track_ball, weights_vol  # noqa: F401  (reuse the CV image and Volume)


@app.function(image=image, cpu=4, memory=8192, timeout=3600, volumes={"/weights": weights_vol})
def evaluate(manifest: list[dict], coco: bool = False) -> dict:
    import tempfile
    import ball_model
    from ball_eval import score_clip, summarise
    from process_clip import _download

    if coco:  # force the stock model for a baseline
        ball_model.WEIGHTS_DIR = "/nonexistent"
        ball_model.resolve_weights.__defaults__ = ("/nonexistent",)
    results = []
    for item in manifest:
        with tempfile.NamedTemporaryFile(suffix=".mp4") as tmp:
            _download(item["clip_url"], tmp.name)
            path, _ = track_ball(tmp.name)
        results.append(score_clip(path, item["truth"]))
    return summarise(results)


@app.local_entrypoint()
def main(manifest: str, coco: bool = False):
    import json
    print(json.dumps(evaluate.remote(json.load(open(manifest)), coco), indent=2))
