# Lanternfall world and mechanic rules, for the rule checker (gameplay thread, 1 Dec 2026)

A flat list a checker can test a run design against, one rule per line. Marks: [L] Ladi ruled it. [A] Claude's
draft Ladi agreed to. [E] how the engine already works (src/engine on the build branch). [D] a draft that runs
use but Ladi hasn't ruled; a design may change it only by saying so.

## Light, dark and the hunters
R1. Nightshades never snuff light. Light snuffs them, and they hunt Rook in the dark. [L]
R2. Offspring eat light. What one goes for, first that exists: in a kill, the brazier; then an uncovered shard,
    from anywhere; then food nearest first (a lit loose wisp, or a brazier for a while after a bank); otherwise the
    brightest of the people and fires near it. Sleeping wisps are invisible to it. [E, offspring.ts]
R3. An offspring is 5 tiles across [L, 27 Nov]. It moves faster the more it has eaten [E]. It turns on the spot
    before it moves, so its turn is the tell for where it goes next [L, 27 Nov].
R4. Solenne can hold an offspring's eye. It costs her memory; the light eats what she thinks unimportant [L, 28 Nov].
    While she holds it, Rook strikes its back, and from a wound he pulls the light out [E, run 4].
R5. Wards sense light in use, not people. Rook (no glow) is invisible to them; Solenne is too until she uses her
    light; the shard shows only when the lantern is open. When a ward senses light, it flares and calls the
    order's guards. Wards are a safeguard; offspring come only when a light is more than the safeguards can hold
    off (Solenne's sunlight on the cage night). [changed 1 Dec 8:31 AM by the story thread after Ladi's rule R32]
    [D, story beat sheet; Ladi OK'd the bible rewrite that uses it, 1 Dec 4:44 AM]
R6. The order's gate is a credential lock, not a ward. [D, story]

## Rook and the shard
R7. Rook has no glow [L]. Without an open light he can't pull [D, Part 2 runs draft and run 4].
R8. Since Part 2 run 9 the shard sits in his shuttered lantern. Open: light, he can pull (a beam the way he
    faces). Shut: he is dark, nothing that sees light sees him, and he can't pull. One key. [D, Part 2 runs draft]
R9. Ladi's words: "make sure you don't stack any other responsibilities on top of it when you are showing /
    hiding" (27 Nov). So a lure is walking plus show and hide; a pull or a strike happens while standing, not
    during the lure. [L]
R10. The shard is Solenne's light; she always feels where it is ("Run with that and I'll know where you are"). [L]
R11. An open shard draws thieves in the city; covered, they lose interest. [L, Part 2 run 8]

## Water
R12. Only a water light can pull or push a wisp over water. [L]
R13. A pull without a water light can't carry a wisp onto water; it stops at the bank. [L]
R14. While a water light holds a wisp over water, her partner can pull it too. [L]
R15. Water with no water light is an obstacle; the player goes round. [L] (Tapping a wisp across water makes Rook
    walk round to a dry line: a trial, not ruled.)
R35. Solenne's own light (her sunlight) can pull a wisp over water; it's what the shard carries. She does it once, in
    Part 2 run 6, out of impatience, not as his partner. [L, 1 Dec 8:58 and 9:07 AM: "Then run 6 had her pull over the
    water"; "Solenne will do it but she's not a partner. She is more doing it out of impatience."]
R16. Solenne's shard in the shuttered lantern lets him pull over water for a short time, then recharges, and
    while it recharges water is an obstacle as usual. It has no cost. [L, 23 Nov]

## Runs
R17. A failed run costs him the fire and resets the round. [L]
R18. Pulling is central; every run uses the game's own mechanics. [L]
R19. A fire flares when fed, and a flaring fire is food to an offspring for a short while. [E]
R20. Rook never blames Solenne for deaths that are Hush's; nothing makes Rook seem like Hesta. [L, story rule 11]

## Part 3 story facts a run must not break [from the story beat sheet, mostly D]
R21. Rook is sold bound; he ties the knot on his own wrists (card 1). The unit takes his lantern and hangs it, with
     her shard in it, on the cage in the strong room (card 4).
R22. The caged children are hidden bright children, hooded. Freed, they go home to the doors that hid them.
     Most get out; the lift takes the rest. [Q11 decided by Ladi]
R23. The lift's foot is the main unit's and shut tight; Rook can't take the lift in Part 3. [L, 29 Nov]
R24. Solenne never uses people unless it is necessary, is never petty or hard on the weak, and shows no
     vulnerability until Arc 3. [story rule 12]

## Added by the Part 3 run plan v2 [D, not ruled; checkers should test against them but flag them as drafts]
R25. Light in use is a person's light working (Solenne's, an open shard, a child's uncovered glow); a loose wisp
     lying lit is not. A ward's flare calls the order's guards to that spot (changed 8:31 AM, see R5).
R26. Hooded bright children glow faintly; to an offspring they are the brightest of the people (R2's last choice).
R27. The order's safe-lights don't wake the wards.
R28. Offspring go round water like everyone without a water light.

## The friend twist (until the Arc 2 Part 2 flashback names the friend as Solenne) [L, 1 Dec 7:57 AM: "Yes add both"]
R29. The 16-year-old friend in the flashbacks never shares a voice with grown Solenne, placeholders included.
     (Checked 1 Dec: the friend's clips are Despina raised 2; grown Solenne is Achernar.)
R30. Nothing on screen says that holding sunlight stops ageing: no tutorial text, tooltip, bark or caption.
     Details: docs/lanternfall/flashback1-brief-addenda-30nov.md on the story branch.

## Nightshade variant ruled for Part 3 [L, 1 Dec 8:16 AM, story thread's card: "Yes, add the follower"]
R31. The follower presses against a hooded bright child the way a rim-crawler rides a light's rim. Unhooding snuffs
     it but shows the child; a pulled lit wisp through it also snuffs it. (Details are drafts.) Guards: nobody on
     screen explains how the unit finds hidden children; every hooded scene before the cage night stays lit.

## Offspring and the city [L, 1 Dec 8:29 AM]
R32. "I don't want offspring running rampant in safe zones or the city. They shouldn't be common occurrences in the
     city. They are mini-calamities that people can't really stop so they build safeguards to keep them away. If
     there are offspring in an area, the people will usually either flee or die." A run with offspring in a city or
     safe zone must be a calamity with a cause, and its people flee or die.

## The safeguard [L, 1 Dec 8:36 AM]
R33. "The main safeguard I envisioned was the distraction. Intentional bright lights kept away from civilization to
     pull the offspring in that direction. For an outbreak to happen, either those would have to go down or be taken
     down or a brighter light is shown in civilization (like Solenne flare)". Working name: beacons. Curfew, covered
     lights, dim safe-lights and wards work in parallel with the beacons [A, Ladi 8:36 AM: "Your safeguards also
     work in parallel with this though"].
R34. The order keeps the beacons, and crews feed them on contract. [L, 1 Dec 8:49 AM, story thread's card: "The
     order, crews feed them"] Story thread's draft on top: Part 3's jobs are feeding a beacon while offspring gather
     at it (lamplighter work, the Fixer's plain reason to hire Rook); runs 2 and 3 to be reshaped when Part 3
     resumes. A beacon taken down is for later arcs. Draft, not ruled: Part 3's nest sits under the north-east beacon (maps thread's city board).

## Seeing a light [L, 2 Dec 4:33 AM, card: "Only where the beam falls"]
R36. An offspring sees a light only where it falls: Rook's lantern only where its beam touches it; a fire or a person's light in use only while it stands in that light's glow. Of what it sees, it goes in R2's order. Every light's edge shows on the ground. This narrows R2's "from anywhere" and "near it".
R37. Over a brightness threshold, an offspring sees a light from far off: that is how they hunt new sources of light. Ladi's words (4 Dec): "It can see the beacon from way afar at a certain threshold. That is how they hunt new sources of light." The beacon is over it (it stays about 400 tiles from the wall, and run 6's offspring go home to its glow); Rook's lantern is under it, so R36 still holds for it. Where exactly the threshold sits (is Solenne's full light over it? R5's outbreak says yes) is a draft until Ladi says. [L for the rule, D for the number]
