import math
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from ball_math import curve_direction, postprocess  # noqa: E402
from swing_math import detect_phases, measure_swing, rotation_from_width, spine_angle  # noqa: E402


def frame(wrist_y, shoulder_w=0.2, hip_w=0.16, nose_x=0.5, hip_x=0.5):
    def lm(x, y, v=0.95):
        return (x, y, v)
    return {
        "left_shoulder": lm(0.5 - shoulder_w / 2, 0.4), "right_shoulder": lm(0.5 + shoulder_w / 2, 0.4),
        "left_hip": lm(hip_x - hip_w / 2, 0.7), "right_hip": lm(hip_x + hip_w / 2, 0.7),
        "left_wrist": lm(0.5, wrist_y), "right_wrist": lm(0.52, wrist_y),
        "right_elbow": lm(0.55, 0.5), "left_elbow": lm(0.45, 0.5),
        "nose": lm(nose_x, 0.3), "left_ankle": lm(0.4, 0.95), "right_ankle": lm(0.6, 0.95),
    }


def swing(n_back=10, n_down=6, n_follow=8):
    ys = [0.6] * 3
    ys += [0.6 - 0.35 * (i + 1) / n_back for i in range(n_back)]       # backswing: hands rise to 0.25
    ys += [0.25 + 0.35 * (i + 1) / n_down for i in range(n_down)]      # downswing back to 0.60
    ys += [0.6 - 0.3 * (i + 1) / n_follow for i in range(n_follow)]    # follow through
    return ys


class SwingMath(unittest.TestCase):
    def test_phases_in_order(self):
        frames = [frame(y) for y in swing()]
        ph = detect_phases(frames)
        self.assertIsNotNone(ph)
        self.assertLess(ph["address"], ph["top"])
        self.assertLess(ph["top"], ph["impact"])
        self.assertLessEqual(ph["impact"], ph["follow"])
        self.assertAlmostEqual(ph["top"], 3 + 10 - 1, delta=2)

    def test_no_swing_returns_none(self):
        self.assertIsNone(detect_phases([frame(0.6) for _ in range(30)]))
        self.assertIsNone(detect_phases([frame(0.6) for _ in range(3)]))
        self.assertEqual(measure_swing([frame(0.6) for _ in range(30)], "dtl"), [])

    def test_spine_and_rotation(self):
        self.assertAlmostEqual(spine_angle(frame(0.6)), 0.0, places=3)  # shoulders directly above hips
        self.assertAlmostEqual(rotation_from_width(0.1, 0.2), 60.0, places=1)
        self.assertEqual(rotation_from_width(0.2, 0.2), 0.0)
        self.assertIsNone(rotation_from_width(None, 0.2))

    def test_face_on_turn_measured(self):
        ys = swing()
        frames = []
        for i, y in enumerate(ys):
            at_top = 11 <= i <= 14
            frames.append(frame(y, shoulder_w=0.1 if at_top else 0.2, hip_w=0.13 if at_top else 0.16))
        tags = {t["tagKey"]: t for t in measure_swing(frames, "face_on")}
        self.assertEqual(tags["shoulder_turn_top"]["measuredValue"], "60°")
        self.assertIn("separation_top", tags)
        self.assertEqual(tags["lateral_sway"]["tagValue"], "stable base")
        for t in tags.values():
            self.assertTrue(0 <= t["confidence"] <= 1)

    def test_dtl_flags_early_extension(self):
        ys = swing()
        frames = [frame(y, hip_x=0.5 + (0.1 if i >= 17 else 0.0)) for i, y in enumerate(ys)]
        tags = {t["tagKey"]: t for t in measure_swing(frames, "dtl")}
        self.assertEqual(tags["early_extension"]["tagValue"], "early extension")
        self.assertIn("spine_angle_address", tags)

    def test_low_visibility_drops_measurements(self):
        frames = [frame(y) for y in swing()]
        for f in frames:
            f["left_shoulder"] = (0.4, 0.4, 0.1)
        self.assertEqual([t for t in measure_swing(frames, "dtl") if t["tagKey"] == "spine_angle_address"], [])


def arc(curve=0.0, n=30):
    return [{"frame": i * 2, "x": 0.4 + 0.3 * (i / n) + curve * (i / n) ** 2, "y": 0.8 - 4 * 0.3 * (i / n) * (1 - i / n), "confidence": 0.9} for i in range(n + 1)]


class BallMath(unittest.TestCase):
    def test_apex_landing_and_outlier_removed(self):
        raw = arc()
        raw[10] = {"frame": raw[10]["frame"], "x": 0.95, "y": 0.05, "confidence": 0.9}  # wild detection
        path = postprocess(raw, 60)
        self.assertTrue(path)
        self.assertEqual(sum(p["is_apex"] for p in path), 1)
        self.assertTrue(path[-1]["is_landing"])
        self.assertEqual(len(path), len(raw) - 1)
        apex = next(p for p in path if p["is_apex"])
        self.assertTrue(10 < apex["frame"] < 50)

    def test_too_few_points(self):
        self.assertEqual(postprocess(arc(n=3)[:3], 60), [])
        self.assertEqual(postprocess([{"frame": i, "x": 0.5, "y": 0.5, "confidence": 0} for i in range(20)], 60), [])

    def test_curve_direction(self):
        self.assertEqual(curve_direction(postprocess(arc(0.0), 60)), "straight")
        self.assertEqual(curve_direction(postprocess(arc(-0.2), 60)), "draw")
        self.assertEqual(curve_direction(postprocess(arc(0.2), 60)), "fade")
        self.assertIsNone(curve_direction([]))


if __name__ == "__main__":
    unittest.main()


class BallModelAndEvalTests(unittest.TestCase):
    def test_resolve_falls_back_to_coco(self):
        import tempfile
        from ball_model import resolve_weights
        with tempfile.TemporaryDirectory() as d:
            r = resolve_weights(d)
        self.assertEqual((r["source"], r["classes"]), ("coco", [32]))

    def test_resolve_uses_pinned_golf_weights_and_checks_hash(self):
        import hashlib, os, tempfile
        from ball_model import resolve_weights
        with tempfile.TemporaryDirectory() as d:
            open(os.path.join(d, "golf_ball.pt"), "wb").write(b"weights")
            digest = hashlib.sha256(b"weights").hexdigest()
            open(os.path.join(d, "golf_ball.version"), "w").write(f"v1\n{digest}\n")
            r = resolve_weights(d)
            self.assertEqual((r["source"], r["version"], r["classes"]), ("golf", "v1", None))
            open(os.path.join(d, "golf_ball.version"), "w").write("v1\n" + "0" * 64)
            with self.assertRaises(RuntimeError):
                resolve_weights(d)

    def test_score_and_summarise(self):
        from ball_eval import score_clip, summarise
        truth = {"points": [{"frame": f, "x": 0.5, "y": 0.5 - f * 0.01} for f in range(10)],
                 "apex": {"frame": 9, "x": 0.5, "y": 0.41}, "landing": {"frame": 9, "x": 0.5, "y": 0.41}}
        good = [{"frame": f, "x": 0.5, "y": 0.5 - f * 0.01, "is_apex": f == 9, "is_landing": f == 9} for f in range(10)]
        a, b = score_clip(good, truth), score_clip([], truth)
        self.assertEqual((a["usable"], a["recall"]), (True, 1.0))
        self.assertEqual((b["usable"], b["recall"]), (False, 0.0))
        s = summarise([a, b])
        self.assertEqual((s["clips"], s["success_pct"], s["detected_pct"]), (2, 50.0, 50.0))
