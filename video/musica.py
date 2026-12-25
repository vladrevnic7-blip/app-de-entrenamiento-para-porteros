# Música y efectos originales, sintetizados. 80 pulsaciones por minuto: cada escena de 3 s es un compás
import numpy as np, wave
from scipy.signal import butter, sosfilt, fftconvolve
R=48000; D=28.0; N=int(R*D); rng=np.random.default_rng(7); L=np.zeros((N+R*3,2))
f=lambda m:440*2**((m-69)/12); tt=lambda d:np.arange(int(R*d))/R
def filt(x,kind,c,o=2): return sosfilt(butter(o,np.array(c)/(R/2),kind,output='sos'),x)
def put(b,x,t,g=1,pan=0):
    i=int(t*R); x=np.asarray(x); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(b)-i); b[i:i+n,0]+=x[:n]*g*np.sqrt((1-pan)/2)*1.414; b[i:i+n,1]+=x[:n]*g*np.sqrt((1+pan)/2)*1.414
new=lambda:np.zeros_like(L)
drums,bass,mel,pad,fx,wet=(new() for _ in range(6))
def kick():
    t=tt(.42); return np.sin(2*np.pi*(48*t+ (150-48)/38*(1-np.exp(-38*t))))*np.exp(-t*7.5)+.35*np.exp(-t*900)*rng.standard_normal(len(t))
def clap():
    t=tt(.32); n=filt(rng.standard_normal(len(t)),'bandpass',[900,5200]); e=sum(np.where(t>=o,np.exp(-(t-o)*(130 if o<.03 else 17)),0) for o in(0,.011,.022,.033)); return n*e*.8+.5*np.sin(2*np.pi*190*t)*np.exp(-t*30)
def hat(d=.05): t=tt(d*4); return filt(rng.standard_normal(len(t)),'highpass',7800)*np.exp(-t/d*1.3)
def sub(m,d):
    t=tt(d); g=f(m)*(1+.5*np.exp(-t*45)); x=np.sin(2*np.pi*np.cumsum(g)/R); return np.tanh(x*2.1)*np.minimum(1,t*300)*np.exp(-t*1.1)*np.clip((d-t)*25,0,1)
def pluck(m,d=.7,br=1):
    t=tt(d); p=2*np.pi*f(m)*t; x=np.sin(p+2.2*br*np.exp(-t*9)*np.sin(2*p))+.35*np.sin(2*p)*np.exp(-t*12); return x*np.minimum(1,t*400)*np.exp(-t*5.2)
def saw(m,d,cut):
    t=tt(d); x=sum(2*((f(m+c)*t+rng.random())%1)-1 for c in(-.09,0,.08))/3; return filt(x,'lowpass',cut,2)
C={'Dm':[38,62,65,69,72],'Bb':[34,58,62,65,69],'F':[41,60,65,69,72],'C':[36,60,64,67,74],'Gm':[43,58,62,67,70],'A':[33,57,61,64,69]}
bars=[(0,'Dm'),(3,'Dm'),(6,'Bb'),(9,'F'),(12,'C'),(15,'Dm'),(18,'Bb'),(21,'Gm'),(22.5,'A'),(24,'F')]; s=3/16
K,Kt=kick(),[]
for i,(t0,c) in enumerate(bars):
    ln=(bars[i+1][0] if i+1<len(bars) else 28)-t0; ch=C[c]; st=int(round(min(ln,3)/s)); intro=t0<3; end=t0>=24
    for q in ch[1:]:
        x=saw(q,ln+.25,500 if intro else 1500); t=tt(ln+.25)[:len(x)]; env=np.minimum(1,t*(1.2 if intro else 8))*np.clip((ln+.25-t)*(.7 if end else 6),0,1); put(pad,x*env,t0,.085,(-1)**q*.45)
    seq=[1,3,2,4,3,2,4,1]; 
    for j,k in enumerate([0,2,3,6,8,10,11,14]):
        if k<st: put(mel,pluck(ch[seq[j]]+12,br=.35 if intro else 1),t0+k*s,.17 if intro else .2,.35*(-1)**j)
    if intro:
        for k in range(8,16): put(drums,hat(.03),t0+k*s,.05+.012*(k-8))
        continue
    if end:
        put(drums,K,t0,1.0); put(bass,sub(ch[0],3.6),t0,.5)
        for q in ch[1:]: put(mel,pluck(q+12,2.4),t0,.16); put(mel,pluck(q+24,1.6,.5),t0+3*s,.05)
        for k in(4,8,12): put(drums,hat(.05),t0+k*s,.09,.3)
        put(drums,clap(),t0+8*s,.3); put(drums,K,t0+8*s,.6); Kt+=[t0,t0+8*s]; continue
    ks=[0,6,10] if st==16 else [0,5]; ks+= [13] if i%2 and st==16 else []
    for a,k in enumerate(ks): put(drums,K,t0+k*s,1.0 if k==0 else .82); Kt.append(t0+k*s); nx=(ks[a+1] if a+1<len(ks) else st); put(bass,sub(ch[0],(nx-k)*s*.97),t0+k*s,.44)
    if st==16: put(drums,clap(),t0+8*s,.62)
    else: put(drums,clap(),t0+4*s,.5)
    for k in range(st): put(drums,hat(.045 if k%4!=2 else .12),t0+k*s,(.15 if k%2==0 else .09)*(1.15 if k%4==2 else 1),.3)
    if st==16:
        for r in range(4): put(drums,hat(.02),t0+14*s+r*s/2,.07+.02*r,-.3)
