import sys,re
page=sys.argv[1]
s=open(page).read()
L='<span class="who l">Ladi</span>'; D='<span class="who d">Draft</span>'; G='<span class="who d">Gameplay draft</span>'; B='<span class="who d">Beat list, 22 Nov</span>'
lab=lambda t:f'<b style="font-family:var(--f-body);font-size:.9rem;font-weight:700;color:var(--lantern)">{t}</b> '
beats=[
("1","The turn",G+D,
 "three quick pictures. Her light opening in the strong room's doorway. The beacon in the wreck lands with its glow drowned and every head in the ring turning. The city's outer lamps, and the first dark shape between two of them.",
 "In the hall the drill runs exactly as taught. The ranked are in their rows shining, the keepers are below and the shutters are open."),
("2","First fight · the rows",G+D,
 "two offspring in the hall. The ranked stand where they were taught to stand. The child at the head still has her hand on the bell rope.",
 "They won't move on the word of the lowest in the house. The offspring go for the brightest first, which is the head of the hall. Rook has his lantern and the store's lights, and can only buy time, while marks count more on their way. Solenne is not there. She is at the lift's foot, far across the city, with the main unit's men."),
("3","The lever",L+G+D,
 "the way up that he learned in peace, with offspring in the house. Then the roof room, and the three who serve it standing at the frame.",
 "One of them tells him plainly what it costs, as they understand it: with the glow off the streets, the offspring go to the safe-lights by the doors, street by street. Then they step back. The player pulls the lever, held. The house's glow goes off the city. What nobody told him is that the lift is now the strongest pull left, and the lift is his only way home."),
("4","Out of the hall",G+D,
 "the rows in the dark. For the first time the ranked can see the thing they were told they kept out.",
 "That sight moves them, where his word could not. The hall empties two ways. Some go with Rook through the dark ring to the cellar and out: the newest first, hooded and no safer for it, then mostly the low rows, and the man by the door last. The cellar is barred from inside, so he has to put his light on its door first, which calls the two. In my draft it is Maren who unbars it, without a word. The rest go with the main unit's guards through the barred door and down the covered way to the lift. They are the ones who trusted the house, and the child at the head is taken from the rope with them. With the hall empty, the two offspring go out to the door-lights."),
("5","Second fight · the street",G+D+B,
 "a dark street, and the people he brought out hidden in one dark doorway. Off the lens each of them is faint, seen only from close by, which Ladi agreed to.",
 "Solenne is there, having crossed the city from the lift, with her light shut because she chooses it, and she picks her own spot, near the lift and away from his doorway, and he lures to her (Ladi, 31 Dec). Shadows press in on the doorway. A ranked person pressed by one does what they were taught and shines, and that brings the main unit's guards with hand lamps. The ones they take ride the lift. The two places beside the house, the hunters' yard and the edge watch, take some people in beforehand if he helped them, so there are fewer to guard: a roof and a shut door, with nobody hidden and nobody taught. After it: \"I came back for my light. You were next to it.\""),
("6","Third fight · the door-lights",L+G+D,
 "two offspring loose in the streets, eating the safe-lights one by one. A door whose light dies goes dark, and nobody comes out of it.",
 "This is his doing, and the game does not soften it. They are not stopping at the doors. They are crossing the streets toward the lift, as Ladi picked, and the fight is lost if one reaches its foot. He lures them out past the outer lamps, the way they came in, one at a time, to the beacon he built up. In the districts he helped, the lights he sited start full and hold. The ones he never reached start low."),
("7","Ash",L+B+D,
 "the lift rising, lit, over dark streets with a few small points still burning.",
 "On it are the ones the guards took, and the child from the head of the hall. She rang the bell, held her place and was the brightest in the house, so she has earned the lift, as she was always told she would. She goes up proud. Then he walks the newest to the one door he is sure of, the Fixer's row. Solenne walks through and keeps walking. No lines."),
("8","The name, the courier, the order",L,
 "the two of them, after.",
 "As ruled on 2 Dec. \"You left me.\" \"Yes.\" He says how he fell and says Hesta's name for the first time. Her answer is Ladi's final line. The courier says his daughter is waiting and he should come alone. Last, the unsigned order. End of Arc 1."),
]
cards=''.join(f'<div><span class="eyebrow">Night {n}</span><b>{t}</b><span style="display:flex;gap:6px;flex-wrap:wrap">{w}</span><span>{lab("You see:")}{see}</span><span>{lab("What happens:")}{do}</span></div>' for n,t,w,see,do in beats)
sec=f'''<!--NIGHT-->
<section class="opt" id="nightbeats" style="--c:#ff8a5b" aria-labelledby="nightbeats-h">
  <div class="opt-head"><span class="num">Night</span><h2 id="nightbeats-h">The night, beat by beat</h2><span class="tag pick">For Ladi's feedback · 30 Dec</span></div>
  <div class="col">
    <p>This follows straight on from the bell. It keeps the three fights ruled on 2 Dec and moves them to the hall, the street and the door-lights. The lever in the roof room is the hinge between the first fight and the rest.</p>
  </div>
  <div class="legend"><span>{L} Ladi's own direction or ruling</span><span>{D} my draft, not judged</span><span>{G} the gameplay thread's draft, not judged</span><span>{B} Part 3's accepted beat list</span></div>
  <div class="place" style="grid-template-columns:repeat(auto-fit,minmax(330px,1fr))">{cards}</div>
  <div class="reasons">
    <div class="reason"><b>The same night twice</b><span>Twenty years ago Solenne's light brought offspring in, a district burned, and a child went up the lift anyway. Ladi ruled on 30 Dec that the house was built as a reaction to that night. Tonight is the same night again, and nobody on screen says so. It is there for Arc 2.</span></div>
    <div class="reason"><b>Rook against Hesta</b><span>The house spends a few people for the many, calmly, which is Hesta's reasoning in small. Rook refuses it and the many pay. In Arc 2 he does the opposite at the drain, knowing.</span></div>
    <div class="reason"><b>Settled by Ladi</b><span>The child at the head goes up the lift, proud. No child is lost to an offspring on screen, and the player learns in Arc 3 what going up means. The house is there to protect the lift: the lens makes the hall the stronger draw on purpose. Nobody says so in Arc 1. The three on the roof believe it protects the streets, and Arc 2 says it outright. My draft of the one thing Rook sees that doesn't fit: when the bell is real, every one of the main unit's men goes to the lift's foot, and none goes to the streets.</span></div>
    <div class="reason" id="nightlines"><b>The night, in lines</b><span>All draft except Solenne's, which is the bible's. Through the line check on 31 Dec: a bible check whose one hard break is fixed, one blind read, and a blind ranking the new wording won 2 of 3. Ash has no lines. On the street Solenne picks her own spot, near the lift and away from his doorway, and he lures to her. That is Ladi's pick of 31 Dec, made after asking how Rook giving her an order made sense. After the fight she comes down to him, says her line, shuts his lantern with one finger, leaves it on his hip and goes on. That is Ladi's pick too.</span><ol style="margin:0;padding-left:1.7em;display:flex;flex-direction:column;gap:5px;font-size:.94rem"><li><span class="muted">The child, at the waking:</span> "A gap in the rows lets the dark in."</li><li><span class="muted">Rook, with two offspring in the hall:</span> "Get out of the rows!"</li><li><span class="muted">The child, her hand on the rope:</span> "We hold our places when the bell rings."</li><li><span class="muted">Rook (a thought):</span> "They&#x27;ll keep coming while that lens is lit."</li><li><span class="muted">A top rank, as he takes the lever:</span> "If you shut it they go to the lamps by the doors, one street after another."</li><li><span class="muted">The same, at the roof&#x27;s edge:</span> "Go down. We will keep them looking up."</li><li><span class="muted">Rook, to the rows in the dark:</span> "Get out of the rows."</li><li><span class="muted">The child, as the guards take her from the rope:</span> "I held my place."</li><li><span class="muted">A guard, to one who shone:</span> "You&#x27;re bright enough. Come to the lift."</li><li><span class="muted">Solenne, after the fight (the bible&#x27;s line):</span> "I came back for my light. You were next to it."</li><li><span class="muted">Rook (a thought), in the streets:</span> "They&#x27;re only eating what&#x27;s on the way to the lift."</li></ol></div>
    <div class="reason"><b>Two endings, both draft</b><span><b style="color:var(--ink);text-transform:none;letter-spacing:0;font-size:1rem">The man by the door</b> comes out last and ends the night at the Fixer's row. The next morning he is standing by the Fixer's door, as he stood by the hall's. <b style="color:var(--ink);text-transform:none;letter-spacing:0;font-size:1rem">The three on the roof</b> don't come down. With the lens shut they walk to the roof's edge and shine, as they taught the others to, because someone has to be seen. That covers his way back down the stair, and the last of the fight in the hall is still his. They are not seen again in Arc 1.</span></div>
  </div>
</section>
<!--/NIGHT-->
'''
if '<!--NIGHT-->' in s:
    s=re.sub(r'<!--NIGHT-->.*?<!--/NIGHT-->\n',lambda m:sec,s,flags=re.S)
else:
    assert s.count('<!--/HOUSE-->\n')==1
    s=s.replace('<!--/HOUSE-->\n','<!--/HOUSE-->\n\n'+sec)
j="{const a=el('a','',`<span class=\"dot\"></span>The second map`);a.href='#map2'"
if "a.href='#nightbeats'" not in s:
    assert s.count(j)==1
    s=s.replace(j,"{const a=el('a','',`<span class=\"dot\"></span>The night, beat by beat`);a.href='#nightbeats';a.style.setProperty('--c','#ff8a5b');jump.appendChild(a);}\n"+j)
open(page,'w').write(s)
print('ok',len(s))
