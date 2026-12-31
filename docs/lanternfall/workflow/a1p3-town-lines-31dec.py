import sys,re,html
page=sys.argv[1]
s=open(page).read()
S='/tmp/claude-0/-home-user/a8f63245-0620-5f22-98da-6bc5ec2e2a5c/scratchpad/'
md=open(S+'a1p3-town-lines-31dec.md').read()
md=md[md.index('## 1. The pickers'):md.index('## The scene check, place by place')]
L='<span class="who l">Ladi</span>'; D='<span class="who d">Draft</span>'
LADI={21:'Bible'}
cards=''
for block in re.split(r'\n(?=## )',md.strip()):
    lines=block.strip().split('\n')
    title=re.sub(r'^## \d+\. ','',lines[0])
    out=''
    for ln in lines[1:]:
        if not ln.strip(): continue
        m=re.match(r'^(\d+)\. (.*)$',ln)
        if m:
            n=int(m.group(1)); t=m.group(2).replace(' [Bible]','')
            who,_,said=t.partition(': ')
            tag=' <span class="who l">Bible</span>' if n in LADI else ''
            out+=f'<span style="display:block;padding-left:2.2em;text-indent:-2.2em;color:var(--ink)"><b style="color:var(--lantern);font-weight:700">{n}.</b> <b style="font-weight:600">{html.escape(who,quote=False)}:</b> {html.escape(said,quote=False)}{tag}</span>'
        else:
            out+=f'<span style="color:var(--muted);font-size:.92rem">{html.escape(ln,quote=False)}</span>'
    cards+=f'<div><span class="eyebrow">Town</span><b>{html.escape(title,quote=False)}</b>{out}</div>'
sec=f'''<!--TOWN-->
<section class="opt" id="townlines" style="--c:#8fd0c0" aria-labelledby="townlines-h">
  <div class="opt-head"><span class="num">Town</span><h2 id="townlines-h">The town by day, in lines</h2><span class="tag pick">For Ladi's feedback · 31 Dec</span></div>
  <div class="col">
    <p>Seven places and the streets, written to the lines the build is holding places for. Every line is my draft except Rook's "I fell.", which is the bible's. Keep or strike by number. The grey text is what the player sees.</p>
  </div>
  <div class="legend"><span>{L} Ladi's own direction or ruling</span><span>{D} my draft, not judged</span></div>
  <div class="place" style="grid-template-columns:repeat(auto-fit,minmax(330px,1fr))">{cards}</div>
  <div class="reasons">
    <div class="reason"><b>Nobody hands him a job</b><span>You turned down a list of jobs from the Fixer and quests pressed on the player. So nobody in these lines asks Rook for anything. The pickers say why they won't go out, the watchman says where a man went, the hunters offer. What he does about it is the player's.</span></div>
    <div class="reason"><b>The boy the pickers lost is Fen</b><span>The bible has Fen picking that field and losing the others at dusk. So the picker nods at him, and Fen says he wasn't lost. This is my reading of the bible and it is new on screen.</span></div>
    <div class="reason"><b>How they were checked</b><span>One check against the bible, with no hard break. One cold read. Then three cold readers chose between the first wording and this one, in three orders, and all three chose this one. The line all three named was Fen's "I wasn't lost". They preferred the first wording at the fallen's fire, so those two lines came back.</span></div>
    <div class="reason"><b>Weakest, by my own count</b><span>30 and 32 may be too thin to voice. The five voices in the crowd (34 to 38) can read as a checklist of the other places. Fen's joke at the stall is one wrong idea said three ways, which is his rule, and may be one too many. Line 45 sets up line 46, and only plays if he helped the pickers.</span></div>
    <div class="reason"><b>Not here yet</b><span>The sale in the Fixer's room, with the warning of a night, is its own scene and comes next.</span></div>
  </div>
</section>
<!--/TOWN-->
'''
if '<!--TOWN-->' in s:
    s=re.sub(r'<!--TOWN-->.*?<!--/TOWN-->\n',lambda m:sec,s,flags=re.S)
else:
    assert s.count('<!--/NIGHT-->\n')==1
    s=s.replace('<!--/NIGHT-->\n','<!--/NIGHT-->\n\n'+sec)
j="{const a=el('a','',`<span class=\"dot\"></span>The second map`);a.href='#map2'"
if "a.href='#townlines'" not in s:
    assert s.count(j)==1
    s=s.replace(j,"{const a=el('a','',`<span class=\"dot\"></span>The town, in lines`);a.href='#townlines';a.style.setProperty('--c','#8fd0c0');jump.appendChild(a);}\n"+j)
open(page,'w').write(s)
print('ok',len(s))
