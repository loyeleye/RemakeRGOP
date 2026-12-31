#!/usr/bin/env python3
"""The second city map for Lanternfall Arc 1 Part 3: bigger, more districts, laid out with Arc 2 in mind.
Tiles: x east, y south, the Fixer's door at (2,-3). Writes its section into the Part 3 page between <!--MAP2--> markers."""
import sys

PAGE = sys.argv[1]
X0, Y0, X1, Y1 = -835, -512, 850, 505
W, H = X1 - X0, Y1 - Y0
HOME, LIVE, EDGE, SCAR = "#f0b254", "#7fc8a9", "#6fb3e0", "#e0806c"

# n, colour, rect, map name, map sub-lines, required pick
D = [
    (1, HOME, (-90, -44, 100, 48), "Fixer's row", [], False),
    (2, LIVE, (122, -44, 292, 72), "Lamp line", ["makers of shutters", "and hoods"], False),
    (3, LIVE, (-272, 12, -112, 112), "Stores", ["carriers"], False),
    (4, LIVE, (-352, -176, -190, -60), "Tally yard", ["where light is counted"], False),
    (5, EDGE, (-352, -312, -190, -192), "The fallen", ["people who fell,", "and lived"], False),
    (6, SCAR, (-552, -336, -382, -186), "Burnt streets", ["burned about", "twenty years ago"], False),
    (7, EDGE, (-532, 92, -292, 262), "Dye works", ["washers and dyers", "of hood cloth"], False),
    (8, LIVE, (-262, 122, -72, 272), "Road mouth", ["carters, crews, inns"], False),
    (9, EDGE, (202, 172, 422, 322), "Pickers' quarter", ["Fen's people", "they work the wreck field"], False),
    (10, EDGE, (442, -172, 612, -22), "Hunters' yard", ["the crew she once blinded"], False),
    (11, SCAR, (449, 42, 628, 202), "Drained district", ["its light already taken"], False),
    (12, LIVE, (-42, 112, 162, 272), "Low rows", ["where most people live"], False),
    (13, LIVE, (272, -252, 432, -102), "Edge watch", ["tenders of the", "outer lamps"], False),
    (14, LIVE, (-560, -150, -380, 60), "Growing halls", ["food grown in sealed", "hulls, under", "rationed lamps"], False),
    (15, LIVE, (298, 14, 436, 150), "The Bazaar", ["stalls, drink, games", "loud, dimly lit"], False),
]

STORY = {5, 9, 10, 13, 14, 15}

o = []
a = o.append


def text(x, y, s, cls="s", extra=""):
    a(f'<text x="{x}" y="{y}" class="{cls}" {extra}>{s}</text>')


def pin(x, y, letter):
    a(f'<circle class="p2" cx="{x}" cy="{y}" r="11"/><text class="p2t" x="{x}" y="{y+5}" text-anchor="middle">{letter}</text>')


a(f'<svg class="citymap big" viewBox="{X0} {Y0} {W} {H}" role="img" aria-labelledby="map2-title map2-desc">')
a('<title id="map2-title">The second map of the lowgrounds city</title>')
a('<desc id="map2-desc">A larger city than the first map. The order\'s walled precinct is in the upper middle, with the lift inside its small south gate. The ranking house stands in the low city to the north-east, on the beacon\'s side, joined to the lift by a covered way. '
  'Fifteen numbered districts wrap it on the west, south and east. Outside lie the wreck field to the south-east, '
  'old ruins to the west, and the beacon far to the north-east. Letters mark where Arc 2\'s events would fall. The table below the map lists every district.</desc>')
a('<defs>'
  '<pattern id="hatch2" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="16" stroke="#2c3460" stroke-width="3.4"/></pattern>'
  '<radialGradient id="glow2"><stop offset="0" stop-color="#f6d98a" stop-opacity=".95"/><stop offset=".35" stop-color="#f0b254" stop-opacity=".45"/><stop offset="1" stop-color="#f0b254" stop-opacity="0"/></radialGradient>'
  '<marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#a3a7c0"/></marker>'
  '</defs>')
a(f'<rect x="{X0}" y="{Y0}" width="{W}" height="{H}" class="lands"/>')
text(-822, -488, "THE WRECK LANDS", "cap")

