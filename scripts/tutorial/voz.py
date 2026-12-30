import json,subprocess,os,urllib.request,concurrent.futures as cf
D=os.path.dirname(os.path.abspath(__file__))
L=["¡Código secreto! Dos equipos, un tablero, y cada uno con su celu.",
"Uno arma la partida: palabras o dibujos, una temática, y los equipos se mezclan solos.",
"Cada equipo tiene un líder. Y solo el líder ve el mapa: cuáles son las suyas, cuáles las del otro... y cuál es la prohibida.",
"En su turno, el líder dice en voz alta una palabra y un número. Por ejemplo: playa, dos. O sea: dos cartas nuestras van con playa.",
"El equipo lo charla, y cada uno señala su carta en el celu. ¿Están de acuerdo? Uno la mantiene apretada, y se da vuelta.",
"¿Es de ustedes? ¡Siguen! Pueden arriesgar una más que el número.",
"¿Es del otro equipo, o de nadie? Se les termina el turno.",
"Y si tocan la prohibida... pierden en el acto.",
"Gana el equipo que encuentra primero todas las suyas. Tres puntos para cada uno.",
"Y ojo, líder: ni caras, ni gestos. ¡A jugar!"]
json.dump(L,open(f'{D}/lineas.json','w'),ensure_ascii=False)
def g(i):
    r=urllib.request.Request('https://api.openai.com/v1/audio/speech',data=json.dumps({"model":"gpt-4o-mini-tts","voice":"ash","input":L[i],"instructions":"Hablá en español rioplatense de Buenos Aires, con acento porteño bien marcado (voseo, 'y' y 'll' como 'sh'). Tono de amigo que explica un juego antes de arrancar: entusiasta, claro, ágil, con una sonrisa. Ritmo dinámico, sin pausas largas.","response_format":"wav"}).encode(),headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'Content-Type':'application/json'})
    open(f'{D}/r{i}.wav','wb').write(urllib.request.urlopen(r,timeout=50).read())
    c="silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04"
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{D}/r{i}.wav','-af',f'{c},areverse,{c},areverse,loudnorm=I=-16:TP=-1.5','-ar','48000','-ac','1',f'{D}/v{i}.wav'],check=True)
    t=subprocess.run(['curl','-s','-m','40','https://api.openai.com/v1/audio/transcriptions','-H','Authorization: Bearer '+os.environ['OPENAI_API_KEY'],'-F',f'file=@{D}/v{i}.wav','-F','model=gpt-4o-transcribe','-F','language=es'],capture_output=True,text=True).stdout
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{D}/v{i}.wav']))
    return round(d,2),t[:170]
with cf.ThreadPoolExecutor(10) as e: R=list(e.map(g,range(len(L))))
json.dump([d for d,_ in R],open(f'{D}/dur.json','w')); [print(*x) for x in R]; print('total',sum(d for d,_ in R))
