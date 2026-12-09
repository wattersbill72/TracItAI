"""Pure swing math over MediaPipe landmarks (numpy only, no mediapipe/cv2), so it is unit-testable.

Conventions: coordinates are normalized image coords (x right, y DOWN, 0..1). Right-handed golfer assumed.
A frame is a dict: landmark name -> (x, y, visibility). Rotation numbers are 2D estimates from apparent
line widths, not true 3D angles; thresholds are untuned heuristics and should be calibrated on real clips.
"""
from __future__ import annotations

import math
from typing import Optional

import numpy as np

KEY = {
    "left_shoulder": 11, "right_shoulder": 12, "left_elbow": 13, "right_elbow": 14,
    "left_wrist": 15, "right_wrist": 16, "left_hip": 23, "right_hip": 24,
    "left_knee": 25, "right_knee": 26, "left_ankle": 27, "right_ankle": 28,
    "left_heel": 29, "right_heel": 30, "nose": 0,
}
MIN_VIS = 0.5


def _pt(f: dict, name: str) -> Optional[np.ndarray]:
    v = f.get(name)
    return None if v is None or v[2] < MIN_VIS else np.array(v[:2], dtype=float)


def _mid(f: dict, a: str, b: str) -> Optional[np.ndarray]:
    pa, pb = _pt(f, a), _pt(f, b)
    return None if pa is None or pb is None else (pa + pb) / 2


def _dist(a: Optional[np.ndarray], b: Optional[np.ndarray]) -> Optional[float]:
    return None if a is None or b is None else float(np.linalg.norm(a - b))


def torso_length(f: dict) -> Optional[float]:
    return _dist(_mid(f, "left_shoulder", "right_shoulder"), _mid(f, "left_hip", "right_hip"))


def spine_angle(f: dict) -> Optional[float]:
    """Degrees of forward tilt: hip->shoulder vector vs vertical."""
    s, h = _mid(f, "left_shoulder", "right_shoulder"), _mid(f, "left_hip", "right_hip")
    if s is None or h is None:
        return None
    v = s - h
    return float(abs(math.degrees(math.atan2(v[0], -v[1]))))


def line_width(f: dict, a: str, b: str) -> Optional[float]:
    pa, pb = _pt(f, a), _pt(f, b)
    return None if pa is None or pb is None else float(abs(pa[0] - pb[0]))


def rotation_from_width(now: Optional[float], ref: Optional[float]) -> Optional[float]:
    """Face-on: a line that is `ref` wide when square and `now` wide when turned has turned acos(now/ref) degrees."""
    if not now or not ref:
        return None
    return float(math.degrees(math.acos(max(0.0, min(1.0, now / ref)))))


def wrist_y(f: dict) -> Optional[float]:
    ys = [p[1] for p in (_pt(f, "left_wrist"), _pt(f, "right_wrist")) if p is not None]
    return float(np.mean(ys)) if ys else None


