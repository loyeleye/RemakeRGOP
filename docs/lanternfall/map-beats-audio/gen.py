import os,json,urllib.request,time
T=", realistic sound effect, outdoors at night, no music, no voices"
S={"throw":("a small iron oil lantern hurled hard through the air, a quick rising whoosh with a faint flutter of flame trailing, starting instantly",2),
"far-land":("far away in the dark, a small metal lantern hits stony ground, a distant clank and a few small tumbling rattles, then silence",3),
"scatter":("five or six people suddenly running away across gravel and packed earth, scrambling boots, a wooden cart creaking as someone climbs in, cloth rustle, receding",4)}
log=open("gen.log","a"); tot=0
for n,(t,d) in S.items():
    for k in "ab":
        body={"text":t+T,"duration_seconds":d,"prompt_influence":0.55,"model_id":"eleven_text_to_sound_v2"}
        req=urllib.request.Request("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128",data=json.dumps(body).encode(),headers={"xi-api-key":os.environ["ELEVENLABS_API_KEY"],"Content-Type":"application/json"})
        r=urllib.request.urlopen(req,timeout=180); open(f"raw/{n}-{k}.mp3","wb").write(r.read()); c=r.headers.get("character-cost"); tot+=int(c or 0)
        log.write(f"{time.strftime('%Y-%m-%d %H:%M:%S UTC',time.gmtime())}\t{n}-{k}\t{d}s\tcredits {c}\t{t+T}\n"); print(n,k,c,flush=True)
print("total",tot)
