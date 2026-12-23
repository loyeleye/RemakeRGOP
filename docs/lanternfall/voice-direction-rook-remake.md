# Rook's 26 spoken lines for the Gemini remake: acting notes

Story thread, 5 Dec 2026, 9:46 PM. AGREED BY LADI, 9:59 PM (build thread): "okay go ahead with these lines".
So the notes are [A]: my drafts that Ladi agreed to, and the go for the 26 Gemini renders is Ladi's own. Agreed
is not locked; Ladi judges the takes by ear.
Asked for by Ladi in the build thread, 9:44 PM: "Okay let's just voice them in Gemini" / "But make sure you
get the direction from the story thread" / "And let me see the acting notes before we submit them to gemini".

- Every note here was my draft and is now [A] (see above). They are for performance only and change no words.
- The texts are copied from the gameplay thread's list and checked against
  `gameplay/voice/final/part2b/manifest.json` (the "Rook|" keys).
- Each line has: strength, the scene, the direction.
- The complaint to fix, as the build thread reported it: with the Fixer he sounded like a southern cowboy, and
  Ladi wants him to sound like his run 3 and 4 dialogue.

## How he sounds on every line
- He is 28, a working father. The voice to match is his run 3 and 4 takes, above all "I need that lantern...
  It was my daughter's." as Ladi corrected it: "a little hurried and almost pleading", not "dragged out and
  deep".
- His ordinary speaking pitch and an ordinary to quick pace. He gets to the point because he is in a hurry to
  get home, and for no other reason.
- His lines are short because he is busy. They must not sound like a man choosing to say little. That is
  where the cowboy came from: short lines read deep and slowed, with a pause in front and the voice dropping
  at the end.
- So on every line: no pause before he speaks, no stretched vowels, no drop in pitch at the end of a
  sentence, no gravel. Questions go up at the end like real questions.
- With the Fixer he is polite. The Fixer is a courteous stranger who may know the way up.
  Rook wants his help. Beside the Fixer's long soft answers, Rook should sound young, direct and pressed for
  time, never hard.
- With a child (the boy on the border road, Fen at the door) he is gentler and a little warmer than with
  adults. He has a nine-year-old and it shows.
- He never whispers, never sighs, never sounds beaten, and never sounds tough.

## For whoever writes the style prompt
On 5 Dec the words "low", "slow", "quiet", "grave" and "holding his breath" in my notes came back as deep,
dramatic takes. So the prompt should say what he is and leave out what he is not.
- Words that help: quick, plain, direct, young, ordinary speaking pitch, conversational, warm (where marked).
- Words to keep out of the prompt, even with "not" in front: low, slow, quiet, deep, grave, gravelly, rugged,
  stoic, laconic, tough, measured, weathered, drawl, Southern, cowboy.
- Keep the accent to his existing run 2 to 4 profile and add nothing to it for these lines.
- Each Scene and Direction below is written to be pasted into a prompt as it stands: it says what he does and
  leaves out what he does not. A bullet that starts "(For people, not the prompt" stays out of the prompt.