# the outskirts: a band of ground outside the city for extra quests
a('<polygon class="band" points="-214,-447 -484,-469 -690,-435 -738,-232 -729,54 -693,326 -568,394 -244,407 68,394 236,459 512,459 625,342 769,277 783,2 769,-235 670,-316 524,-378 356,-428 254,-447 -208,-447"/>')
text(-600, -418, "THE OUTSKIRTS", "capb")
text(-600, -401, "a band outside the city for extra quests", "s")
a('<polygon class="field" points="250,378 640,310 770,330 720,446 260,460"/>')
text(500, 418, "The wreck field", "tm", 'text-anchor="middle"')
for x, y, w, h in ((-722, -80, 26, 44), (-690, -44, 18, 30), (-726, -4, 34, 20), (-684, 14, 22, 36), (-712, -126, 20, 26)):
    a(f'<rect class="ruin" x="{x}" y="{y}" width="{w}" height="{h}" rx="3"/>')
text(-704, 82, "The old", "tm")
text(-704, 103, "stones", "tm")

# the low city's ground
a('<polygon class="city" points="-175,-345 -400,-362 -572,-336 -612,-180 -604,40 -574,250 -470,302 -200,312 60,302 200,352 430,352 524,262 644,212 656,0 644,-182 562,-244 440,-292 300,-292 215,-280 -170,-280"/>')

# road in, and water out
a('<path class="road" d="M-26.5 14 V72 L-98 132 L-148 272 L-232 505"/>')
text(-204, 488, "the road in", "s")
a('<path class="water" d="M-282 102 C-362 132,-442 192,-522 262 S-700 400,-830 478"/>')
text(-640, 470, "the water runs out toward the depths", "sw")

# streets
a('<path class="street" d="M-606 0 H654"/>')
text(438, -10, "the Fixer's street", "s")
a('<path class="street" d="M-186 -300 V-40"/><path class="street" d="M226 -296 V-44"/>')
for d in ("M-270 -60 V0", "M-530 -186 V0", "M-410 0 V92", "M-166 112 V122", "M60 48 V112", "M232 72 V172", "M352 -102 V0", "M162 190 H202"):
    a(f'<path class="lane" d="{d}"/>')

# the travel line, under the districts
a('<g class="travel"><path class="tline" d="M-370 92 V0 H566 M-270 0 V-60 M-166 0 V122 M60 0 V112 M232 0 V172 M352 0 V-102"/></g>')

# the order's precinct
a('<rect class="wall" x="-170" y="-280" width="380" height="235" rx="8"/>')
text(-156, -256, "INSIDE THE WALL", "cap")
for x, y, w, h, l1, l2, cls in (
        (-44, -122, 118, 70, "the bright district", "", "in"),
        (-156, -150, 92, 84, "Corvin's hall", "", "in"),
        (-156, -244, 92, 74, "the vault", "", "in"),
        (100, -272, 98, 92, "the safe-light", "quarter", "in"),
        (96, -150, 102, 92, "the poor", "quarter", "in")):
    a(f'<rect class="{cls}" x="{x}" y="{y}" width="{w}" height="{h}" rx="5"/>')
    text(x + 8, y + 18, l1, "sh" if "house" in cls else "s")
    if l2:
        text(x + 8, y + 33, l2, "s")
a('<path class="instreet" d="M-40 -190 H100"/>')
text(-36, -197, "the ward street", "s")
a('<path class="cway" d="M446 -200 H437 V-51 H22 L9 -62"/>')
text(300, -57, "the covered way", "s")
a('<rect class="in house" x="446" y="-246" width="92" height="60" rx="5"/>')
text(454, -228, "the house", "sh")
a('<circle cx="4.5" cy="-66" r="26" fill="url(#glow2)"/><circle cx="4.5" cy="-66" r="6" class="lift"/>')
text(16, -78, "the lift", "sh")
a('<rect class="gate" x="-2" y="-49" width="13" height="8"/>')
a('<rect class="gate" x="-174" y="-168" width="8" height="16"/>')
text(18, -54, "the small gate", "s")
text(-158, -155, "the great gate", "s")

# districts
for n, c, (x0, y0, x1, y1), name, subs, req in D:
    a(f'<g class="dist" style="--d:{c}"><rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="12"/>')
    if n == 1:
        bx, by, tx, ty = x0 + 16, y1 - 15, x0 + 32, y1 - 9
    else:
        bx, by, tx, ty = x0 + 18, y0 + 20, x0 + 35, y0 + 26.5
    if n in STORY:
        a(f'<circle class="story" cx="{bx}" cy="{by}" r="15.5"/>')
    a(f'<circle class="badge" cx="{bx}" cy="{by}" r="11.5"/><text class="bn" x="{bx}" y="{by+5}" text-anchor="middle">{n}</text></g>')
    text(tx + (5 if n in STORY else 0), ty, name + (" ★" if req else ""), "t")
    for i, s in enumerate(subs):
        text(x0 + 12, y0 + (70 if n == 2 else 49) + i * 16, s, "s2")
