import json,subprocess,os,unicodedata,re,concurrent.futures as cf
D=os.path.dirname(os.path.abspath(__file__)); L=json.load(open(f'{D}/lineas.json'))
n=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode())
def g(i):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{D}/v{i}.wav','-af','atempo=1.13',f'{D}/f{i}.wav'],check=True)
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{D}/f{i}.wav']))
    r=json.loads(subprocess.run(['curl','-s','-m','40','https://api.openai.com/v1/audio/transcriptions','-H','Authorization: Bearer '+os.environ['OPENAI_API_KEY'],'-F',f'file=@{D}/f{i}.wav','-F','model=whisper-1','-F','language=es','-F','response_format=verbose_json','-F','timestamp_granularities[]=word'],capture_output=True,text=True).stdout)
    w=[(n(x['word']),x['start']) for x in r['words']]; mias=L[i].split(); out=[]
    for k,m in enumerate(mias):
        j=min(len(w)-1,round(k*len(w)/len(mias))); c=[q for q in range(max(0,j-3),min(len(w),j+4)) if w[q][0]==n(m)]
        out.append([m,round(w[min(c,key=lambda q:abs(q-j))][1] if c else w[j][1],2)])
    return d,out
with cf.ThreadPoolExecutor(10) as e: R=list(e.map(g,range(len(L))))
t=0.5; E=[]
for d,w in R: E.append({'t':round(t,3),'d':round(d,3),'w':[[a,round(t+b,3)] for a,b in w]}); t+=d+0.28
json.dump({'e':E,'fin':round(t+1.3,2)},open(f'{D}/tl.json','w'),ensure_ascii=False); print('fin',round(t+1.3,2)); [print(x['t'],x['d'],' '.join(f"{a}@{b}" for a,b in x['w'])) for x in E]