## The whole prompt, as the gameplay thread will send it (their wrapper; my two changes marked)
PROFILE IN USE, 5 Dec, 10:32 PM: v3, the businessman profile, by Ladi's choice after hearing all 26 made with v2.
Ladi (gameplay thread, 10:30 and 10:31 PM): "It's missing his african american accent in a lot of his takes" /
"let's use the african american atlanta businessman." Sent as: "Rook, a 28-year-old African American upper
middle class businessman from Atlanta, and a father. A grown man's voice: feeling, but never childlike or
whiny. He speaks with the natural voice, rhythm and accent of a Black man raised in Atlanta." Style line: "A
young father". "Businessman" stays in the profile only; it is a voice instruction and not a story fact (my
reading, below). All 26 are being made again.
EARLIER, NOT IN USE: profile v2 as of 5 Dec, 10:24 PM: v2, by Ladi's choice in the gameplay thread at 10:23 PM ("lets do the working
father one" / "v2"): "Rook, a 28-year-old African American man from Atlanta, a working father. A grown man's
voice: feeling, but never childlike or whiny. He speaks with the natural voice, rhythm and accent of a Black
man raised in Atlanta." The style line opens "A young working father". The v3 "businessman" profile below was
tried on three lines and set aside unused. The four directions I reworded for it (lines 2, 8, 18, 23) stay as
reworded; they fit either profile.
THE RECORD OF v3, NOT IN USE: profile as of 5 Dec, 10:16 PM (v3), after Ladi heard the first takes. Ladi, in the project chat, as the gameplay
thread reported it to me: "Rook doesn't sound like an African American man in the last couple takes", then
"Add that he is a African American upper middle class businessman from Atlanta". The profile now sent:
"Rook, a 28-year-old African American upper middle class businessman from Atlanta, and a father. A grown man's
voice: feeling, but never childlike or whiny. He speaks with the natural voice, rhythm and accent of a Black
man raised in Atlanta." The style line now opens "A young father" (was "A young working father").
MY READING, for anyone who finds this later: "upper middle class businessman" is Ladi's instruction to the
voice tool about how he should SOUND. It is not a story fact. In the story Rook is a lamplighter who earned
everything by work [Bible], and no line, caption or scene note should call him a businessman. So that my
notes do not pull against the profile inside the prompt, four directions lost the words "tradesman" and
"working man" at the same time (lines 2, 8, 18 and 23); their meaning is unchanged.
The text below this point describes the first version of the wrapper and is kept as the record.
Status, 5 Dec, 9:55 PM: the gameplay thread has taken both of my changes below, and its sample file now shows
lines 11 and 26 exactly as they would be sent. Ladi's yes came at 9:59 PM.
Sample for line 11: `gameplay/voice/final/part2-gemini/scripts/rook-remake-sample-prompt.txt`. Four parts:
1. Profile: "Rook, a 28-year-old Black man from Atlanta, a working father." This is his run 2 to 4 profile
   with "a father who says little" changed to "a working father" (the gameplay thread's change; I agree:
   "says little" is the idea that produced the sound Ladi disliked).
2. The scene: my Scene for the line.
3. Director's notes: one style line, then my Direction for the line, then "Say the line exactly once."
   The style line as the gameplay thread wrote it: "A young working father in a hurry to get home: quick,
   plain and direct, at his ordinary speaking pitch, conversational. He starts speaking straight away and
   keeps his pitch up through the end of each sentence; questions rise at the end like real questions."
   - MY CHANGE 1: "keeps his pitch up through the end of each sentence" could turn statements into questions
     ("My daughter's nine?"). Suggested: "He starts speaking straight away and finishes each statement on a
     level pitch; questions rise at the end like real questions."
   - MY CHANGE 2: for the three lines said to a child (1, 2 and 26), swap "in a hurry to get home: quick,
     plain and direct" for "talking to a child: kind, plain and warm", or the wrapper will rush the warmest
     lines he has.
4. The transcript: the line, word for word.
- Suggested order of work: make three first and play them beside his run 3 and 4 takes: "I'm ready.",
  "Could a man get through that gate, the way your crates did?" and "My daughter's nine. Has a girl come down
  these last few nights?". If those three sound like the same man as the yard, make the other 23.

## Strength
How much feeling shows in the voice.
- 1, plain: business. A man asking for a fact or taking a job.
- 2, pressing: he wants the answer and it can be heard.
- 3, the feeling shows: ONE line only, "My daughter's nine...".
Nothing here is as strong as his two shouts in the yard.

