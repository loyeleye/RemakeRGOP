# Shared helpers for the Part 2 boards after run 4 (maps thread, 1 Dec 2026). Drawn in code, 0 Spark.
import json, math
from collections import deque

class Grid:
    def __init__(s, x0, x1, y0, y1, fill):
        s.x0, s.x1, s.y0, s.y1 = x0, x1, y0, y1
        s.g = {(x, y): fill for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}
    def ok(s, x, y): return (x, y) in s.g
    def set(s, x, y, c):
        if (x, y) in s.g: s.g[x, y] = c
    def get(s, x, y): return s.g.get((x, y))
    def rect(s, xa, xb, ya, yb, c):
        for y in range(min(ya, yb), max(ya, yb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1): s.set(x, y, c)
    def rows(s): return [''.join(s.g[x, y] for x in range(s.x0, s.x1 + 1)) for y in range(s.y0, s.y1 + 1)]

def rows_get(rows, x0, y0):
    def get(x, y):
        i, j = y - y0, x - x0
        if 0 <= i < len(rows) and 0 <= j < len(rows[i]): return rows[i][j]
        return None
    return get

def flood(get, start, ok, closed=()):
    closed = {tuple(c) for c in closed}
    s = (round(start[0]), round(start[1]))
    if get(*s) is None or not ok(get(*s)) or s in closed: return {}
    dist = {s: 0}; q = deque([s])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            t = (x + dx, y + dy)
            if t in dist or t in closed: continue
            if get(*t) is not None and ok(get(*t)): dist[t] = dist[x, y] + 1; q.append(t)
    return dist

def sees(get, a, b, solid):
    # supercover line from a to b; True when no solid tile between them (ends excluded)
    (ax, ay), (bx, by) = a, b; n = max(abs(bx - ax), abs(by - ay)) * 4
    for k in range(1, n):
        u = k / n; t = (round(ax + (bx - ax) * u), round(ay + (by - ay) * u))
        if t in ((round(ax), round(ay)), (round(bx), round(by))): continue
        c = get(*t)
        if c is None or solid(c): return False
    return True

def cheb(a, b): return max(abs(a[0] - b[0]), abs(a[1] - b[1]))
def rt(p): return (round(p[0]), round(p[1]))
