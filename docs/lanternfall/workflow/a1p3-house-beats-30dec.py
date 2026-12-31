import sys,html
page=sys.argv[1]
s=open(page).read()
L='<span class="who l">Ladi</span>'; D='<span class="who d">Draft</span>'; G='<span class="who d">Gameplay draft</span>'
lab=lambda t:f'<b style="font-family:var(--f-body);font-size:.9rem;font-weight:700;color:var(--lantern)">{t}</b> '
beats=[
("1","Measured",L+D,
 "first, the small gate, and past it the lift's foot. Solenne is paid and walks on inside without looking back. A unit man turns him the other way, into a covered way with no windows. Then the hall at lesson. People of all ages stand bareheaded in rows, each with a glow, the brightest alone at the head. She is a small child. Hoods hang on pegs by the door.",
 "The unit man holds a glass up to Rook and nothing shows in it. He is stood by the door, below the dimmest. His lantern goes on a peg among the hoods, shut, with her shard in it. Solenne has already gone.",
 "where he stands in this place, which is last."),
("2","The glass",L+G,
 "the glass, with two marks on it.",
 "A man with no glow doesn't spoil a reading, so he is given the glass to carry. He reads the hall down the rows and it is under the low mark. The child at the head calls a lesson, everyone shines harder, and he calls out when it is enough.",
 "the two marks, each person's place, and what they are told. The child tells him kindly, as a fact: their light keeps the dark out of the city, and the brightest earn the lift."),
("3","By the door",L+D,
 "the two people nearest his place.",
 "The grown man has stood near the bottom for eleven years. In his time every bell has been a drill and two people have gone up the lift. The newest still has a hood on its peg. Years under it left them poor at shining, and they think their mother was wrong to hide them.",
 "the lift goes by brightness. The deal that got him through the gate is worth nothing in here, so he has to find his own way back to the lift. The only way he knows is the covered way he was walked down."),
("4","The keepers' ring",G+D,
 "the keepers' ring, kept dark. From this side the hall is all shutters, and the hall's light pours out through them.",
 "A keeper sends him to the store with the lesson lights, because he throws no light into the ring. By an open shutter a light he pushes sails out through the shutter and over the city. He looks at the shutters as a lamplighter looks at any lamp, to see where it is aimed.",
 "every shutter is tilted down at the streets. None of them faces out, at the dark they are told they keep off."),
("5","The shutter and the hatch",G+D,
 "a keeper's lamp filling the west passage, on the way back to the door he was brought in by. The keeper is Maren.",
 "He closes one shutter. Its small bell sounds, she goes to open it again, and he slips by in the dark. The hatch stops lights and the stair's door can't be worked unlit, so he sends a light round through another shutter and she walks down a second time.",
 "the house wants every street lit, and a closed shutter moves a keeper."),
("6","Looking for the way back",G+D,
 "past the hatch, a dark passage cut in two by a well. Across it, a fixed lamp and a barred door. It is the head of the covered way he was walked down from the small gate.",
 "He can't cross. The guard there wears the main unit's colours, answers no shutter and never leaves his post. Nobody in the house has a key. The stair to the roof is the only way left that goes up.",
 "the way to the lift is not the house's to open."),
("7","The roof",L+G+D,
 "the roof room. In the beacon's iron frame hangs a great lens, with the beacon's glass beside it and the same two marks. The hall's light comes up to it through the shutters and it throws one glow down over the streets. Beyond it, the whole low city he walked by day. Far across it, the lift's column, the brightest thing in sight. Behind him, out past the last lamps, the beacon he built up.",
 "He looks it over as he would any lamp. It burns nothing and holds no light of its own. It has one shutter, which works like a lamp's. He finds the lever and leaves it open.",
 "this is a beacon, with people where the fire was. Nobody says it. He has stood at the other one. And he now knows the one thing in the house that a lamplighter could put out."),
("8","The bell",L+G,
 "the drill, from above. Every shutter opens under his feet and the glow swells. The keepers put out their lamps and go below, and the cellar is barred from inside. Out in the streets the windows and street lamps go dark row by row and the doors shut. Only the safe-lights by the doors stay, kept low.",
 "He watches it from the one place in the house where all of it can be seen.",
 "when an offspring gets in, everyone in the city hides except the ranked."),
("9","The ones who know",L+D,
 "three grown people of the top ranks at the frame. They serve the roof room and don't go below on a bell.",
 "They find him and are not alarmed. He is the lowest in the house and has no glow to spoil anything. One of them answers what he asks: when one gets into the city it comes here first, and the streets have that long to go dark. They chose to stay.",
 "it is known and chosen by a few, it has kept the streets, and none of them has a better way. Neither has he."),
("10","Back in his place",L+D,
 "the stair down with every lamp still out, and then the hall after the drill.",
 "On the stair he meets Maren coming up from the cellar. She has walked down to the same shutters twice this evening, so she knows someone was about. She sees where he has been and lets him pass without a word. In the hall the child is pleased with the drill and the man says nothing got in again. Rook tells one person, the newest, in one sentence. They don't answer.",
 "nothing new. This is the beat where he carries it."),
("11","The waking",L+D,
 "the hall asleep, and two hands at the pegs.",
 "He takes his lantern down, so he has the shard again, and the newest takes their hood. He means to try the barred door at the head of the covered way. The child at the head wakes and sees two gaps in the rows. She has been taught that a gap in the rows lets the dark in, so she pulls the rope of the great bell, which hangs at the head of the hall. It is the same bell for a drill and for the real thing, so the house does its drill. The great bell carries across the city. At the lift's foot the main unit shuts the foot, with Solenne inside the strong room. She opens her light to get out, knowing what it brings.",
 "the house is shining at full strength, with every shutter open and every street dark, when the offspring arrive. The bell the child rang by mistake is true within minutes."),
]
cards=''.join(f'<div><span class="eyebrow">Beat {n}</span><b>{t}</b><span style="display:flex;gap:6px;flex-wrap:wrap">{w}</span><span>{lab("You see:")}{see}</span><span>{lab("What happens:")}{do}</span><span>{lab("He learns:" if n!="11" else "What it sets up:")}{learn}</span></div>' for n,t,w,see,do,learn in beats)
lines=[("The child","Our light keeps the dark out of the city."),
("The child, to Rook","You're the dimmest now, so you carry the glass for us."),
("The child","I'm the brightest in the house. The brightest earn the lift."),
("The man by the door","Eleven years by this door, and the lift hasn't asked for me yet."),
("The newest","My mother kept me under a hood. I was no use to anyone till they found me."),
("Rook, in the ring (a thought)","Every shutter in the ring is tipped down at the streets."),
("Rook, on the roof (a thought)","That's the beacon's frame."),
("Rook, aloud","Do they know, down there?"),
("A top rank","They know their light keeps people safe, and it does."),
("The same","When one gets in, it comes to us first. That gives every door out there time to shut its lamp."),
("The man by the door, after the drill","Every bell I've heard in here has been a drill."),
("Rook, to the newest (Ladi's pick, 30 Dec)","The lens on the roof is there to bring the dark to this house first."),
("The newest, who then looks up at the shutters (Ladi's pick)","...")]
lh=''.join(f'<li><span class="muted">{html.escape(a)}:</span> "{html.escape(b)}"</li>' for a,b in lines)
sec=f'''<!--HOUSE-->
<section class="opt" id="housebeats" style="--c:#ffe9a8" aria-labelledby="housebeats-h">
  <div class="opt-head"><span class="num">House</span><h2 id="housebeats-h">The ranking house, beat by beat</h2><span class="tag pick">Main points settled by Ladi · 30 Dec</span></div>
  <div class="col">
    <p>This is the house written out in the order the player meets it. It follows the mix Ladi picked: he figures the building out by following its light, his first minutes are a job carrying the measuring glass, and one drill bell rings while he is on the roof. The rooms are drawn on the gameplay thread's <a href="https://claude.ai/artifact/2Jn2tRD75ecsmLieETTBzx">board</a>.</p>
  </div>
  <div class="legend"><span>{L} Ladi's own direction or ruling</span><span>{D} my draft, not judged</span><span>{G} the gameplay thread's draft, not judged</span></div>
  <div class="three">
    <div class="box"><h3>Settled by Ladi</h3><ul>
      <li>Rook discovers that the house uses the ranked as targets for offspring. He does not discover a better way. The house seems a necessary evil, and Arc 2 is where the truth is found.</li>
      <li>The ranked are tricked. They are told their light keeps the dark out of the city, and that the brightest earn the lift. You agreed to that wording at 8:19 PM on 30 Dec, after dropping the word "wall" for the low city.</li>
      <li>They are insurance for when an offspring gets into the city. Anyone much brighter is sent up the lift, which is rare.</li>
      <li>The lift is the most notable light in the city. The hall is "the beacon that offspring will flock to first", and that is on purpose: the house is "an insurance policy for the lift". Nobody says so in Arc 1. The three on the roof believe it protects the streets.</li>
      <li>The house stands in the low city, on the beacon's side (your pick at 7:00 PM on 30 Dec). Rook is sold at the small gate, within sight of the lift's foot, and walked down a covered way to the house. The lift is far across the city, and on the night the two cross the town's streets to reach it.</li>
      <li>The few who know are top ranks who serve in the roof room, calm and convinced.</li>
      <li>The child at the head raises the alarm in the night, believing she is saving the city. She rings it on seeing two gaps in the rows.</li>
      <li>Maren, a keeper, meets him on the stair after the drill and silently lets him pass.</li>
      <li>A lens in the roof room gathers the light of the ranked and throws it over the streets. It takes nothing from them. Rook can shut that one light off, and that sends the offspring into the streets.</li>
    </ul></div>
    <div class="box"><h3>The three people he meets</h3><ul>
      <li><b>The child at the head.</b> Kind to him, certain, and never wrong by her own lights. She is not written like Lumi: Lumi says what she sees, and this one says what she was taught.</li>
      <li><b>The man by the door.</b> What becomes of someone never bright enough. He stays, and is proud of it. He is taken last and is the hardest to move.</li>
      <li><b>The newest.</b> Kept hooded by family and found anyway. They take the house's side and think their mother was wrong to hide them, which keeps the better way out of Arc 1. Still the one person who wants to be somewhere else.</li>
    </ul></div>
    <div class="box"><h3>Against Ladi's tests for a part</h3><ul>
      <li><b>The main plot:</b> he is walked past the lift's foot and away from it, and learns that no rank or deal will get him back. His own waking is what rings the bell that shuts Solenne in with the order.</li>
      <li><b>A hook:</b> the bell.</li>
      <li><b>Rook:</b> having no glow has made him worthless since he fell. Here it is why he is handed the glass, why he can walk the ring, and why the ones who know will talk to him. Then he learns something true that he can't fix, and what he does about it costs the streets.</li>
      <li><b>The lowgrounds:</b> how a city lives with offspring, seen from the inside.</li>
    </ul></div>
  </div>
  <div class="place" style="grid-template-columns:repeat(auto-fit,minmax(330px,1fr))">{cards}</div>
  <div class="reasons">
    <div class="reason"><b>How it hands to the night</b><span>First the hall: the ranked stand and shine because the drill says so, and they won't move on the word of the lowest in the house. The offspring take the brightest first, so the child at the head is first. Then the street, where he leads out the ones who will come. Between them he goes back up and shuts the lens, which is one act and his own. Last the streets, which burn because the house's light is shut. Solenne's light brought them in, and the districts he helped are seen to hold. The beacon ends it. Then the order.</span></div>
    <div class="reason"><b id="houselines">The house by day, in lines</b><span>All draft except 12 and 13, which Ladi picked on a card. Through the line check on 30 Dec: a bible check with no hard break, one blind read, and a blind ranking the new wording won 3 of 3. A keeper measures him without a word, so the first voice he hears is the child.</span><ol style="margin:0;padding-left:1.7em;display:flex;flex-direction:column;gap:5px;font-size:.94rem">{lh}</ol></div>
    <div class="reason"><b>Still open</b><span>Where in the three fights he shuts the lens, and what the three who serve the roof room do when he comes for the lever. Ladi's reason the house uses people: "Because fire is harder to maintain". The player has seen that already, at the beacon nobody will go near to feed. Why offspring go to the hall before the lift, which the gameplay thread has with Ladi. Nobody in the house has a name yet.</span></div>
  </div>
</section>
<!--/HOUSE-->
'''
import re
if '<!--HOUSE-->' in s:
    s=re.sub(r'<!--HOUSE-->.*?<!--/HOUSE-->\n',lambda m:sec,s,flags=re.S)
else:
    assert s.count('<!--MAP2-->')>=1
    i=s.index('<!--MAP2-->')
    s=s[:i]+sec+'\n'+s[i:]
j="{const a=el('a','',`<span class=\"dot\"></span>The second map`);a.href='#map2'"
if "a.href='#housebeats'" not in s:
    assert s.count(j)==1
    s=s.replace(j,"{const a=el('a','',`<span class=\"dot\"></span>The house, beat by beat`);a.href='#housebeats';a.style.setProperty('--c','#ffe9a8');jump.appendChild(a);}\n"+j)
open(page,'w').write(s)
print('ok',len(s))