## The border road (dusk into night; he and the boy light the posts; he does not know the boy's name yet)
**1. "Keep it small."** Strength 1, warm.
- Scene: the first post, at dusk. The boy has sparked it and the flame is already going out. Rook is about to
  feed it. (The boy's own line here is still being chosen; this much is the same in every version.)
- Direction: an instruction to a child from a man who taught his own daughter this. Kind, plain and quick, the
  way you would say "hold it steady". Light on both words.

**2. "That small one took more feeding than any of them, and it's the steadiest one on the road."** Strength 2, warm.
- Scene: the end of the night's work. The last post has taken and the road is lit all the way back to the
  gate. The boy has just pointed out that even the small one is still going.
- Direction: praise the way a good teacher gives it to a pupil, by saying what the work did. Warm and
  easy, with a little amusement on "more feeding than any of them", then plain on "the steadiest one on the
  road". Said in one run, to the boy, looking back up the road.

## Run 2, the crew's brazier
**3. "One of what?"** Strength 2.
- Scene: Outrider has just said, pleased with himself, that you light a fire that size "to bring one of them
  down". Rook has never seen or heard of an offspring.
- Direction: a real question from a man who does not follow and wants to. Quick, at his ordinary pitch, the
  stress on "what". Wary and curious.
- (For people, not the prompt: this replaces my note of this morning for the line; see "Changed from my
  earlier notes" at the end.)

## The arrival (the city street, by day)
**4. "You paid her for Fen?"** Strength 2.
- Scene: Fen's mother has taken him indoors. The Fixer has handed Solenne a bag of coin, she has walked off
  without a word, and he has thanked Rook for his help "on this job".
- Direction: he has just understood that the boy's rescue was paid for, and he dislikes it. It is a charge put
  as a question: surprise with an edge, the pitch lifting on "paid". Quick, at talking volume. It is aimed at
  her, walking off with the coin, as much as at the man in front of him.

## The hub, first night (she has left; the Fixer and Rook are alone)
**5. "I'll walk them."** Strength 1.
- Scene: the Fixer has asked whether he would walk his crates to the order's gate tonight and keep the lamps
  lit, for pay. Rook has looked through the window at the lit column over the wall.
- Direction: decided, and quick. He is taking it for the gate more than for the coin. Firm and forward,
  starting at once.

**6. "I need to get back up to my island in the sky as soon as possible. Do you know a way up?"** Strength 2.
- Scene: the first thing he asks once they are alone. Solenne knew of the lift and would not take him to it.
  This man might help.
- Direction: fast and forward, the first sentence in one run with "as soon as possible" pressed. Then the
  question, direct and hopeful. He is asking a favour of a stranger, so it is polite and steady.

**7. "Is there another way besides the lift? Is this the only one?"** Strength 2.
- Scene: the Fixer has said the only way he knows is the lift, behind the order's wall, and that it does not
  carry people like them.
- Direction: he does not accept it and pushes straight back. The same speed as line 6, the second question
  right on the heels of the first. Pressing, and still polite.

**8. "What about a sky skiff? Is there one down here?"** Strength 2.
- Scene: the Fixer has said nobody has ever found another way.
- Direction: a new idea, grabbed at. Brighter than the two before it, with a lift on "sky skiff". He is a
  practical man thinking of the tool that would do the job. Still hopeful. It is his last try.

**9. "Have others fallen out of the sky?"** Strength 1 to 2, held back.
- Scene: his own question from the list. He is working toward asking about his daughter and is not ready to.
- Direction: an even, careful question, as if he were asking about the road ahead. Ordinary pitch and pace. He
  is keeping what he really wants to know to himself for one more question.

**10. "Were any of them children?"** Strength 2.
- Scene: the Fixer has said several have fallen over the years and most do not make the drop.
- Direction: closer to it now, and quicker than line 9. He needs this answer and it can be heard. "children"
  said clearly and steadily.

**11. "My daughter's nine. Has a girl come down these last few nights?"** Strength 3. The only line at full strength.
- Scene: the Fixer has said, gently, that some of those who fell were children, that some were taken in and
  others were not so lucky.
- Direction: a father talking about his child. "My daughter's nine." is simple, a thing he has said a hundred
  times, and this time his voice is only just steady on it. Then the question comes out fast and hoping. His
  ordinary pitch or a little above it. The voice holds together all the way through. He believes she is alive,
  so he is asking where she is, with hope.
- (For people, not the prompt: this is the only line at full strength. The game also plays this take on the
  street, when he asks Zohra at her stall, so it has to work said to a stranger there too. He is not mourning;
  he believes she is alive.)

**12. "Who is she?"** Strength 2.
- Scene: a question from the list. Solenne left earlier that night with "I'll be back later." He has travelled
  with her since the yard and she has told him nothing about herself.
- Direction: a blunt question with some dislike in it. Quick. He is wary of her and unimpressed.

**13. "The crew said she did something to another group."** Strength 1 to 2.
- Scene: the Fixer has said she is who the city sends for when someone is lost past the lamps, and that she
  charges for it.
- Direction: he is checking a story he heard from men he did not trust. Level and careful, at ordinary pace,
  leaving the Fixer room to answer. A slight lean on "did something": he does not know what it was.

**14. "What is this city?"** Strength 1.
- Scene: a question from the list. He is new to the place.
- Direction: plain curiosity from a man looking around a place that is new to him. Light and quick.

**15. "What are the people like?"** Strength 1.
- Scene: the Fixer has said everyone here fears a bright light as much as total darkness.
- Direction: practical. He is going to be working among them. Easy and conversational, the lightest line in
  the list.

**16. "I'm ready."** Strength 1.
- Scene: it ends the talk and starts the job at the gate.
- Direction: brisk, a man who is done talking and wants to start. Light and forward.

## The hub, second night (back from the gate; the Fixer is counting coin into his palm)
**17. "Could a man get through that gate, the way your crates did?"** Strength 2.
- Scene: he has just watched hands take the crates through the order's small gate and the gate shut with him
  outside.
- Direction: he has turned this over all the way back. He asks it like a question about a job, direct and
  even, and it matters to him a great deal. A slight lean on "a man". He wants a yes.

**18. "I'll light your lamps. When that gate sends for anything, I want to hear it from you."** Strength 2, firm.
- Scene: in the game this comes after line 23. Rook has asked for more work, and the Fixer has said the shops
  on the lamp line would pay to have their lamps lit through curfew.
- Direction: a bargain from a man with nothing to bargain with. "I'll light your lamps." is quick and settled.
  The second sentence is the firmest he is with the Fixer: steady, clear, said straight to him, man to
  man. Same pitch as the first sentence, and the two run close together.
- (For people, not the prompt: of the 26, this is the one to listen to hardest against his yard takes.)

**19. "What is the order?"** Strength 1.
- Scene: he has now stood at their wall and their gate.
- Direction: plain and quick. He wants the fact.

**20. "Are they good or bad?"** Strength 1 to 2.
- Scene: the Fixer has said they hold the lift and keep a kind of peace that people pay for.
- Direction: blunt and honest. It is a simple question and he means it simply. He needs to know who stands
  between him and the lift.

**21. "What are the offspring?"** Strength 1.
- Scene: he has fought one, and he still does not know what it was.
- Direction: a plain, serious question at ordinary pace, from a man who wants the fact.

**22. "What are the shadows?"** Strength 1 to 2.
- Scene: it follows line 21, and plays only if the player did not find the sign on the day walk. The shadows
  come for him when he shows no light, and he goes cold when one touches him.
- Direction: the same plain question, a shade more wary because this one is about him. Same pitch and pace.

**23. "Is there more work?"** Strength 1. (The same take plays on the second and third nights.)
- Scene: the last row of the list on both nights. Work is his reason to stay near the gate.
- Direction: matter of fact, a man asking for the next job. Quick and even.
- (For people, not the prompt: the same take plays on the second and third nights, so nothing should be heard
  under it.)

## The hub, third night
**24. "She said later. She hasn't come."** Strength 2.
- Scene: on the first night she said "I'll be back later." He has carried her shard through two jobs since.
- Direction: a fact put on the counter for the Fixer to answer. Two short sentences close together, at his
  ordinary pitch, businesslike. He is holding something of hers and wants to know where she is.
- (For people, not the prompt: he does not miss her.)

**25. "I'll take it."** Strength 1.
- Scene: the Fixer has said there is work across the water tomorrow night.
- Direction: quick and settled, as firm as line 5. It is his third job for the Fixer and he takes it for the
  same reason as the first: it keeps him near the gate. He is choosing it.
- (For people, not the prompt: this must not sound like habit or tiredness. "Never passive" is Ladi's rule for
  him.)

## The street, second night
**26. "Cold water, Fen. Hot sets it."** Strength 1 to 2, warm.
- Scene: the shutters have closed all down the row. At the one open door Fen has just told him he washed
  twice and the blood, which is Rook's, is still on the cloak.
- Direction: a father answering a child's worry with the practical thing. Kind, plain and quick, a little
  gentler than he is with adults, with some warmth on "Fen". Think of him telling his own daughter how to get
  a stain out. Light and matter of fact to the end.

## The net, end of run 1 (added 6 Dec, 2:43 PM; Ladi's go for takes: "You are good to go to voice these lines.", 2:43 PM)
**27. "I fell."** Strength 1.
- Scene: he has just lit a dead brazier alone in a wreck. Five strangers with lamps have walked up to his
  fire. Their leader has said, in a friendly way, "We watched something fall out of the cloud. I said a crate.
  Was I wrong?" These are the first words he says on the low grounds.
- Direction: he answers the question he was asked, at once, in his ordinary speaking voice, the way he would
  give his name to a stranger. Two words, the weight on "I", and he is finished.
- (For people, not the prompt: he gives the fact and nothing of how or why; that is his rule until Part 3. The
  feeling is in how little he says, so the take should add none.)

Outrider's two new lines either side of it are not Rook's and are not for this prompt. For whoever voices
him, match his two existing takes at the net ("That's new rope. That's not ours." and "You lit that? On your
own? Come and eat, friend."), since these sit between them:
- "We watched something fall out of the cloud. I said a crate. Was I wrong?" He is friendly and curious with
  a stranger. "I said a crate" is a small joke at his own expense, said with a smile. "Was I wrong?" is a real
  question, asked lightly.
- "That's quite a long way, isn't it?" Pleasant and light, as a man remarks on a long walk. He means it
  kindly, and he is already moving on to his next thought.
- (For people, not the prompt: Ladi's rule is that he must pass as a man who might be decent. He has a tin ear
  for feelings; he is being polite as he understands it.)
- (For people, staging, added 6 Dec 4:41 PM: after "That's quite a long way, isn't it?" the game holds 1.2 s before
  "You lit that?" [L, Ladi after playing it: the player needs time "to process the first thought"]. My "straight
  on" is withdrawn.)

## The crew's camp, run 1 to run 4, as ruled 7 Dec (added 7 Dec, 12:48 PM; Ladi's go, 12:44 PM: "Okay are there any open questions? Otherwise, let's send these lines in to be voiced and built.")
**The lines and acting notes for this whole stretch are now in `part2-crew-final-set.md`, part A**: 80 spoken
lines numbered V1 to V80 (29 of them Rook's), from the first night at the camp to Outrider's confession after
the fire. That file replaces, for this stretch: lines 1 and 2 above (the border road), line 3's neighbours in
run 2, and the whole of "The day at the crew's camp" below (lines 28 to 32 and the crew's lines with them).
- Unchanged words, so the existing takes stand if the manifest agrees: "Keep it small." (1), "One of what?"
  (3), "Where are the boy's people?" (28).
- Changed or new: everything else of Rook's in the stretch. Line 2 is now "That small one will still be going
  in the morning."; 29a is now "There is, every night. Lighting the lamps against it was my work."; 29b and 30
  are gone; 31 is now "That's the shutter catch off a lamp."; 32 is now "How far is the big town?".
- Rook's thoughts are bubbles and are not voiced. The two "..." bubbles are not voiced.
- How he sounds is unchanged: the sheet at the top of this file.

## SUPERSEDED 7 Dec by the section above: The day at the crew's camp (added 6 Dec, 6:09 PM; Ladi's go: "The lines all look good. we can voice them and add them to the build", 6:09 PM)
Daylight, the morning after his first night at the crew's fire. He walks round the camp and talks to them one
at a time. He wants the way home. Until the lamp hand says "the lift" he has no word for it.

> **DRAFT CHANGE, 6 Dec 8:10 PM. NO TAKES for 29a, 29b, 32, the lamp hand's two new lines or Outrider's new
> first line until Ladi's go arrives by id.** Ladi, 8:00 PM: "Rook asking about the lift on day 1 when it's not
> 100% that anyone has talked about a lift to him yet is wrong." Ladi, 8:03 PM: "I don't really like him
> dismissing her question or answering it so dismissively like her inquiries aren't important. That's out of
> character for him and he doesn't know these people and as far as he knows, they literally just saved him
> from wasting away in the darkness alone." The lines below are my draft [D] answering both.

**28. "Where are the boy's people?"** Strength 2.
- Scene: the cook, at her pot, has told him to sit. A hooded boy of about thirteen is asleep against a cart.
- Direction: a father asking a plain question about a child. Direct, at his ordinary pitch, a little gentler on
  "the boy". He wants the answer.

**29a. "Every night. I lit the lamps against it, that was my work. Yours is deeper, from the one night I've had of it."** Strength 1, warm. [D, replaces the old 29]
- Scene: a woman mending poles has just asked him, out of real curiosity, whether there is dark in the sky.
  These people took him in last night.
- Direction: he gives her question a proper answer, glad to be asked about his work. "Every night" comes
  first and sure. A little pride on "that was my work". The last sentence is offered to her as one worker to
  another, with the weight on "deeper".

**29b. "Who here knows the way back up?"** Strength 2. [D]
- Scene: she has just laughed at herself for asking a lamplighter about the dark. Now he asks his own question.
- Direction: friendly and direct, to someone he has just shared a word with. The weight is on "back up".

**30. "Where does that road go?"** Strength 1.
- Scene: to the man on watch at the camp gate, both of them looking down a road lined with lamp posts.
- Direction: practical, one man asking another the way. Ordinary to quick pace.

**31. "It's a shutter catch. Off a lamp."** Strength 1, warm.
- Scene: one of the crew has held up a small brass part and asked what it is; nobody has been able to tell him
  for a year.
- Direction: he names a part he has handled all his working life. Easy and sure, with a little warmth at being
  asked about lamps.

**32. "How far is the lift?"** Strength 2. [D, replaces "Can a man walk to the big town?"]
- Scene: to Outrider, the crew's leader, who has been a generous host. The lamp hand has just told him that
  Outrider is the only one of them who has seen the lift.
- Direction: polite and direct, as he is with the Fixer. He needs a plain answer. The weight is on "far".
- (For people, not the prompt: this is the father working out how to get home. It should be the most pointed of
  the day's lines. In the build it can only be heard after the lamp hand's first talk.)

### The crew's lines in the same scene (not Rook's, not for his prompt; for whoever voices them)
Match each one's existing takes. (For people: Ladi's rule of 6 Dec is that the camp gives reasons to think they
are regular people as well as reasons to doubt them, so every line here is played straight and friendly.)
- The cook, "Sit. It's the same pot as last night and there's plenty.": brisk and kind, an order that is a
  welcome.
- The cook, "He's not said. He came in out of the dark one night and sat down by the pot, so he gets fed. Same
  as you. Sit.": matter-of-fact and fond of the boy. "Same as you" is warm. The last "Sit." ends the subject.
- The cook, "Sit and eat.": the same, shorter.
- The lamp hand, "Is there dark up there? Proper dark, like this?": eager; she really wants to know.
- The lamp hand, "A lamp man! And here's me asking a lamp man about the dark." [D, new]: delighted, laughing
  at herself. She has met someone of her own trade.
- The lamp hand, "The lift? Outrider. He's the only one of us has seen it, the rest never... ask him." [D,
  replaces "Outrider. Only him, the rest of us never... ask him."]: "The lift?" is her checking she has
  understood him. Then quick and helpful. She starts to explain and cheerfully gives it up.
- The lamp hand, "Mind the hooks, I've only now put an edge on them.": a friendly warning from someone busy
  with her work.
- The gate one, "The yard. Old walls. There's posts the whole way, if anybody'd light them.": offhand, a man on
  a long watch glad of a word.
- The gate one, "Fine by day as far as the first post. After that, I'd not.": easy, practical advice.
- The lantern man, "What's this off, do you know? A year I've had it and nobody can tell me.": keen, a
  collector with a puzzle.
- The lantern man, "A shutter catch. A year, and it's a shutter catch.": delighted, laughing at himself.
- The lantern man, "A shutter catch. I'd never have got that.": pleased, still turning it over in his hand.
- Outrider, "Three nights, friend, to the big town, and not a lamp on the road. Can a man walk that alone with no light in him?
  He cannot, and I'd be a poor host to let you try. Stay till you've your legs under you, and we'll see you
  onto it ourselves.": warm and sensible, a host looking after a guest. He asks his question and answers it
  himself in the same breath. [D: "to the big town" added 6 Dec 8:02 PM, so it needs a new take.]
- Outrider, "Are you short of anything, friend? You are not, you've only to ask.": generous and easy.

## Changed from my earlier notes (for people; none of this goes into a style prompt)
- "One of what?" My note of 5 Dec, 11:30 AM in `voice-direction-runs2-4.md` read "Guarded, quiet, flat,
  unhurried". That wording is withdrawn for this remake. Those are the words that produced the sound Ladi
  heard with the Fixer.
- The complaint is named once, at the top of this file, and nowhere in the line notes, so that a line note
  can be pasted into a prompt as it stands.

## Checked
One cold check against the bible, the hub beats, the Fixer's questions, the day passage, the city walk and the
run 2 to 4 notes (5 Dec, 9:52 PM). It found, and I fixed: line 1's scene rested on a line of the boy's that
Ladi had rejected; "Who is she?" is a list row and she has not "just" left; "I'll take it." was directed as
tired habit, which breaks "never passive" [L]; "You paid her for Fen?" was directed as not accusing, when the
hub beats call it "Rook's charge against them, which is the point of the line"; "uneasy" about Solenne's
absence is a feeling no doc gives him; and three scene claims I could not support (that the Fixer fed him,
that he picks up his staff, that the shadows come on every job).

## If Ladi hears the first three as too deep (written 5 Dec, 10:01 PM; NOT in use unless Ladi says so)
The gameplay thread measured the first three takes before anyone heard them: median pitch 134 Hz ("I'm
ready."), 147 Hz (the gate question) and 130 Hz ("My daughter's nine..."), against 148 Hz for "I need that
lantern..." and 185 Hz for his two raised lines in the yard. My read [mine]: the raised lines are not a fair
match for talk across a counter; the lantern line is, and the gate question sits on it. "I'm ready." and the
daughter line are about two semitones under it. Ladi's ear decides.
Fallbacks, cheapest first:
1. No new take: leave off his usual one-semitone drop on these lines, or lift them a little in the edit as
   was done for Fen. The acting stays as it is.
2. Line 11, new direction: "A father talking about his child. His voice sits a little higher than usual, the
   way a voice does when a man is hoping. \"My daughter's nine.\" is simple and light, a thing he has said a
   hundred times; the pitch lifts on \"nine\". Then the question comes out fast and rises all the way to the
   end. The voice holds together throughout. He believes she is alive, so he is asking where she is, with
   hope." (This drops "only just steady", which I suspect pulled the voice down.)
3. Line 16, new direction: "Brisk and light, pitched a little up, the way a man says it when he is already
   moving. He is done talking and wants to start."
4. Style line, only if the other 23 also come back deep: change "at his ordinary speaking pitch" to "in a
   light, clear speaking voice".
