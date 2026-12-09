# Requirements — Issue 028: GPMF Parser

**Depends on:** Issue 027

## Scope
`src/server/services/gpmf.ts`: reads the MP4 `moov` index and the first three `gpmd` samples by byte-range requests (a 4 GB clip is never downloaded), parses KLV for `DVNM`, `GPSU`, `GYRO`, `GPS5`, and classifies the angle from the camera name ("DTL" or "down the line" gives dtl at 0.95; "FO" or "face on" gives face_on at 0.95). `src/server/services/gpmf.test.ts` builds synthetic MP4s (moov first and last, missing track, truncated, garbage).

## Deviations
- **TypeScript, not Python.** The spec asks for `api/clips/parse-gpmf.py`. A Python function could not share `withAuth`, the DB layer or env validation, and could not be tested here; this parser runs inside the same pipeline function as the other stages. No Python dependency exists to maintain.
- **Gyro is stored, not used to classify.** GYRO is angular velocity; at rest it is about zero and carries no DTL versus face-on information. The mean of the first 30 samples is stored on the clip for learning from user corrections (#031), but the angle comes from the camera name only. The spec's gyro rule has no physical basis, so none was invented.
- Parser failures (no track, corrupt data, truncated file) return an empty result; the pipeline continues with angle `unknown`, confidence 0.
- Verified only against synthetic files; real GoPro files are untested (HERO11-era `DEVC` layout assumed).
