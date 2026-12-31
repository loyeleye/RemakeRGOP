// The one picture in a bubble or the dialog box is used again for every speaker. A browser keeps painting an <img>'s old
// picture until its new one has loaded, so a new line opened with the last speaker's face on it (Ladi, 31 Dec).

const ahead = new Map<string, HTMLImageElement>();

/** Fetch a face before its line is up (the line is waiting its turn). Kept, so that it is there at once when it's shown. */
export function faceAhead(src: string) {
  if (src && !ahead.has(src)) ahead.set(src, Object.assign(new Image(), { src }));
}

/** Show `src` in a picture that may still hold another face: its place stays empty until the new face is here. "" hides it. */
export function showFace(img: HTMLImageElement, src: string) {
  img.hidden = !src;
  if (!src || img.getAttribute("src") === src) return;
  faceAhead(src);
  img.style.visibility = "hidden";
  img.decoding = "sync";
  img.onload = () => (img.style.visibility = "");
  img.src = src;
  // Already here: no empty frame.
  if (img.complete && img.naturalWidth) img.style.visibility = "";
}
