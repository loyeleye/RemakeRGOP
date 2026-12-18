import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { clearLoadFailures, loadState, standInDone, tryStandIn } from "../src/client/loading.js";

const mgr = THREE.DefaultLoadingManager;
/** What a loader does when a file doesn't come: it can report the failure twice. */
function fail(url: string) {
  mgr.itemStart(url);
  mgr.itemError(url);
  mgr.itemError(url);
}

describe("map pieces that didn't load", () => {
  it("a piece whose second copy arrives is not reported", () => {
    clearLoadFailures();
    fail("models/town/house.glb");
    tryStandIn("models/town/house.glb", "models/town/house.glb.txt");
    mgr.itemEnd("models/town/house.glb");
    expect(loadState().busy).toBe(true);
    standInDone("models/town/house.glb.txt", true);
    expect(loadState().failed).toEqual([]);
    expect(loadState().busy).toBe(false);
  });

  it("a piece with no copy at all is reported once", () => {
    clearLoadFailures();
    fail("models/town/mill.glb");
    tryStandIn("models/town/mill.glb", "models/town/mill.glb.txt");
    mgr.itemError("models/town/mill.glb");
    mgr.itemEnd("models/town/mill.glb");
    standInDone("models/town/mill.glb.txt", false);
    expect(loadState().failed).toEqual(["town/mill.glb.txt"]);
  });

  it("a file with no second copy is still reported", () => {
    clearLoadFailures();
    mgr.itemStart("textures/sand.webp");
    mgr.itemError("textures/sand.webp");
    mgr.itemEnd("textures/sand.webp");
    expect(loadState().failed).toEqual(["textures/sand.webp"]);
  });
});
