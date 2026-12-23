// Set by tools/build.ts at bundle time.
/** True only in `npm run dev` builds: turns on the F1 bug-note window (src/client/devnotes.ts). */
declare const __DEV_NOTES__: boolean;
/** Where bug notes go: "server" (POST to npm run dev) or "artifact" (the Claude artifact's db). */
declare const __DEV_NOTES_SINK__: "server" | "artifact";
/** Short commit hash the client was built from, or "unknown". */
declare const __BUILD_COMMIT__: string;
