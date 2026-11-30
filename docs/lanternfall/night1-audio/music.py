# NOT RUN until Ladi says yes on the card. Two 60 s takes, one loop for the first night (1e, camp walk, 1-2a).
import os,json,urllib.request,sys
P=("Instrumental underscore, no vocals, no drums, no melody. Night at a strangers' campfire in a dark wasteland; "
   "the listener does not trust these people yet. A squeezebox (accordion) holds low, breathing drone chords that shift "
   "slowly and never resolve; a fiddle plays only sparse long bowed notes, harmonics and soft scrapes, never a tune, never "
   "a phrase anyone could hum. Lots of space and silence between sounds. Wary, uneasy, watchful, not sad, not warm, not "
   "a folk jig. D minor with a C pedal underneath, very slow, around 60 BPM. Even and steady from start to end, no build, "
   "no climax, so it loops seamlessly.")
for i in sys.argv[1:]:
    body={"prompt":P,"music_length_ms":60000,"force_instrumental":True,"model_id":"music_v1"}
    req=urllib.request.Request("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128",data=json.dumps(body).encode(),headers={"xi-api-key":os.environ["ELEVENLABS_API_KEY"],"Content-Type":"application/json"})
    try:
        r=urllib.request.urlopen(req,timeout=300); open(f"wary-{i}.mp3","wb").write(r.read()); h=dict(r.headers); print("ok",i,h.get("character-cost"),flush=True)
    except urllib.error.HTTPError as e: print("HTTP",e.code,e.read().decode()[:400]); break