# what is built today
a('<rect class="built" x="-46" y="-43" width="92" height="57" rx="2"/>')
text(-41, -27, "built today", "sb")
a('<circle class="pin" cx="2" cy="-3" r="4"/>')
text(9, -7, "the hub", "sh")

# the beacon
a('<g class="inset"><rect x="586" y="-504" width="256" height="104" rx="8"/></g>')
a('<circle cx="638" cy="-452" r="40" fill="url(#glow2)"/><circle cx="638" cy="-452" r="28" class="ring"/><circle cx="638" cy="-452" r="5" class="lift"/>')
text(690, -468, "The beacon ★", "t")
text(690, -448, "about 400 tiles", "s")
text(690, -432, "out from the city", "s")
text(690, -412, "not to scale", "s")
a('<path class="bearing" d="M520 -256 L596 -420" marker-end="url(#arr2)"/>')
a('<path class="bearing" d="M-768 -296 L-826 -318" marker-end="url(#arr2)"/>')
text(-828, -352, "the west beacon,", "s")
text(-828, -338, "far off", "s")

# optional places: small things to find, always shown
def spot(x, y, label, dx=12, dy=4.5, anchor="start"):
    a(f'<rect class="spot" x="{x-6}" y="{y-6}" width="12" height="12" transform="rotate(45 {x} {y})"/>')
    text(x + dx, y + dy, label, "s", f'text-anchor="{anchor}"')

spot(436, 338, "the last lamp")
spot(-592, 196, "the funnel, far off", -12, 4.5, "end")
spot(-186, -326, "a cloaked figure on the wall road", 14, 4.5)
spot(-110, -37, "the wall's foot", -12, 4.5, "end")
spot(180, 296, "the street children's den", -12, 4.5, "end")

# places inside districts, added 30 Dec: how the city lives
def lore(x, y, label):
    a(f'<circle class="lore" cx="{x}" cy="{y}" r="6"/>')
    text(x + 12, y + 4.5, label, "sh")

lore(-534, -232, "where the dead lie")
lore(-336, -212, "a shrine to the sky")
lore(220, 268, "who taught Fen to hide")
text(232, 287, "kept for Arc 2", "s")

# extra quests out in the band
def xq(x, y):
    a(f'<rect class="xq" x="{x-8}" y="{y-8}" width="16" height="16" transform="rotate(45 {x} {y})"/>')

xq(-640, -20)
xq(-690, 134)
text(-704, 160, "a camp taken", "sh")
text(-704, 175, "by offspring", "sh")
xq(-590, 352)
text(-574, 357, "the outfall", "sh")
xq(640, 372)
xq(400, -330)
text(416, -325, "the drowned canal", "sh")
xq(60, -372)
text(76, -374, "the ground under", "sh")
text(76, -359, "the north wall", "sh")
xq(716, -60)
text(690, -34, "the hunters'", "sh")
text(690, -19, "old ground", "sh")

# travel stops (their line is drawn earlier, under the districts)
a('<g class="travel">')
for x, y in ((84, 0), (-270, -60), (-370, 92), (-166, 122), (60, 112), (232, 172), (352, -102), (566, 0)):
    a(f'<circle class="stop" cx="{x}" cy="{y}" r="9"/><path class="spoke" d="M{x-9} {y} H{x+9} M{x} {y-9} V{y+9}"/><circle class="hubcap" cx="{x}" cy="{y}" r="2.6"/>')
a('</g>')

# Arc 2
a('<g class="arc2">')
a('<ellipse class="fall" cx="-470" cy="-4" rx="62" ry="28"/>')
pin(-470, -4, "D")
pin(-404, -208, "B")
pin(590, -44, "C")
pin(-84, -86, "E")
pin(-84, -190, "F")
pin(400, 300, "G")
pin(140, 134, "H")
pin(-212, -82, "U")
pin(-26, -70, "R")
a('</g>')

# scale and north
a('<g class="scale"><path d="M560 492 H660 M560 486 V498 M610 488 V496 M660 486 V498"/></g>')
text(672, 497, "100 tiles: 35 to 60 s on foot", "sh")
a('<g class="north"><path d="M822 -350 V-306 M822 -350 l-7 14 M822 -350 l7 14"/></g>')
text(822, -358, "N", "sh", 'text-anchor="middle"')
a('</svg>')
SVG = "\n".join(o)

