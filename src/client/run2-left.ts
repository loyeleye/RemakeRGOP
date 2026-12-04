// What an entrance prototype at the end of run 2 leaves in the yard for run 3 (the gameplay thread's ask, 2 Dec): Out of
// reach's broken cook-pot and cart wheel, and The walk's furrows. Kept for the page's life only: run 3 opened on its own
// has none. Plain stand-ins in their own colours, until the yard has pieces for them.
import * as THREE from "three";

export const LEFT_LOOK = { furrow: { w: 0.5, l: 2.2, color: "#070504", opacity: 0.8 } };
/** Where they lie, in the yard's own space (the brazier at its middle), as the ending last drew them. */
export const LEFT: { props: { x: number; z: number; kind: "pot" | "wheel" }[]; furrows: { x: number; z: number }[] } = { props: [], furrows: [] };

/** A mark its feet left as it was walked back: a dark strip on the ground. */
export function furrowMesh() {
  const K = LEFT_LOOK.furrow;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(K.w, K.l), new THREE.MeshBasicMaterial({ color: K.color, transparent: true, opacity: K.opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.PI / 4;
  return m;
}

/** A cook-pot or a cart wheel, whole and broken: plain stand-ins in their own colours. */
export function propPair(kind: "pot" | "wheel") {
  const iron = new THREE.MeshBasicMaterial({ color: "#74727d" }), wood = new THREE.MeshBasicMaterial({ color: "#a37443" });
  const whole = new THREE.Group(), broken = new THREE.Group();
  if (kind === "pot") {
    whole.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75).translate(0, 0.42, 0), iron));
    for (const [x, z, r] of [[-0.35, 0.1, 0.4], [0.3, -0.25, 1.9], [0.15, 0.4, 3.3]] as const) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 4, 0, Math.PI * 0.7, Math.PI * 0.45, Math.PI * 0.5), iron);
      p.position.set(x, 0.12, z), p.rotation.set(1.3, r, 0);
      broken.add(p);
    }
  } else {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 18), wood);
    rim.position.set(0, 0.6, 0), (rim.rotation.x = -0.25);
    whole.add(rim);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.06), wood);
      sp.position.copy(rim.position), sp.rotation.set(-0.25, 0, (i * Math.PI) / 4);
      whole.add(sp);
    }
    for (const [x, z, r, a] of [[-0.3, 0.1, 0.3, 2.2], [0.35, -0.2, 2.4, 1.8]] as const) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 10, a), wood);
      arc.position.set(x, 0.07, z), arc.rotation.set(-Math.PI / 2, 0, r);
      broken.add(arc);
    }
    for (const [x, z, r] of [[0.1, 0.35, 0.7], [-0.45, -0.3, 2], [0.5, 0.3, 1.2]] as const) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), wood);
      sp.position.set(x, 0.05, z), (sp.rotation.y = r);
      broken.add(sp);
    }
  }
  return { whole, broken };
}


/** Everything left, as run 3 finds it; null if the ending left nothing. */
export function leftGroup() {
  if (!LEFT.props.length && !LEFT.furrows.length) return null;
  const g = new THREE.Group();
  for (const q of LEFT.props) {
    const b = propPair(q.kind).broken;
    b.position.set(q.x, 0, q.z);
    g.add(b);
  }
  for (const f of LEFT.furrows) {
    const m = furrowMesh();
    m.position.set(f.x, 0.04, f.z);
    g.add(m);
  }
  return g;
}
