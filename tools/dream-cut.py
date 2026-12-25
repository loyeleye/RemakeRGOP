#!/usr/bin/env python3
"""Cuts Part 1's dream film (FILMS.dream in src/engine/film.ts) from its eight takes, to the marks of its sound bed,
public/music/dream-bed.mp3: the boat's water at 7.4 s, the lantern's flame at 11.6, the ringing on the white from 26 to
29.4, then the cut to Lumi. Move a start here only if the bed moves with it.

    python3 tools/dream-cut.py <takes folder> [out.mp4]

The takes folder holds 1.mp4 to 8.mp4, 24 frames a second, each at least as long as its shot. The clip is silent.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FPS, W, H, END = 24, 1280, 720, 33.0
MIX = 0.7  # seconds one shot takes to dissolve into the next
START = [0, 3.7, 7.4, 11.6, 14.1, 19.2, 23.2, 29.4]
# The first second used of each take.
SKIP = [0, 0, 0, 0, 0, 0, 0, 0.4]  # Lumi starts to speak 0.9 s into her take, and her line is at 29.9
WHITE_AT, WHITE_FOR, WHITE = 26.4, 1.5, "0xfffaf0"

src, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "../public/film/dream.mp4")
args, graph = [], []
for i, at in enumerate(START):
    args += ["-i", os.path.join(src, f"{i + 1}.mp4")]
    # The last lantern cuts to Lumi and she runs to the end; every other shot runs on under the next one's dissolve.
    sec = (END if i == 7 else START[7] if i == 6 else START[i + 1] + MIX) - at
    white = f",fade=t=out:st={WHITE_AT - at:.3f}:d={WHITE_FOR}:color={WHITE}" if i == 6 else ""
    graph.append(f"[{i}:v]trim=start={SKIP[i]},setpts=PTS-STARTPTS,fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
                 f"crop={W}:{H},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=3,trim=duration={sec:.3f},settb=1/{FPS}{white}[s{i}]")
last = "s0"
for i in range(1, 7):
    graph.append(f"[{last}][s{i}]xfade=transition=fade:duration={MIX}:offset={START[i]}[x{i}]")
    last = f"x{i}"
graph.append(f"[{last}][s7]concat=n=2:v=1:a=0[v]")
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args, "-filter_complex", ";".join(graph), "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "slow",
                "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], check=True)
print(out, os.path.getsize(out) // 1024, "KB")
