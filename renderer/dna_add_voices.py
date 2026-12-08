"""Put the 13 voice lines onto "The DNA Test" cartoon.

    python add_voices.py dna-test-novoice.mp4 voices/ dna-test-final.mp4

voices/ holds exactly 13 files named L01.mp3 ... L13.mp3 (the chosen take of each line; .wav or .m4a also work).
Each line starts at its fixed time below (the cartoon's mouths and speech bubbles are timed to these), with the
silence at its start trimmed. The music and sound effects already in the video are lowered under the voices,
and the result is normalized to about -14 LUFS. The picture is copied untouched.
"""
import os, re, shutil, subprocess, sys

# id, character, start (s), max length (s), text
LINES = [
    ("L01", "MOM", 0.55, 2.2, "The DNA test came back."),
    ("L02", "MOM", 2.90, 3.8, "Someone at this table... isn't really family."),
    ("L03", "GRANDMA", 9.01, 3.9, "Don't look at me. I'm too old to be a mistake."),
    ("L04", "MOM", 13.29, 2.4, "We settle it the fair way."),
    ("L05", "MOM", 15.83, 1.5, "Imposter."),
    ("L06", "JAKE", 21.93, 1.0, "Bald."),
    ("L07", "GRANDMA", 23.13, 1.6, "Disappointing."),
    ("L08", "MOM", 24.90, 1.6, "Never home."),
    ("L09", "DAD", 26.63, 1.5, "...Handsome?"),
    ("L10", "MOM", 28.33, 1.7, "One, two, three!"),
    ("L11", "JAKE", 33.76, 2.9, "Wait... then who's my real dad?"),
    ("L12", "MAILMAN", 37.68, 1.9, "Package for Linda!"),
    ("L13", "MOM", 41.76, 2.1, "...Next round."),
]


def find_ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit("No ffmpeg found. Install it (pip install imageio-ffmpeg) or tell Aman this step can't run here.")


FF = find_ffmpeg()
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02"


def duration_after_trim(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path, "-af", TRIM, "-f", "null", "-"], capture_output=True, text=True)
    times = re.findall(r"time=(\d+):(\d+):([\d.]+)", r.stderr)
    if not times:
        sys.exit(f"Couldn't read {path}: {r.stderr[-400:]}")
    h, m, s = times[-1]
    return int(h) * 3600 + int(m) * 60 + float(s)


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    video, vdir, out = sys.argv[1:4]
    files, problems = [], []
    for lid, who, start, mx, text in LINES:
        f = next((os.path.join(vdir, lid + ext) for ext in (".mp3", ".wav", ".m4a") if os.path.exists(os.path.join(vdir, lid + ext))), None)
        if not f:
            problems.append(f"{lid} ({who}) is missing")
            continue
        d = duration_after_trim(f)
        status = "OK" if d <= mx else "TOO LONG"
        print(f"{lid} {who:8s} starts {start:5.2f}s  length {d:4.2f}s  max {mx:.1f}s  {status}")
        if d > mx:
            problems.append(f"{lid} ({who}) is {d:.2f}s, max {mx:.1f}s: use the other take or regenerate it")
        files.append((f, start))
    if problems:
        print("\nNOT DONE. Fix these and run again:\n- " + "\n- ".join(problems))
        sys.exit(1)

    inputs = ["-i", video]
    for f, _ in files:
        inputs += ["-i", f]
    parts = []
    for i, (_, start) in enumerate(files, start=1):
        ms = int(round(start * 1000))
        parts.append(f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,{TRIM},loudnorm=I=-15:TP=-2:LRA=7,aresample=44100,adelay={ms}|{ms}[v{i}]")
    labels = "".join(f"[v{i}]" for i in range(1, len(files) + 1))
    parts.append(f"{labels}amix=inputs={len(files)}:normalize=0:dropout_transition=0[vox]")
    parts.append("[vox]asplit=2[vox1][vox2]")
    parts.append("[0:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.5[bed]")
    parts.append("[bed][vox1]sidechaincompress=threshold=0.02:ratio=6:attack=20:release=350[duck]")
    parts.append("[duck][vox2]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[aout]")
    cmd = [FF, "-y", "-hide_banner", "-loglevel", "error", *inputs, "-filter_complex", ";".join(parts),
           "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-movflags", "+faststart", out]
    r = subprocess.run(cmd)
    if r.returncode != 0:
        sys.exit("ffmpeg failed")
    print(f"\nDone: {out}")


if __name__ == "__main__":
    main()
