#!/usr/bin/env python3
"""Cuts Part 2's yard film (FILMS.yard in src/engine/film.ts) from its takes: the offspring over the wall, to Solenne's light.

    python3 tools/yard-cut.py <takes folder> [out.mp4]

The takes folder holds one <shot>.mp4 for each shot below, 24 frames a second. Every join is a straight cut. The clip is
silent; its lines are the game's, so a shot moved here moves the lines' times in FILMS.yard too (the script prints each
shot's start). It ends on full white, where the board's own white takes over (RUN2.end.yard.gate.after.white).
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FPS, W, H = 24, 1280, 720
# Shot, first second used, seconds on screen, speed (under 1: slowed).
SHOTS = [
    ("01", 0, 4.4, 1), ("01a", 0, 4.6, 1), ("02", 0, 3.6, 1), ("02c", 0, 4.6, 1), ("02a", 0, 4.0, 1),
    ("03", 0, 5.1, 1), ("03a", 0, 5.1, 1), ("04", 0, 6.0, 0.85), ("05", 0, 2.4, 1), ("05a", 0, 4.4, 1),
    ("06", 0, 2.6, 1), ("06a", 1.5, 2.4, 1.3), ("07", 0, 2.8, 1), ("07a", 0, 3.0, 1),
    ("08", 0, 3.4, 1), ("08a", 0, 3.8, 1), ("08b", 0, 4.4, 1), ("08c", 0, 3.4, 1), ("09a", 0, 3.6, 1), ("08e", 0, 2.6, 1),
    ("10", 0, 3.0, 1), ("10a", 0, 4.2, 1), ("10b", 1.6, 2.6, 1), ("09", 0, 2.8, 1), ("11", 0, 3.4, 1),
    ("11a", 0, 3.6, 1), ("11b", 0, 2.6, 1), ("12", 0, 2.4, 1), ("12a", 0, 3.4, 1), ("12b", 0, 2.4, 1), ("13", 0, 2.4, 0.95),
    ("13a", 0, 3.2, 1), ("13", 2.3, 2.0, 0.6),
]
# The last shot: her light rushes in from the left as the picture shakes, up to full white, which holds.
RUSH, HOLD = 1.1, 0.5

src, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "../public/film/yard.mp4")
args, graph, at = [], [], 0.0
for i, (shot, skip, sec, speed) in enumerate(SHOTS):
    args += ["-i", os.path.join(src, f"{shot}.mp4")]
    end = ""
    if i == len(SHOTS) - 1:
        n = 8
        end = (f",scale={W + 2 * n}:-2,crop={W}:{H}:x='{n}+{n}*sin(n*2.4)*min(1,t/0.4)':y='{n / 2}+{n / 2}*cos(n*3.1)*min(1,t/0.4)',setsar=1"
               ",format=yuv420p[last];"
               # A front of light, brightest behind it, from the left edge to past the right one; then all white.
               f"color=white:s=320x180:r={FPS}:d={sec},format=rgba,geq=r=255:g='250+5*T/{sec}':b='235+20*T/{sec}'"
               f":a='255*clip((pow(clip((T-{sec - RUSH - HOLD:.2f})/{RUSH},0,1),1.6)*2.1*W-X-abs(Y-H*0.45)*0.6)/(W*0.9),0,1)',scale={W}:{H}[rush];"
               f"[last][rush]overlay=shortest=1,settb=1/{FPS}[s{i}]")
    print(f"{at:6.2f}  {shot}")
    at += sec
    graph.append(f"[{i}:v]trim=start={skip},setpts=(PTS-STARTPTS)/{speed},fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
                 f"crop={W}:{H},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=2,trim=duration={sec}" + (end or f",settb=1/{FPS}[s{i}]"))
graph.append("".join(f"[s{i}]" for i in range(len(SHOTS))) + f"concat=n={len(SHOTS)}:v=1:a=0[v]")
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args, "-filter_complex", ";".join(graph), "-map", "[v]", "-an", "-c:v", "libx264", "-preset",
                os.environ.get("PRESET", "medium"), "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], check=True)
print(f"{at:.1f} s", os.path.getsize(out) // 1024, "KB")
