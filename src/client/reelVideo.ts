// The Myth Reel as recorded clips. The splash used to draw every shrine live, which meant
// downloading three.js's models and textures and building each shrine before anything moved.
// Now it plays one short video per beat (tools/reel-capture.cjs records them from the live
// renderer), so the splash moves as soon as the first clip arrives. Two <video>s take turns:
// one plays while the other loads the next clip, then they cross-fade.

export interface ReelVideo {
  /** Show the reel and run it, carrying on from the last beat shown. */
  start(): void;
  /** Hide it and stop downloading (a room opened). */
  stop(): void;
}

export function reelVideo(
  host: HTMLElement,
  count: number,
  /** Beat i's clip (picked afresh each time it's loaded); its poster is the same name in .jpg. */
  clip: (i: number) => string,
  beatMs: number,
  onBeat: (i: number) => void,
  onFirstFrame: () => void,
): ReelVideo {
  const make = () => {
    const v = document.createElement("video");
    v.className = "reelclip";
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.setAttribute("aria-hidden", "true");
    host.prepend(v);
    return v;
  };
  const vids = [make(), make()];
  let cur = 0;
  let beat = -1;
  let timer = 0;
  let running = false;
  let firstSeen = false;
  const load = (v: HTMLVideoElement, i: number) => {
    const src = clip(i);
    v.poster = src.replace(/\.mp4$/, ".jpg");
    v.src = src;
    v.load();
  };
  vids[0]!.addEventListener("playing", () => {
    if (firstSeen) return;
    firstSeen = true;
    onFirstFrame();
  }, { once: true });

  const next = () => {
    if (!running) return;
    beat = (beat + 1) % count;
    const v = vids[cur]!;
    v.currentTime = 0;
    // A phone on low power may refuse to autoplay: the poster still shows and the captions run.
    void v.play().catch(() => undefined);
    v.classList.add("on");
    const other = vids[1 - cur]!;
    other.classList.remove("on");
    // Let the old clip fade out before it starts loading the next one.
    setTimeout(() => {
      if (!running) return;
      other.pause();
      load(other, (beat + 1) % count);
    }, 900);
    onBeat(beat);
    cur = 1 - cur;
    timer = window.setTimeout(next, beatMs);
  };

  return {
    start() {
      if (running) return;
      running = true;
      document.body.classList.add("reelvid");
      if (beat < 0) load(vids[0]!, 0);
      else load(vids[cur]!, (beat + 1) % count);
      next();
    },
    stop() {
      if (!running) return;
      running = false;
      clearTimeout(timer);
      document.body.classList.remove("reelvid");
      for (const v of vids) (v.pause(), v.classList.remove("on"));
    },
  };
}