ROWS = [
    # n, colour, name, who, arc1, arc2, settled
    (1, HOME, "The Fixer's row", "The Fixer and his porter. The inn where Fen's mother waited. The small gate.",
     "Home. The sale is struck here, and it fills as he gets to know the city.",
     "Hush comes to the doors that sheltered them.",
     "Built. Ladi approved the plan on 1 Dec."),
    (2, LIVE, "The lamp line", "Zohra the shutter-maker and her niece Dounia. Shopkeepers whose trade is keeping light small.",
     "Rook's own trade turned upside down. At home he made light carry. Here people pay to hide it.",
     "A street that knows how to go dark, which matters when Hush hunts by glow.",
     "Zohra, Dounia and six shops are built at its near end. The rest is my draft."),
    (3, LIVE, "The stores", "The porter and his son. Carriers. The bell tower.",
     "Carrying work, as in Part 2. He sees what the order sends for.",
     "The city fractures here first: these people are paid by the order.",
     "The warehouse and its bell are built. The son is a casting note Ladi hasn't judged."),
    (4, LIVE, "The tally yard", "The order's hired units, their clerks, and people queuing with their district's light.",
     "He watches a district bring what it owes and be told it is short. This is where the player learns what tribute is.",
     "The drained light is counted here. The uprising gathers here before it goes to the gate.",
     "Tribute, the hired units and the ledger are settled. The yard and the great gate are my draft."),
    (5, EDGE, "The fallen", "People who fell from the sky and lived, and the families who took them in. A shrine to the sky, where people say what they believe about it.",
     "Rook is not the only one. One still says the creed and one curses it. All of them have tried the lift.",
     "The burning island could come down beside them. They would know its braziers, as Rook does.",
     "Ladi, 4 Dec: others have fallen, and some were taken in."),
    (6, SCAR, "The burnt streets", "Almost nobody. One street is still lived in, by people who won't say what burned the rest. The city's dead lie at its edge, with no lamps lit for them.",
     "Seen and not explained.",
     "\"One street\". It is the district that burned when Solenne forced her way in.",
     "Her history is Ladi's (28 Nov) and stays hidden until late Arc 2. Ladi set it at about twenty years ago (30 Dec). Making it a place is my draft."),
    (7, EDGE, "The dye works", "Washers and dyers of hood cloth. The city's water runs out here.",
     "The far sight of the funnel. They know who buys small hoods, and they don't say.",
     "Hush leans on them to find the hidden bright children.",
     "My draft. The water's direction is Ladi's (3 Dec)."),
    (8, LIVE, "The road mouth", "Carters, inns, and the crews who go out into the wreck lands.",
     "News from outside, and the way out to the beacon.",
     "Where Rook and Solenne's Arc 2 crew comes together, and where the chase leaves the city.",
     "The road in is built. The rest is my draft."),
    (9, EDGE, "The pickers' quarter", "Fen, his mother and their neighbours. Hidden bright children with street names. Whoever taught Fen to hide his glow, who is kept for Arc 2.",
     "Doors shut on him until Fen introduces him. Fen stays behind, because his mother won't have him on the field. Rook goes out with the pickers and sees his own sky for sale.",
     "The drain. \"Mister?\"",
     "Ladi, 9 Dec: Fen's district is the one drained, and it is not the Fixer's street. Ladi, 30 Dec: Fen introduces him and stays off the field, and the player can find Fen in Part 3."),
    (10, EDGE, "The hunters' yard", "The crew Solenne blinded for several days and barred from her ground, their bright leader, his wife and child. They can see again.",
     "How hated she is, told by people with a reason.",
     "The bounty buys a betrayal. They have the motive.",
     "Ladi's lore, 28 Nov and 3 Dec. The betrayal being theirs is my draft."),
    (11, SCAR, "The drained district", "A few who stayed. Dead lamps, and nightshades at its edges.",
     "He walks through what a drain leaves behind, before anyone asks him to do one.",
     "It is why the drain in Part 2 is done \"knowing\".",
     "Ladi: the order drains districts. A district already drained is my draft."),
    (12, LIVE, "The low rows", "Ordinary homes. Hob, the storyteller who tinkers.",
     "The city's everyday life. Doors shut at the curfew bell.",
     "Hob's tale, and the first streets to rise.",
     "Hob is in the bible for Arc 2 Part 3. The rows are my draft."),
    (13, LIVE, "The edge watch", "The people who tend the outer lamps and keep them low.",
     "Lamplighters, doing his trade the low city's way. They know the beacon is going unfed.",
     "The first to see the island coming down, and what follows it in.",
     "My draft."),
    (14, LIVE, "The growing halls", "Growers who raise the city's food inside sealed hulls, under rationed lamps.",
     "Where the city spends light in place of hiding it. Rook, who made light carry at home, sees what one lamp is worth here.",
     "The burning island could fall here (D). The city goes hungry, and the order's offer is harder to refuse.",
     "My draft. On the map on Ladi's go, 30 Dec. Nothing in the lore settles how the city eats."),
    (15, LIVE, "The Bazaar", "Stalls under an upturned hull, where people trade, drink and play games. It is loud and dimly lit. Light is rationed and sound is free, so music is what people here can be generous with.",
     "The city at ease. People from every district pass through, so it is a place to overhear things.",
     "The loudest place in the city, beside the drained district, its quietest. Where the bounty gets talked about.",
     "The name is Ladi's, and so is loud but dimly lit (30 Dec). The rest is my draft."),
]
INNER = [
    ("Inside the wall", "The lift and the bright district. Corvin's hall. The vault. The ward street, the safe-light quarter and the poor quarter.",
     "He is sold at the small gate, sees the lift's foot, and is walked out again down the covered way. Solenne stays inside.",
     "Rook lives here in Part 2. The offer, the vault, the heist, and the refusal at the lift.",
     "The December boards fix the lift, the bright district, the poor quarter, the ward street and the safe-light quarter by bearing. The hall and the vault's places are my draft."),
    ("Outside the city", "The outskirts band and its extra quests. Beyond it, the beacon ★ to the north-east.",
     "The beacon is the one required town quest (Ladi, 30 Dec).",
     "The island falls in from outside. The chase goes out.",
     "Ladi picked a lively city with eerie ruins in the outskirts (Nov). The beacon's distance is Ladi's (3 Dec)."),
]
tr = []
for n, c, name, who, a1, a2, st in ROWS:
    tr.append(f'<tr><th><span class="dn" style="background:{c}">{n}</span>{name}</th><td>{who}</td><td>{a1}</td><td>{a2}</td><td class="muted">{st}</td></tr>')
