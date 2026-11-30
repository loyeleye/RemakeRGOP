import os,json,sys,urllib.request,time
T=", realistic field recording, no music"
# name: (prompt, seconds, prompt influence, loop)
S={
"splash":("a teenage girl jumps from high stone steps and plunges into a river: a short whoosh of air, one big deep splash, then spray and droplets falling back onto the water",3,0.6,False),
"bank-cheer":("a small group of six teenagers on a riverbank whooping, cheering and laughing at once, outdoors, no words",6,0.5,False),
"bank-bed":("river ambience: small waves lapping steadily against stones at the water's edge, a gentle flowing river, songbirds in nearby trees, light breeze in leaves, nobody present, no breathing, no footsteps",15,0.4,True),
"lamps-bed":("quiet evening workroom, several oil lamp wicks softly crackling and hissing, an occasional small snip of scissors, crickets outside an open window, no voices",15,0.4,True),
"edge-bed":("strong steady wind high on a cliff edge, a large crowd of people murmuring quietly under the wind, cloth flapping, no clear words",15,0.4,True),
"collar":("a cloth shirt collar tugged and straightened by hand, small fabric rustles, close and quiet indoors",3,0.6,False),
"hall-crowd":("a crowd of people murmuring and waiting outside a large stone hall, shuffling feet on stone, low excited chatter with no clear words",15,0.4,True),
"hall-hush":("inside a large quiet stone hall, a hushed audience, one soft cough, feet shuffling, a wooden bench creaks, faint echo, no voices speaking",12,0.4,True),
"glass-turn":("a glass hourglass set down on a wooden table with one soft knock, immediately followed by a clear steady hiss of fine sand pouring through the narrow neck, close up",3,0.6,False),
"hall-cheer":("an audience inside a stone hall bursting into cheering and applause, echoing, no words",6,0.5,False),
"night-bed":("a quiet room at night, someone packing a canvas bag, a leather strap buckled, soft wind outside the window, no voices",12,0.4,True),
"muster-bed":("dawn outdoors, a large group of people assembled and standing quietly, a cool wind, a few early birds, low murmuring with no clear words",15,0.4,True),
}

takes=sys.argv[1].split(",") if len(sys.argv)>1 else ["a","b"]
want=sys.argv[2:] or list(S)
log=open("gen.log","a"); total=0
for n in want:
    t,d,pi,lp=S[n]
    for k in takes:
        f=f"raw/{n}-{k}.mp3"
        if os.path.exists(f): continue
        body={"text":t+T,"duration_seconds":d,"prompt_influence":pi,"model_id":"eleven_text_to_sound_v2"}
        if lp: body["loop"]=True
        req=urllib.request.Request("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128",data=json.dumps(body).encode(),headers={"xi-api-key":os.environ["ELEVENLABS_API_KEY"],"Content-Type":"application/json"})
        try:
            r=urllib.request.urlopen(req,timeout=180)
            open(f,"wb").write(r.read())
            c=r.headers.get("character-cost"); total+=int(c or 0)
            line=f"{time.strftime('%Y-%m-%d %H:%M:%S UTC',time.gmtime())}\t{n}-{k}\t{d}s\tloop {lp}\tcredits {c}\t{t+T}"
            print("ok",n,k,d,"cost",c,flush=True); log.write(line+"\n"); log.flush()
        except urllib.error.HTTPError as e:
            print(n,"HTTP",e.code,e.read().decode()[:300]); sys.exit(1)
print("total credits",total)
