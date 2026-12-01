// node roadground.mjs BOARD.json ROAD.webp EARTH.webp OUT.glb : the border road's ground from its rows: road tiles in worn street stone, the rest earth
import { group, quad, write } from '../../crew-yard/models/proc.mjs'; import fs from 'fs';
const [bj, road, earth, out] = process.argv.slice(2); const J = JSON.parse(fs.readFileSync(bj)); const { x0, y0 } = J.frame;
const R = group(), E = group();
const sq = (g, x, z, h) => { const q = (a, b) => [[a, h, b], [a / 4, b / 4]]; quad(g, q(x - .5, z + .5), q(x + .5, z + .5), q(x + .5, z - .5), q(x - .5, z - .5)); };
J.rows.forEach((row, j) => [...row].forEach((ch, i) => { const x = x0 + i, z = y0 + j; if (ch === '#') return; if (ch === '.') sq(R, x, z, 0.012); else sq(E, x, z, 0); }));
await write(out, 'border-road-ground', { road: { g: R, tex: road }, earth: { g: E, tex: earth } });