def detect_phases(frames: list[dict]) -> Optional[dict]:
    """Indexes of address, top, impact, follow-through; None when the swing cannot be found."""
    ys = np.array([wrist_y(f) if wrist_y(f) is not None else np.nan for f in frames])
    valid = np.where(~np.isnan(ys))[0]
    if len(valid) < 8:
        return None
    y = np.interp(np.arange(len(ys)), valid, ys[valid])
    k = 1
    ys_s = np.convolve(np.pad(y, k, mode="edge"), np.ones(2 * k + 1) / (2 * k + 1), mode="valid")
    address = int(valid[0])
    top_guess = int(np.argmin(ys_s[: max(2, int(len(ys_s) * 0.7))]))
    if top_guess <= address + 1:
        return None
    if ys_s[top_guess] > ys_s[address] - 0.03:
        return None  # hands never rose: no backswing found
    # Impact: where the hands stop descending (first local maximum of hand height after the top),
    # accepted only if they came back at least halfway to address height.
    j = top_guess + 1
    while j + 1 < len(ys_s) and ys_s[j + 1] >= ys_s[j] - 1e-9:
        j += 1
    if ys_s[j] - ys_s[top_guess] < 0.5 * (ys_s[address] - ys_s[top_guess]):
        return None
    impact = j
    follow = min(len(frames) - 1, impact + max(2, (len(frames) - 1 - impact) // 2))
    return {"address": address, "top": top_guess, "impact": impact, "follow": follow}


def confidence(frames: list[dict], idxs: list[int], names: list[str]) -> float:
    vals = [frames[i][n][2] for i in idxs for n in names if n in frames[i]]
    return float(np.clip(np.mean(vals), 0, 1)) if vals else 0.0


def _tag(category: str, key: str, value: str, measured: str, conf: float) -> dict:
    return {"category": category, "tagKey": key, "tagValue": value, "measuredValue": measured, "confidence": round(float(np.clip(conf, 0, 1)), 3)}


def measure_swing(frames: list[dict], view: str) -> list[dict]:
    """Attributes for one camera view ('dtl' or 'face_on'). Returns [] when no swing is found."""
    ph = detect_phases(frames)
    if ph is None:
        return []
    a, t, i = frames[ph["address"]], frames[ph["top"]], frames[ph["impact"]]
    torso = torso_length(a)
    if not torso:
        return []
    shoulders = ["left_shoulder", "right_shoulder"]
    hips = ["left_hip", "right_hip"]
    c_all = confidence(frames, [ph["address"], ph["top"], ph["impact"]], shoulders + hips + ["left_wrist", "right_wrist"])
    out: list[dict] = []

    if view == "dtl":
        sp = spine_angle(a)
        if sp is not None:
            out.append(_tag("setup", "spine_angle_address", "spine tilt", f"{sp:.0f}°", c_all))
        # Early extension: hips move toward the ball line (here, horizontally toward the golfer's front) from address to impact.
        ha, hi = _mid(a, *hips), _mid(i, *hips)
        if ha is not None and hi is not None:
            drift = abs(float(hi[0] - ha[0])) / torso
            out.append(_tag("mechanics", "early_extension", "early extension" if drift > 0.18 else "holds posture", f"{drift * 100:.0f}% of torso", c_all * 0.8))
        # Early release: wrists unhinge (wrist-elbow-shoulder collapse) well before impact.
        mid_idx = (ph["top"] + ph["impact"]) // 2
        sh, el, wr = (_pt(frames[mid_idx], n) for n in ("right_shoulder", "right_elbow", "right_wrist"))
        if sh is not None and el is not None and wr is not None:
            v1, v2 = sh - el, wr - el
            ang = math.degrees(math.acos(float(np.clip(np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2) + 1e-9), -1, 1))))
            out.append(_tag("mechanics", "early_release", "early release" if ang > 150 else "holds lag", f"arm angle {ang:.0f}° mid-downswing", c_all * 0.6))
    else:
        w_sh_a, w_sh_t = line_width(a, *shoulders), line_width(t, *shoulders)
        w_hp_a, w_hp_t = line_width(a, *hips), line_width(t, *hips)
        sh_rot, hp_rot = rotation_from_width(w_sh_t, w_sh_a), rotation_from_width(w_hp_t, w_hp_a)
        if sh_rot is not None:
            out.append(_tag("mechanics", "shoulder_turn_top", "shoulder turn", f"{sh_rot:.0f}°", c_all * 0.7))
        if hp_rot is not None:
            out.append(_tag("mechanics", "hip_turn_top", "hip turn", f"{hp_rot:.0f}°", c_all * 0.7))
        if sh_rot is not None and hp_rot is not None:
            out.append(_tag("mechanics", "separation_top", "shoulder-hip separation", f"{sh_rot - hp_rot:.0f}°", c_all * 0.6))
        na, ni = _pt(a, "nose"), _pt(i, "nose")
        if na is not None and ni is not None:
            drift = abs(float(ni[0] - na[0])) / torso
            out.append(_tag("mechanics", "head_drift", "head moves" if drift > 0.25 else "head steady", f"{drift * 100:.0f}% of torso", c_all * 0.8))
        ha, ht = _mid(a, *hips), _mid(t, *hips)
        if ha is not None and ht is not None:
            sway = abs(float(ht[0] - ha[0])) / torso
            out.append(_tag("mechanics", "lateral_sway", "sway" if sway > 0.2 else "stable base", f"{sway * 100:.0f}% of torso", c_all * 0.8))
        la, ra = _pt(a, "left_ankle"), _pt(a, "right_ankle")
        if la is not None and ra is not None and w_sh_a:
            out.append(_tag("setup", "stance_width", "stance width", f"{abs(la[0] - ra[0]) / w_sh_a:.2f}× shoulder width", c_all))
    return out
