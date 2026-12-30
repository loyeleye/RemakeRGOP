#!/usr/bin/env python3
"""Draws the Part 3 city map mockup (tiles: x east, y south, the Fixer's door at (2,-3))
and puts it into the Part 3 page between <!--MAP--> markers."""
import sys

PAGE = sys.argv[1]
X0, Y0, X1, Y1 = -305, -252, 335, 222
W, H = X1 - X0, Y1 - Y0

C = dict(fx="#f0b254", pk="#7fc8a9", hu="#e0806c", fa="#a99be0", wa="#6fb3e0", be="#f6d98a")
o = []
a = o.append


def poly(pts, cls, extra=""):
    a(f'<polygon class="{cls}" points="{" ".join(f"{x},{y}" for x, y in pts)}" {extra}/>')


def text(x, y, s, cls="t2", extra=""):
    a(f'<text x="{x}" y="{y}" class="{cls}" {extra}>{s}</text>')


def district(n, key, x0, y0, x1, y1, title, sub, sub2=""):
    c = C[key]
    a(f'<g class="dist" style="--d:{c}">')
    a(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="9"/>')
    a(f'<circle class="badge" cx="{x0+11}" cy="{y0+12}" r="6.5"/>')
    a(f'<text class="bn" x="{x0+11}" y="{y0+15}" text-anchor="middle">{n}</text>')
    text(x0 + 21, y0 + 15.5, title, "t1")
    text(x0 + 8, y0 + 28, sub, "t2")
    if sub2:
        text(x0 + 8, y0 + 36.5, sub2, "t2")
    a('</g>')


def blank(x0, y0, x1, y1, l1="nothing planned", l2=""):
    a(f'<rect class="blank" x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="9"/>')
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    text(cx, cy - 2, "?", "q", 'text-anchor="middle"')
    text(cx, cy + 9, l1, "t3", 'text-anchor="middle"')
    if l2:
        text(cx, cy + 16, l2, "t3", 'text-anchor="middle"')


def spot(x, y, letter, label, dx=6, dy=2.2, anchor="start"):
    a(f'<rect class="spot" x="{x-3}" y="{y-3}" width="6" height="6" transform="rotate(45 {x} {y})"/>')
    text(x + dx, y + dy, label, "t3", f'text-anchor="{anchor}"')


a(f'<svg class="citymap" viewBox="{X0} {Y0} {W} {H}" role="img" aria-labelledby="map-title map-desc">')
a('<title id="map-title">A basic map of the lowgrounds city for Part 3</title>')
a('<desc id="map-desc">The order\'s walled city sits at the top centre with the lift just inside its small gate. '
  'The low city wraps round it to the west, south and east. Six numbered places are marked: the Fixer\'s row below the gate, '
  'the pickers\' quarter to the south-east, the hunters\' yard to the east, the fallen to the west under a wreck, the water side '
  'to the south-west, and the beacon far out to the north-east. Three blocks are left empty. A dashed box shows the part of the city that is built today.</desc>')
a('<defs>'
  '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="7" stroke="#2c3460" stroke-width="1.6"/></pattern>'
  '<radialGradient id="glow"><stop offset="0" stop-color="#f6d98a" stop-opacity=".95"/><stop offset=".35" stop-color="#f0b254" stop-opacity=".45"/><stop offset="1" stop-color="#f0b254" stop-opacity="0"/></radialGradient>'
  '<marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#a3a7c0"/></marker>'
  '</defs>')
a(f'<rect x="{X0}" y="{Y0}" width="{W}" height="{H}" class="lands"/>')
text(-296, -238, "THE WRECK LANDS", "cap")
text(-296, -229, "dark ground outside the city", "t3")

# the wreck field
poly([(70, 152), (300, 150), (335, 165), (335, 222), (40, 222)], "field")
text(190, 196, "The wreck field", "t1m", 'text-anchor="middle"')
text(190, 205, "where the pickers work at dusk", "t3", 'text-anchor="middle"')

# the low city's ground
poly([(-120, -183), (-205, -172), (-268, -128), (-288, -40), (-287, 50), (-268, 128), (-200, 150), (-60, 157),
      (90, 156), (236, 150), (290, 100), (302, 10), (298, -95), (262, -158), (165, -183), (130, -165), (-90, -165)], "city")

# roads: the road in and the water out, both to the south-west
a('<path class="road" d="M-26.5 14 V62 L-78 150 L-128 222"/>')
text(-104, 214, "the road in, from the yard", "t3")
a('<path class="water" d="M-112 44 C-160 58,-196 84,-232 122 S-270 190,-286 222"/>')
text(-276, 178, "the water runs out", "t3w")
text(-276, 185, "toward the depths", "t3w")

# streets (drafts beyond the built part)
a('<path class="street" d="M-287 0 H302"/>')
text(-204, -3.5, "the Fixer's street, carried on west", "t3")
text(82, -3.5, "and east", "t3")
a('<path class="street" d="M-103 -170 V-31 H143 V-170"/>')
text(84, -35.6, "the wall road", "t3")
for d in ("M108 0 V38", "M222 0 V-44", "M-182 0 V26", "M60 0 V46", "M-60 0 V46"):
    a(f'<path class="lane" d="{d}"/>')

# the order's walled city
a('<g class="inner">')
a('<rect class="wall" x="-90" y="-165" width="220" height="120" rx="6"/>')
text(-82, -152, "INSIDE THE WALL", "cap")
text(-82, -143.5, "section 2: the house and the night", "t3")
a('<rect class="in" x="-34" y="-84" width="74" height="33" rx="4"/>')
text(-29, -73, "the bright district", "t3")
a('<rect class="in" x="62" y="-98" width="60" height="46" rx="4"/>')
text(67, -87, "the poor quarter", "t3")
a('<rect class="in" x="66" y="-160" width="58" height="50" rx="4"/>')
text(71, -149, "the safe-light", "t3")
text(71, -142.5, "quarter", "t3")
a('<rect class="in house" x="20" y="-160" width="42" height="24" rx="3"/>')
text(25, -146, "the house", "t3h")
a('<path class="instreet" d="M-40 -124 H60"/>')
text(-38, -127.5, "the ward street", "t3")
a('<path class="instreet" d="M40 -68 H62"/>')
a('<path class="breach" d="M92 -165 H104"/>')
text(98, -170, "the breach", "t3", 'text-anchor="middle"')
a('</g>')
# the lift, just inside the gate
a('<circle cx="4.5" cy="-58" r="13" fill="url(#glow)"/>')
a('<circle cx="4.5" cy="-58" r="3.2" class="lift"/>')
text(11, -60.5, "the lift", "t3h")
a('<rect class="gate" x="1" y="-47.5" width="7" height="5"/>')
text(10, -36.5, "the gate", "t3h")

# wrecks overhead, drawn under the districts
for cx, cy, rx, ry, rot in ((-158, -92, 60, 36, -10), (176, 100, 84, 40, 6)):
    a(f'<ellipse class="wreck" cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({rot} {cx} {cy})"/>')

# the six places
a(f'<g class="dist" style="--d:{C["fx"]}"><rect x="-64" y="-43" width="142" height="73" rx="9"/>')
a('<circle class="badge" cx="-54" cy="-24" r="6.5"/><text class="bn" x="-54" y="-21" text-anchor="middle">1</text></g>')
text(-44, -20.5, "The Fixer's row", "t1")
text(-43, -10.5, "home, and built", "t2")
a('<rect class="built" x="-46" y="-43" width="92" height="57" rx="2"/>')
text(-43, 6.6, "built today:", "t3b")
text(-43, 11.8, "93 by 67 tiles", "t3b")
a('<circle class="pin" cx="2" cy="-3" r="2.4"/>')
text(6, -5.5, "the hub", "t3h")
a('<circle class="pin" cx="38" cy="-31" r="2.4"/>')
text(49, -31.5, "Zohra's", "t3h")
text(49, -26, "stall", "t3h")
district(2, "pk", 86, 40, 238, 142, "The pickers' quarter", "Fen's people, under a fallen island's shelf", "my pick for required")
district(3, "hu", 166, -150, 288, -46, "The hunters' yard", "the crew she blinded", "optional")
district(4, "fa", -208, -140, -108, -40, "The fallen", "people who fell and lived", "optional")
district(5, "wa", -274, 30, -98, 138, "The water side", "the porter's end of town", "optional, no story yet")

text(-158, -46, "a wreck overhead", "t3", 'text-anchor="middle"')
text(196, 136, "a wreck overhead", "t3", 'text-anchor="middle"')

# empty blocks
blank(-56, 48, 76, 146, "nothing planned", "south of the Fixer's street")
blank(-282, -124, -218, 18, "nothing", "planned")
blank(128, -20, 292, 30, "nothing planned, east of the Fixer's row")

# small things between
spot(-78, -31, "a", "people at the foot of the wall", -30, 9.5, "end")
spot(-103, -156, "b", "a cloaked figure on the wall road", -7, 2.2, "end")
spot(232, 147, "c", "the last lamp", 6, 2.2)
spot(-266, 74, "d", "the funnel, far off", 6, 2.2)
spot(-80, 0, "e", "Hob", 0, -6, "middle")

# the beacon: far out, shown in a box
a('<g class="inset">')
a('<rect x="188" y="-246" width="140" height="72" rx="6"/>')
a('<circle cx="224" cy="-206" r="26" fill="url(#glow)"/>')
a('<circle cx="224" cy="-206" r="19" class="ring"/>')
a('<circle cx="224" cy="-206" r="3" class="lift"/>')
a(f'<circle class="badge" style="--d:{C["be"]}" cx="200" cy="-235" r="6.5"/>')
a('<text class="bn" x="200" y="-232" text-anchor="middle">6</text>')
text(258, -224, "The beacon", "t1")
text(258, -214, "about 400 tiles", "t3")
text(258, -207.5, "beyond the wall", "t3")
text(258, -197, "not to scale", "t3")
text(258, -187, "my pick for required", "t2")
a('</g>')
a('<path class="bearing" d="M118 -178 L182 -208" marker-end="url(#arr)"/>')
text(132, -192, "north-east", "t3", 'transform="rotate(-26 132 -192)"')
a('<path class="bearing" d="M-270 -150 L-298 -162" marker-end="url(#arr)"/>')
text(-266, -150, "the west beacon, far off", "t3")
a('<path class="bearing" d="M-290 100 L-302 108" marker-end="url(#arr)"/>')

# Arc 2's events, as a layer that can be switched off
def pin(x, y, letter):
    a(f'<circle class="p2" cx="{x}" cy="{y}" r="5.2"/><text class="p2t" x="{x}" y="{y+2.4}" text-anchor="middle">{letter}</text>')

a('<g class="arc2">')
a('<ellipse class="fall" cx="-250" cy="-96" rx="25" ry="20"/>')
for x, y in ((70, 22), (228, 50), (278, -140), (-118, -130), (-108, 40)):
    pin(x, y, "A")
pin(30, 62, "B")
pin(142, -9, "C")
pin(-250, -96, "D")
pin(-22, -60, "E")
pin(-62, -100, "F")
text(-55, -98, "the vault, not placed", "t3")
pin(214, 50, "G")
pin(-120, 10, "H")
pin(30, -72, "R")
a('</g>')

# scale and north
a('<g class="scale"><path d="M-296 -208 H-196 M-296 -211 V-205 M-246 -210 V-206 M-196 -211 V-205"/>')
text(-190, -206, "100 tiles", "t3h")
a('<path d="M-296 -196 H-221 M-296 -199 V-193 M-221 -199 V-193"/>')
text(-215, -194, "one stretch of Part 2's road by day, about 75", "t3")
a('</g>')
a('<g class="north"><path d="M316 -150 V-128 M316 -150 l-3.5 7 M316 -150 l3.5 7"/></g>')
text(316, -154, "N", "t3h", 'text-anchor="middle"')
a('</svg>')
SVG = "\n".join(o)

CSS = """
/* the city map */
.mapbox{background:#0b0e1f;border:1px solid var(--line);border-radius:8px;overflow-x:auto}
.citymap{display:block;width:100%;min-width:900px;height:auto;font-family:var(--f-body)}
.citymap .lands{fill:#0b0e1f}
.citymap .city{fill:#161b36;stroke:#2c3460;stroke-width:1.2;stroke-linejoin:round}
.citymap .field{fill:url(#hatch);stroke:#2c3460;stroke-width:1;stroke-dasharray:3 3}
.citymap .road{fill:none;stroke:#8d7a55;stroke-width:4.2;stroke-linejoin:round;stroke-linecap:round}
.citymap .water{fill:none;stroke:#3f7fb0;stroke-width:5;stroke-linecap:round;opacity:.85}
.citymap .water.thin{stroke-width:2.6}
.citymap .street{fill:none;stroke:#3a4273;stroke-width:4.2;stroke-linejoin:round}
.citymap .lane{fill:none;stroke:#3a4273;stroke-width:2.4;stroke-dasharray:4 3}
.citymap .wall{fill:#1d2242;stroke:#d8cfb4;stroke-width:3}
.citymap .in{fill:#252b52;stroke:#3a4273;stroke-width:.8}
.citymap .in.house{fill:#3a3355;stroke:#f0b254;stroke-width:1.2}
.citymap .instreet{fill:none;stroke:#3a4273;stroke-width:3.4}
.citymap .breach{stroke:#0b0e1f;stroke-width:4.4}
.citymap .gate{fill:#f0b254}
.citymap .lift,.citymap .pin{fill:#f6d98a}
.citymap .dist rect{fill:color-mix(in srgb,var(--d) 20%,transparent);stroke:var(--d);stroke-width:1.6}
.citymap .badge{fill:var(--d)}
.citymap .bn{font-size:8px;font-weight:700;fill:#10142a}
.citymap .built{fill:none;stroke:#ece5d4;stroke-width:1.1;stroke-dasharray:4 3}
.citymap .blank{fill:none;stroke:#6f7699;stroke-width:1.2;stroke-dasharray:5 4}
.citymap .wreck{fill:#05060f;opacity:.34;stroke:#6f7699;stroke-width:.7;stroke-dasharray:2 3}
.citymap .spot{fill:#ece5d4}
.citymap .inset rect{fill:#10142a;stroke:#f6d98a;stroke-width:1;stroke-dasharray:4 3}
.citymap .ring{fill:none;stroke:#f6d98a;stroke-width:.7;stroke-dasharray:2 2}
.citymap .bearing{fill:none;stroke:#a3a7c0;stroke-width:1;stroke-dasharray:3 3}
.citymap .scale path,.citymap .north path{fill:none;stroke:#ece5d4;stroke-width:1.2}
.citymap text{fill:#ece5d4}
.citymap .t1{font-family:var(--f-display);font-size:10.5px}
.citymap .t1m{font-family:var(--f-display);font-size:10.5px;fill:#a3a7c0}
.citymap .t2{font-size:6.4px;fill:#d6d2c6}
.citymap .t3{font-size:5.6px;fill:#a3a7c0}
.citymap .t3h{font-size:5.6px;fill:#ece5d4;font-weight:600}
.citymap .t3b{font-size:5.4px;fill:#ece5d4}
.citymap .t3w{font-size:5.6px;fill:#8fc4ee}
.citymap .cap{font-size:5.6px;letter-spacing:.9px;font-weight:700;fill:#a3a7c0}
.citymap .q{font-family:var(--f-display);font-size:17px;fill:#6f7699}
.citymap .p2{fill:#e56bb0;stroke:#10142a;stroke-width:1}
.citymap .p2t{font-size:6.6px;font-weight:700;fill:#10142a}
.citymap .fall{fill:rgba(229,107,176,.14);stroke:#e56bb0;stroke-width:1;stroke-dasharray:3 3}
.arc2t{position:absolute;opacity:0;pointer-events:none}
.arc2l{display:inline-flex;align-items:center;gap:10px;cursor:pointer;align-self:flex-start;font-weight:600}
.arc2l::before{content:"";width:18px;height:18px;border:2px solid var(--muted);border-radius:4px;flex:none}
.arc2t:checked + .arc2l::before{background:#e56bb0;border-color:#e56bb0}
.arc2t:focus-visible + .arc2l{outline:2px solid var(--lantern);outline-offset:4px}
.arc2t:not(:checked) ~ .mapbox .arc2,.arc2t:not(:checked) ~ .arc2key{display:none}
.arc2key{background:var(--panel);border-radius:6px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.arc2key h3{color:#e56bb0}
.arc2key ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:8px 22px}
.arc2key li{display:flex;gap:10px;align-items:flex-start;font-size:.95rem}
.arc2key li i{font-style:normal;font-weight:700;font-size:.78rem;background:#e56bb0;color:#10142a;border-radius:50%;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex:none;margin-top:2px}
.arc2key small{color:var(--muted);font-size:.85rem}
.mapkey{display:flex;flex-wrap:wrap;gap:8px 20px;font-size:.88rem;color:var(--muted)}
.mapkey span{display:inline-flex;align-items:center;gap:8px}
.mapkey i{display:inline-block;width:22px;height:12px;border-radius:3px;flex:none}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.facts div{background:var(--panel);border-radius:6px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
.facts b{font-family:var(--f-display);font-weight:400;font-size:1.5rem;color:var(--lantern);line-height:1.15}
.facts span{font-size:.9rem;color:var(--muted)}
"""

SECTION = f"""<!--MAP-->
<section class="opt" id="map" style="--c:#f6d98a" aria-labelledby="map-h">
  <div class="opt-head"><span class="num">Map</span><h2 id="map-h">The city, as a basic map</h2><span class="tag pick">For Ladi's feedback · 30 Dec</span></div>
  <div class="col">
    <p>This is a first sketch to react to, and it is drawn to scale. The dashed white box is the whole city board that is built and played today. Everything round it is a guess at how far the city could run.</p>
    <p class="muted">Ladi's read of the six districts in words was "still too small for the city". The map leaves three blocks empty on purpose, so it is easy to say where the city should have more, or that the whole thing should be bigger.</p>
  </div>
  <input type="checkbox" id="arc2t" class="arc2t" checked><label for="arc2t" class="arc2l">Show where Arc 2's events would fall</label>
  <div class="mapbox">
{SVG}
  </div>
  <div class="arc2key">
    <h3>Arc 2 on this map</h3>
    <p class="muted" style="margin:0">The spine names Arc 2's events and mostly not their places. The placing is my reading, except where it says Ladi.</p>
    <ol>
      <li><i>A</i><span>Part 1. Hush tracks Solenne's glow and kills whoever sheltered them. Every district that opened a door to Rook in Arc 1.</span></li>
      <li><i>B</i><span>Part 1. "One street". <small>Not placed. An empty block could hold it.</small></span></li>
      <li><i>C</i><span>Part 1. The bounty buys a betrayal. <small>Not placed.</small></span></li>
      <li><i>D</i><span>Part 1. A neighbouring island falls burning into the city, and offspring follow its light in. <small>The event is Ladi's, 21 Nov. Where it lands is open: an empty block, or a district the player knows.</small></span></li>
      <li><i>E</i><span>Part 2. The order's offer, and Corvin's welcome. Rook lives on the order's side.</span></li>
      <li><i>F</i><span>Parts 2 and 3. The vault that holds the shard, and the heist that takes it back.</span></li>
      <li><i>G</i><span>Part 2. The drain. <small>Fen's district is Ladi's, 9 Dec. That it is the pickers' quarter is my draft.</small></span></li>
      <li><i>H</i><span>Part 3. Hob's tale, and the uprising, out in the low city's streets.</span></li>
      <li><i>R</i><span>Part 3. The refusal, at the lift.</span></li>
    </ol>
    <p class="muted" style="margin:0">Not on the map: "the edge" where Corvin steps off. I can't find a place for it in the notes.</p>
  </div>
  <div class="mapkey">
    <span><i style="background:color-mix(in srgb,#f0b254 30%,transparent);border:1.5px solid #f0b254"></i>A district with its own story (1 to 5)</span>
    <span><i style="border:1.5px dashed #ece5d4"></i>Built today</span>
    <span><i style="border:1.5px dashed #6f7699"></i>Empty: nothing planned</span>
    <span><i style="background:#1d2242;border:2px solid #d8cfb4"></i>The order's wall</span>
    <span><i style="background:#05060f;border:1px dashed #6f7699;border-radius:50%"></i>A wreck overhead</span>
    <span><i style="background:#ece5d4;width:9px;height:9px;transform:rotate(45deg);border-radius:0;margin:0 6px"></i>A small thing to find</span>
  </div>
  <div class="facts">
    <div><b>93 by 67</b><span>tiles: the city board that is built today</span></div>
    <div><b>about 590 by 340</b><span>tiles: the low city on this map, edge to edge</span></div>
    <div><b>about 25 times</b><span>the ground of today's board, once the wall's inside is taken out</span></div>
    <div><b>1.5 to 3 times</b><span>today's board: the size of each district as drawn</span></div>
  </div>
  <div class="reasons">
    <div class="reason"><b>What is fixed</b><span>The built board. The order's wall along its north edge, the small gate, and the lift just inside it. The beacon to the north-east, far out. The road coming in from the south-west. The water running out toward the depths.</span></div>
    <div class="reason"><b>What is my guess</b><span>How far the city runs, the shape of the wall, where each district sits, and every street outside the dashed box. Inside the wall the December boards fix only bearings, so that layout is rough too.</span></div>
    <div class="reason"><b>Why each district sits where it does</b><span>The pickers are on the side of the wreck field. The hunters are on the beacon's side, where offspring come from. The fallen live against the wall, as near the lift as they can get. The water side is the low end, where the water leaves.</span></div>
    <div class="reason"><b>What I have not worked out</b><span>How long it takes to walk across. The gameplay thread can turn tiles into time. Whether this is one board or several joined at the streets is the build thread's question.</span></div>
  </div>
</section>
<!--/MAP-->
"""

s = open(PAGE).read()
if "<!--MAP-->" in s:
    i, j = s.index("<!--MAP-->"), s.index("<!--/MAP-->") + len("<!--/MAP-->\n")
    s = s[:i] + SECTION + s[j:]
else:
    k = '<section class="opt" id="shape"'
    assert s.count(k) == 1
    s = s.replace(k, SECTION + "\n" + k)
if "/* the city map */" in s:
    i = s.index("\n/* the city map */")
    j = s.index("</style>", i)
    s = s[:i] + CSS + s[j:]
else:
    assert s.count("</style>") == 1
    s = s.replace("</style>", CSS + "</style>")
J = "{const a=el('a','',`<span class=\"dot\"></span>The map`);a.href='#map';a.style.setProperty('--c','#f6d98a');jump.appendChild(a);}\n"
if "a.href='#map'" not in s:
    k = "{const a=el('a','',`<span class=\"dot\"></span>Part 3 as it stands`)"
    assert s.count(k) == 1
    s = s.replace(k, J + k)
open(PAGE, "w").write(s)
print("ok", len(SVG))