for name, who, a1, a2, st in INNER:
    tr.append(f'<tr><th>{name}</th><td>{who}</td><td>{a1}</td><td>{a2}</td><td class="muted">{st}</td></tr>')
TABLE = "\n".join(tr)

CSS = """
/* the second city map */
.citymap.big{min-width:1100px}
.citymap.big .t{font-family:var(--f-display);font-size:19px}
.citymap.big .tm{font-family:var(--f-display);font-size:19px;fill:#a3a7c0}
.citymap.big .s{font-size:12.5px;fill:#a3a7c0}
.citymap.big .s2{font-size:13px;fill:#d6d2c6}
.citymap.big .sh{font-size:12.5px;fill:#ece5d4;font-weight:600}
.citymap.big .sb{font-size:11.5px;fill:#ece5d4}
.citymap.big .sw{font-size:12.5px;fill:#8fc4ee}
.citymap.big .cap{font-size:12px;letter-spacing:2px;font-weight:700;fill:#a3a7c0}
.citymap.big .q{font-family:var(--f-display);font-size:38px;fill:#6f7699}
.citymap.big .bn{font-size:14px}
.citymap.big .p2t{font-size:13px}
.citymap.big .p2{stroke-width:1.6}
.citymap.big .city{stroke-width:2.4}
.citymap.big .road{stroke-width:8}
.citymap.big .water{stroke-width:9}
.citymap.big .street{stroke-width:7}
.citymap.big .lane{stroke-width:4.4;stroke-dasharray:8 6}
.citymap.big .wall{stroke-width:5}
.citymap.big .in{stroke-width:1.4}
.citymap.big .in.house{stroke-width:2.2}
.citymap.big .instreet{stroke-width:6}
.citymap.big .breach{stroke-width:7}
.citymap.big .cway{fill:none;stroke:#d8cfb4;stroke-width:5;stroke-dasharray:10 5;opacity:.8}
.citymap.big .dist rect{stroke-width:2.6}
.citymap.big .story{fill:none;stroke:#f0b254;stroke-width:2.6}
.citymap.big .lore{fill:#10142a;stroke:#ece5d4;stroke-width:2.4}
.citymap.big .built{stroke-width:2;stroke-dasharray:7 5}
.citymap.big .blank{stroke-width:2;stroke-dasharray:9 7}
.citymap.big .ruin{fill:#1a1f3c;stroke:#6f7699;stroke-width:1.4;stroke-dasharray:4 4}
.citymap.big .field{fill:url(#hatch2);stroke-width:2;stroke-dasharray:6 6}
.citymap.big .inset rect{stroke-width:2;stroke-dasharray:8 6}
.citymap.big .ring{stroke-width:1.4;stroke-dasharray:4 4}
.citymap.big .bearing{stroke-width:2;stroke-dasharray:6 6}
.citymap.big .scale path,.citymap.big .north path{stroke-width:2.4}
.citymap.big .fall{stroke-width:2;stroke-dasharray:6 6}
.citymap.big .spot{fill:#ece5d4}
.citymap.big .band{fill:#0f1329;stroke:#f0b254;stroke-width:1.6;stroke-dasharray:3 9;stroke-linejoin:round;stroke-opacity:.7}
.citymap.big .xq{fill:#10142a;stroke:#f0b254;stroke-width:2.6}
.citymap.big .capb{font-size:12px;letter-spacing:2px;font-weight:700;fill:#f0b254}
.citymap.big .tline{fill:none;stroke:#f0b254;stroke-width:3.4;stroke-dasharray:2 7;stroke-linecap:round}
.citymap.big .stop{fill:#f0b254;stroke:#10142a;stroke-width:1.6}
.citymap.big .spoke{stroke:#10142a;stroke-width:1.8}
.citymap.big .hubcap{fill:#10142a}
.t-trav:checked ~ .togs .l-trav::before{background:var(--lantern);border-color:var(--lantern)}
.t-trav:focus-visible ~ .togs .l-trav{outline:2px solid var(--lantern);outline-offset:4px}
.t-trav:not(:checked) ~ .mapbox .travel{display:none}
.tog{position:absolute;opacity:0;pointer-events:none}
.togs{display:flex;flex-wrap:wrap;gap:10px 28px}
.togs label{display:inline-flex;align-items:center;gap:10px;cursor:pointer;font-weight:600}
.togs label::before{content:"";width:18px;height:18px;border:2px solid var(--muted);border-radius:4px;flex:none}
.t-arc:checked ~ .togs .l-arc::before{background:#e56bb0;border-color:#e56bb0}
.t-zoom:checked ~ .togs .l-zoom::before{background:var(--lantern);border-color:var(--lantern)}
.t-arc:focus-visible ~ .togs .l-arc,.t-zoom:focus-visible ~ .togs .l-zoom{outline:2px solid var(--lantern);outline-offset:4px}
.t-arc:not(:checked) ~ .mapbox .arc2,.t-arc:not(:checked) ~ .arc2line{display:none}
.t-zoom:checked ~ .mapbox .citymap{width:2100px}
.arc2line{font-size:.92rem;color:var(--muted);display:flex;flex-wrap:wrap;gap:6px 18px}
.arc2line span{display:inline-flex;gap:7px;align-items:center}
.arc2line i{font-style:normal;font-weight:700;font-size:.74rem;background:#e56bb0;color:#10142a;border-radius:50%;width:19px;height:19px;display:inline-flex;align-items:center;justify-content:center;flex:none}
.dn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;color:#10142a;font-size:.78rem;font-weight:700;margin-right:9px;flex:none}
table.city th{white-space:normal;min-width:150px}
table.city{min-width:980px}
"""

