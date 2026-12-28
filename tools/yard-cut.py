#!/usr/bin/env python3
"""Cuts Part 2's yard film (FILMS.yard in src/engine/film.ts) from its takes: the offspring over the wall, to Solenne's light.

    python3 tools/yard-cut.py <takes folder> [out.mp4]

The takes folder (project files, sogni/lanternfall/production/story/yard-film/final-takes-15) holds one <shot>.mp4 for each shot
below, 24 frames a second with its own sound, and voices/ with the lines. Every join is a straight cut; the light that brings
Solenne in is inside s08 and their walk through the gate is s08b, and the shaking of the last shots inside s15b. The clip carries all its sound, the voices with it,
as Ladi approved it, so the page only shows the captions: the script prints where each shot and each line starts, for the
times in FILMS.yard. It ends on full white, where the board's own white takes over (RUN2.end.yard.gate.after.white).
Keep it under 25 MiB, the most a file on Cloudflare Workers may have.
"""
import glob, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FPS, W, H = 24, 1344, 768
# Shot, first and last second used, sound level, speed (under 1: slowed).
SHOTS = [
    ("s01", 0, 9.9, 1.5, 1), ("s02a", 0, 5, 1.2, 1), ("s03a", 0, 5.8, 1.2, 1), ("s03b", 0, 7.2, 1, 0.84), ("s04", 0.5, 7.8, 1.2, 1),
    ("s05", 0, 8.9, 1.3, 0.8), ("s06", 0, 5.3, 1, 1), ("s07", 0, 8, 0.7, 1), ("s08", 0, 12.79, 1, 1), ("s08b", 0, 4.29, 1, 1), ("s09", 0, 3.8, 1.2, 1),
    ("s09b", 0, 7.6, 1, 1), ("s10", 0, 6.9, 0.7, 1), ("s11", 0, 9.9, 1.2, 1), ("s11b", 0, 5.1, 1.2, 1), ("s12", 0.7, 5.5, 1.2, 1),
    ("s13", 0.1, 4.5, 1.2, 1), ("s13s", 0, 5.1, 1, 1), ("s13z", 5.6, 7.7, 1.2, 1), ("s14", 0.3, 5, 1.2, 1), ("s15b", 0, 244 / 24, 1, 1),
]
# Shots whose colour came out a little too bright or warm beside their neighbours (red, green, blue).
GRADE = {"s13": (0.9, 0.91, 0.95), "s13z": (0.9, 0.91, 0.95), "s14": (0.9, 0.91, 0.95)}
# A line's file in voices/, and when it starts in its shot (s; under 0: over the end of the shot before).
VOICES = [
    ("s01", 2.2), ("s02a", 0.7), ("s03a", 1.2), ("s03b", 4.8), ("s04", 1.9), ("s05", 0.9), ("s05-2", 5.7), ("s06", -0.6), ("s06-2", 2.45),
    ("s08-down-lads", 7.6), ("s13s", 0.35),
]
# The white the film ends on is held so long.
HOLD = 0.5

src, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "../public/film/yard.mp4")
frames = lambda sec: round(sec * FPS) / FPS
args, graph, starts, at = [], [], {}, 0.0
for i, (shot, a, b, level, speed) in enumerate(SHOTS):
    args += ["-i", os.path.join(src, f"{shot}.mp4")]
    last, cut = i == len(SHOTS) - 1, frames(b - a)
    sec, hold = frames(cut / speed), HOLD if last else 0
    starts[shot] = at
    print(f"{at:7.2f}  {shot}")
    r, g, bl = GRADE.get(shot, (1, 1, 1))
    graph.append(f"[{i}:v]trim={a}:{a + cut},setpts=(PTS-STARTPTS)/{speed},fps={FPS},trim=0:{sec},scale={W}:{H},setsar=1,colorchannelmixer=rr={r}:gg={g}:bb={bl}"
                 + (f",fade=t=out:st={sec - 0.65}:d=0.5:color=white,tpad=stop_mode=clone:stop_duration={HOLD}" if last else "") + f"[v{i}]")
    graph.append(f"[{i}:a]atrim={a}:{a + cut},asetpts=PTS-STARTPTS,atempo={speed},aresample=44100,aformat=channel_layouts=stereo,volume={level},"
                 f"apad,atrim=0:{sec + hold},afade=t=in:d=0.06,afade=t=out:st={sec - 0.08}:d=0.08[b{i}]")
    at += sec + hold
n = len(SHOTS)
graph.append("".join(f"[v{i}][b{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[v][bed]")
for j, (name, after) in enumerate(VOICES):
    args += ["-i", glob.glob(os.path.join(src, "voices", f"{name}.*"))[0]]
    start = starts[name.split("-")[0]] + after
    print(f"{start:7.2f}  line {name}")
    graph.append(f"[{n + j}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={int(start * 1000)}:all=1[a{j}]")
graph.append("".join(f"[a{j}]" for j in range(len(VOICES))) + f"amix=inputs={len(VOICES)}:normalize=0,apad,asplit[voice][key]")
# The shots' own sound dips under the voices.
graph.append("[bed][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[under]")
graph.append("[under][voice]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]")
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args, "-filter_complex", ";".join(graph), "-map", "[v]", "-map", "[a]", "-t", str(at), "-c:v", "libx264", "-preset",
                os.environ.get("PRESET", "slow"), "-crf", os.environ.get("CRF", "30"), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out], check=True)
print(f"{at:.2f} s", os.path.getsize(out) // 1024, "KB")