# Efectos sincronizados con la imagen
def whoosh(d,g0,g1):
    t=tt(d); n=rng.standard_normal(len(t)); e=(t/d)**2.4; lo=filt(n,'bandpass',[250,900]); hi=filt(n,'bandpass',[1500,6000]); return (lo*(1-t/d)+hi*(t/d)*.8)*e*np.clip((d-t)*90,0,1)
def hit(big=1):
    t=tt(.5); th=np.sin(2*np.pi*(62*t+(210-62)/45*(1-np.exp(-45*t))))*np.exp(-t*13); sl=filt(rng.standard_normal(len(t)),'bandpass',[700,3200])*np.exp(-t*75); net=filt(rng.standard_normal(len(t)),'highpass',3800)*np.exp(-t*9)*np.minimum(1,t*50); return big*th*.9+sl*1.1+net*.22
for h in(3,6,9,12,15,18,21): put(fx,whoosh(.42,0,1),h-.42,.42,.4*(-1)**(h//3)); put(fx,hit(),h,.62)
for h in(21.75,22.5,23.25): put(fx,whoosh(.24,0,1),h-.24,.3); put(fx,hit(.6),h,.42)
put(fx,whoosh(.42,0,1),23.58,.45); t=tt(.25); put(fx,filt(rng.standard_normal(len(t)),'bandpass',[250,1800])*np.exp(-t*34)*1.6+np.sin(2*np.pi*95*t)*np.exp(-t*22),24,.7)   # el portero la atrapa
t=tt(.3); put(fx,filt(rng.standard_normal(len(t)),'bandpass',[300,2500])*np.exp(-t*30)+.8*np.sin(2*np.pi*80*t)*np.exp(-t*20),1.72,.4)                                      # cae la libreta
for h in(7.15,10.15): t=tt(.06); put(fx,np.sin(2*np.pi*1900*t)*np.exp(-t*110),h,.3)
for h,m in((13.52,76),(16.52,77),(19.52,74),(24.85,77)): put(fx,pluck(m+12,.4,.3),h,.15); put(fx,pluck(m+19,.6,.3),h+.09,.13)
t=tt(1.5); ris=filt(rng.standard_normal(len(t)),'highpass',2500)*(t/1.5)**3; put(fx,ris,1.5,.11)
# El bombo deja sitio; reverberación corta
sc=np.ones(len(L)); 
for h in Kt: i=int(h*R); e=1-.62*np.exp(-tt(.4)*9); sc[i:i+len(e)]=np.minimum(sc[i:i+len(e)],e)
pad*=sc[:,None]; mel*=(.5+.5*sc)[:,None]
dl=new(); n=int(R*s*3); dl[n:]+=mel[:-n,::-1]*.34; dl[2*n:]+=mel[:-2*n]*.13; mel+=dl
t=tt(1.7); ir=np.stack([filt(rng.standard_normal(len(t)),'bandpass',[250,7000])*np.exp(-t*4.2) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
send=mel*.5+pad*.35+fx*.35+drums*.07
for c in(0,1): wet[:,c]=fftconvolve(send[:,c],ir[:,c])[:len(wet)]*.42
x=(drums*.7+bass*.58+mel*1.25+pad*1.25+fx*.85+wet)[:N]
x=np.stack([filt(x[:,c],'highpass',28) for c in(0,1)],1); x=np.tanh(x*1.15)/np.tanh(1.15)
fd=np.clip((D-np.arange(N)/R)/.9,0,1)**1.3; x*=fd[:,None]; x*=.89/np.abs(x).max()
with wave.open('musica.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
for n,b in(('bateria',drums*.62),('bajo',bass*.8),('melodia',mel),('colchon',pad*1.05),('efectos',fx*.85)): print(n,round(20*np.log10(np.sqrt((b[:N]**2).mean())+1e-9),1),'dB')