SECTION = f"""<!--MAP2-->
<section class="opt" id="map2" style="--c:#f6d98a" aria-labelledby="map2-h">
  <div class="opt-head"><span class="num">Map 2</span><h2 id="map2-h">A bigger city, laid out for Arc 2 as well</h2><span class="tag pick">For Ladi's feedback · 30 Dec</span></div>
  <blockquote>
    <p>"The city does feel small size-wise and thin in terms of districts and people. We should design it with Arc 2 also in mind."</p>
    <footer>Ladi, 30 Dec, of the first map</footer>
  </blockquote>
  <div class="col">
    <p>This one is about twice as far across as the first map and has fifteen districts in place of five. Each district has people of its own, a use in Arc 1 Part 3, and a use in Arc 2. The table under the map lists them.</p>
    <p class="muted">The small dashed box in the middle is still the whole city board that is built today. The two blocks that were empty are now the growing halls and the Bazaar. A star marks the beacon, the one required town quest (Ladi, 30 Dec). A gold ring round a number marks the six districts I suggest carry a story in Part 3.</p>
    <p class="muted">Ladi on the size, 30 Dec: "The city itself is a good size. I think we could add a small buffer outside the city to travel for extra quests." And before that: "We can add optional stuff and faster ways to travel to the important places in the city." So the city stays as drawn, and the map now shows travel stops, optional places and a band of outskirts.</p>
  </div>
  <div class="col">
    <p><b>Settled by Ladi on 30 Dec.</b> The beacon is the only required town quest. Everything else in the town is optional and makes the night easier. The night spills out into the town. The player is warned in the first scene that a night like that could come. Five or six districts carry a story in Part 3, and the rest are kept for Arc 2.</p>
    <p><b>My suggestion for the six.</b> The pickers' quarter, the hunters' yard, the fallen, the growing halls, the Bazaar and the edge watch. The first four are the places Arc 2 will hurt or explain, so the player should know them before then. The Bazaar is where the whole city passes through. The edge watch tends the outer lamps and knows the beacon is going unfed, so it leads to the one required quest.</p>
  </div>
  <input type="checkbox" id="t-arc" class="tog t-arc" checked><input type="checkbox" id="t-trav" class="tog t-trav" checked><input type="checkbox" id="t-zoom" class="tog t-zoom">
  <div class="togs"><label for="t-arc" class="l-arc">Show where Arc 2's events would fall</label><label for="t-trav" class="l-trav">Show the travel stops</label><label for="t-zoom" class="l-zoom">Make the map bigger</label></div>
  <div class="mapbox">
{SVG}
  </div>
  <div class="arc2line">
    <span><i>B</i>"One street"</span><span><i>C</i>The betrayal</span><span><i>D</i>The island falls (my suggestion for where)</span><span><i>E</i>The order's offer</span><span><i>F</i>The vault and the heist</span><span><i>G</i>The drain</span><span><i>H</i>Hob's tale</span><span><i>U</i>The uprising gathers</span><span><i>R</i>The refusal</span>
    <span>Hush's hunt has no letter. It comes to every district that opened a door to Rook.</span>
  </div>
  <div class="mapkey">
    <span><i style="background:color-mix(in srgb,{HOME} 30%,transparent);border:1.5px solid {HOME}"></i>Home</span>
    <span><i style="background:color-mix(in srgb,{LIVE} 30%,transparent);border:1.5px solid {LIVE}"></i>The lively middle</span>
    <span><i style="background:color-mix(in srgb,{EDGE} 30%,transparent);border:1.5px solid {EDGE}"></i>The edge</span>
    <span><i style="background:color-mix(in srgb,{SCAR} 30%,transparent);border:1.5px solid {SCAR}"></i>A scar</span>
    <span><i style="border:1.5px dashed #ece5d4"></i>Built today</span>
    <span><i style="background:#10142a;border:2.4px solid #ece5d4;width:8px;height:8px;border-radius:50%"></i>A place inside a district</span>
    <span><i style="background:#7fc8a9;border:2.6px solid #f0b254;outline:2px solid #10142a;outline-offset:-5px;width:13px;height:13px;border-radius:50%"></i>A story in Part 3 (my suggestion)</span>
    <span><i style="background:#1d2242;border:2px solid #d8cfb4"></i>The order's wall</span>
    <span><i style="background:#f0b254;width:14px;height:14px;border-radius:50%"></i>A travel stop</span>
    <span><i style="background:#ece5d4;width:9px;height:9px;transform:rotate(45deg);border-radius:0;margin:0 6px"></i>An optional place</span>
    <span><i style="background:#10142a;border:2px solid #f0b254;width:10px;height:10px;transform:rotate(45deg);border-radius:0;margin:0 6px"></i>An extra quest in the outskirts</span>
  </div>
  <div class="facts">
    <div><b>about 1,270 by 710</b><span>tiles: the low city on this map, edge to edge</span></div>
    <div><b>7 to 12 minutes</b><span>to walk it from west to east in a straight line, depending on which pace the city uses</span></div>
    <div><b>15 districts</b><span>outside the wall, most between half a Harvest Cross and a whole one</span></div>
    <div><b>about 19 Harvest Crosses</b><span>of ground, or 9 to 10 Lighthouse Points. It is about 6 Harvest Crosses wide and 58 phone screens wide.</span></div>
  </div>
  <div class="tablewrap"><table class="city">
    <thead><tr><th>District</th><th>Who is there</th><th>In Arc 1 Part 3</th><th>In Arc 2</th><th>What is settled</th></tr></thead>
    <tbody>
{TABLE}
    </tbody>
  </table></div>
  <div class="reasons">
    <div class="reason"><b>How the walking time was worked out</b><span>The gameplay thread checked it against the code. On the quiet walking maps Rook covers 2.5 to 3 tiles a second, which makes the crossing 7 to 8.5 minutes. On the open road after the yard, which has lights and offspring, he moves at a run's pace of 1.7 tiles a second, which makes it about 12.5 minutes. Which pace the city uses is not decided. Real streets bend, so real crossings are longer.</span></div>
    <div class="reason"><b>Not every district needs a quest in Part 3</b><span>Fifteen quests would bury the night. Ladi agreed on 30 Dec that five or six districts carry a story in Part 3. The rest are places to walk through and meet people, with their stories kept for Arc 2. The two scars are seen in Part 3 and not explained.</span></div>
    <div class="reason"><b>How the city lives, added 30 Dec</b><span>The first thirteen districts showed how the city works and how it has been hurt, and not how it eats, enjoys itself, mourns or believes. Ladi said to put all five additions on the map. The growing halls (14) and the Bazaar (15) fill the two blocks that were empty. Three places sit inside districts already drawn, marked with a ring: where the dead lie, by the burnt streets; a shrine to the sky, in the fallen; and whoever taught Fen to hide his glow, in the pickers' quarter. That last one is the better way the house never tells anyone about. On Ladi's 30 Dec direction for the house, that truth is found in Arc 2, so the place is on the map and Rook does not learn what it is in Part 3. All five are my drafts, and the lore settled none of this before.</span></div>
    <div class="reason"><b>The two scars</b><span>The burnt streets and the drained district are places the player sees in Arc 1 and only understands in Arc 2. The first is Solenne's past. The second is what Rook will do.</span></div>
    <div class="reason"><b>What this costs</b><span>The city's ground on this map is about 756,000 tiles. Harvest Cross is 201 by 201 and Lighthouse Point, the biggest board in the game, is 281 by 281, so this is about 19 of the first or 9.5 of the second. Today's city board is about 15% of one Harvest Cross. Whether it is one board or several joined at the streets, and how it runs on a phone, are the build thread's to answer before anyone commits to it.</span></div>
    <div class="reason"><b>A caution from the gameplay thread</b><span>Size without things to do in it reads as empty sooner than it reads as big. Its advice is to size each district by what happens in it. I agree, and the sizes drawn here are not yet sized that way.</span></div>
    <div class="reason"><b>Getting around faster</b><span>Eight stops at the important places, joined along the main streets. How it works is the gameplay thread's. For the story I'd make it the porter's cart, which already exists and only goes where it is lit, running between doors the Fixer's people keep. Three of those doors are on today's board. A stop would open once Rook has reached that district on foot. Nothing runs out to the beacon, because that walk in the dark is the point of it.</span></div>
    <div class="reason"><b>Optional places in the city</b><span>Five examples are marked with white diamonds: the last lamp, the far sight of the funnel, a cloaked figure on the wall road, the people at the wall's foot, and the street children's den. None is required. Each is a small thing to find that tells the player something about the lowgrounds.</span></div>
    <div class="reason"><b>The outskirts</b><span>The dotted line is a band of dark ground about 130 tiles deep round the city, which is Ladi's idea of a small buffer to travel into for extra quests. Seven places in it are my drafts: the old stones, a camp taken by offspring, the outfall where the water leaves, the wreck field, the drowned canal, the ground under the north wall, and the hunters' old ground. Ruins in the outskirts are Ladi's pick from November, and a camp taken by offspring is Ladi's lore from 3 Dec.</span></div>
  </div>
</section>
<!--/MAP2-->
"""

s = open(PAGE).read()
if "<!--MAP2-->" in s:
    i, j = s.index("<!--MAP2-->"), s.index("<!--/MAP2-->") + len("<!--/MAP2-->\n")
    s = s[:i] + SECTION + s[j:]
else:
    assert s.count("<!--MAP-->") == 1
    s = s.replace("<!--MAP-->", SECTION + "\n<!--MAP-->")
if "/* the second city map */" in s:
    i = s.index("\n/* the second city map */")
    j = s.index("</style>", i)
    s = s[:i] + CSS + s[j:]
else:
    assert s.count("</style>") == 1
    s = s.replace("</style>", CSS + "</style>")
J = "{const a=el('a','',`<span class=\"dot\"></span>The second map`);a.href='#map2';a.style.setProperty('--c','#f6d98a');jump.appendChild(a);}\n"
if "a.href='#map2'" not in s:
    k = "{const a=el('a','',`<span class=\"dot\"></span>The first map`)"
    assert s.count(k) == 1
    s = s.replace(k, J + k)
open(PAGE, "w").write(s)
print("ok", len(SVG))
