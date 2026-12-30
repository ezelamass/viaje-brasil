import json,os,subprocess,wave,numpy as np
D=os.path.dirname(os.path.abspath(__file__)); T=json.load(open(f'{D}/tl.json')); R=48000; N=int(T['fin']*R); mus=np.zeros(N); fx=np.zeros(N); voz=np.zeros(N); rng=np.random.default_rng(3)
def pon(b,x,t,g=1):
    i=int(t*R); x=x[:max(0,N-i)]; b[i:i+len(x)]+=x*g
def nota(f,d,br=.25):  # marimba: fundamental y un armónico corto
    t=np.arange(int(d*R))/R; return (np.sin(2*np.pi*f*t)*np.exp(-t*6)+br*np.sin(2*np.pi*4*f*t)*np.exp(-t*22))*np.minimum(1,t*400)
def bajo(f,d): t=np.arange(int(d*R))/R; return np.sin(2*np.pi*f*t)*np.exp(-t*3.2)*np.minimum(1,t*150)
def sh(d=.05): t=np.arange(int(d*R))/R; x=rng.standard_normal(len(t)); return np.diff(x,prepend=0)*np.exp(-t*70)
h=lambda n:440*2**((n-69)/12); neg=60/112
AC=[(48,[64,67,71,74]),(45,[64,67,69,72]),(50,[62,65,69,72]),(43,[62,65,67,71])]; P=[0,1.5,2,3,4.5,5.5,6,7]
c=0
while c*4*neg<T['fin']:
    b,v=AC[c%4]; t0=c*4*neg
    for k,o in enumerate(P): pon(mus,nota(h(v[(k*2+c)%4]+12*(k%3==2)),.9),t0+o*neg/2,.17)
    for o in (0,1.5,2,3.5): pon(mus,bajo(h(b-12*(o==2)),.6),t0+o*neg,.30)
    for o in range(8): pon(mus,sh(),t0+o*neg/2,.035 if o%2 else .02)
    c+=1
E=T['e']; q=lambda i,s,k=0:[w[1] for w in E[i]['w'] if s in w[0].lower()][k]
def barrido(d,a,b): t=np.arange(int(d*R))/R; return np.sin(2*np.pi*np.cumsum(np.linspace(a,b,len(t)))/R)*np.sin(np.pi*t/d)
pop=barrido(.09,420,900); din=lambda ns:[(h(n),i*.09) for i,n in enumerate(ns)]
for e in E[1:]: pon(fx,barrido(.32,260,780),e['t']-.24,.10)
for i,s in [(1,'palabras'),(1,'dibujos'),(1,'temática'),(2,'líder'),(2,'mapa'),(3,'playa'),(3,'dos'),(4,'señala'),(6,'otro'),(6,'nadie'),(8,'tres'),(9,'caras'),(9,'gestos')]: pon(fx,pop,q(i,s)-.08,.22)
for f,o in din([72,76,79,84]): pon(fx,nota(f,.8,.4),q(4,'vuelta')-.15+o,.3)
for f,o in din([67,72,76,79,84,88]): pon(fx,nota(f,.9,.4),q(8,'suyas')+o,.26)
for f,o in din([72,79,84]): pon(fx,nota(f,.9,.4),q(9,'jugar')+o,.28)
t=np.arange(int(.7*R))/R; pon(fx,np.sign(np.sin(2*np.pi*np.linspace(190,70,len(t))*t))*np.exp(-t*4.5),q(7,'prohibida')-.2,.11)
for i,e in enumerate(E):
    w=wave.open(f'{D}/f{i}.wav'); x=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768; assert w.getframerate()==R; pon(voz,x,e['t'])
env=np.convolve(np.abs(voz),np.ones(R//5)/(R//5),'same')[:N]; duck=1-.55*np.minimum(1,env/.04)
mix=voz*1.0+fx*.8+mus*duck*.55; fin=np.ones(N); fin[-int(.9*R):]=np.linspace(1,0,int(.9*R)); mix*=fin; mix/=max(1,np.abs(mix).max()/.95)
o=wave.open(f'{D}/mix.wav','wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(R); o.writeframes((mix*32767).astype(np.int16).tobytes())
v=lambda x:20*np.log10(np.sqrt(np.mean(x[int(20*R):int(40*R)]**2))); print('voz',v(voz),'musica',v(mus*duck*.55),'fx',v(fx*.8),'pico',np.abs(mix).max())
