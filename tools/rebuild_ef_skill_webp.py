# -*- coding: utf-8 -*-
"""Re-encode Endfield skill WebP at 15fps with ffmpeg direct libwebp_anim for smooth playback."""
import os, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
FF = r"D:\dsh-drawai\ffmpeg\win32-x64\ffmpeg.exe"
src = ROOT / "reference/ef-tmp2"
out = ROOT / "images/ef-skill-webp"
out.mkdir(parents=True, exist_ok=True)
n = 0
for f in sorted(src.glob("*.webm")):
    name = f.stem
    if "show_" in name:
        continue
    dest = out / (name + ".webp")
    cmd = [FF, "-y", "-hide_banner", "-loglevel", "error", "-t", "3.0", "-i", str(f),
           "-vf", "fps=15,scale=420:-2", "-c:v", "libwebp_anim", "-lossless", "0", "-q:v", "72", "-loop", "0", str(dest)]
    r = subprocess.run(cmd, capture_output=True, timeout=60)
    if r.returncode == 0 and dest.exists():
        n += 1
    else:
        print("ERR", name, r.stderr.decode("utf-8", "ignore")[:80], flush=True)
print("rebuilt", n, "files", flush=True)
