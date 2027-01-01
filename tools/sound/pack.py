"""Cuts, levels and packs the recorded sounds into sound/voices.js and sound/place.js.
   python3 pack.py ../../sound, with the recordings and the YAMNet model (which finds the cleanest stretch) in ./raw or $SOUNDS
   Every recording is public domain (CC0); sources are listed in sound/CREDITS.md."""
import subprocess,numpy as np,sys,csv,base64,json,os,glob
import onnxruntime as ort
SR=44100; SRC=os.environ.get('SOUNDS','raw')+'/'; OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
Y=ort.InferenceSession(SRC+'yam/yamnet.onnx',providers=['CPUExecutionProvider']); NM=[r['display_name'] for r in csv.DictReader(open(SRC+'yam/map.csv'))]
def load(f,sr=SR): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(np.float64)
def filt(x,af): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','f64le','-ar',str(SR),'-ac','1','-i','-','-af',af,'-f','f64le','-'],input=x.tobytes(),capture_output=True).stdout,np.float64).copy()
BAD=['Vehicle','Car','Aircraft','Music','Train','Dog','Engine','Siren','Motor vehicle (road)']
def best(f,L,want,bad):
    x=load(f,16000).astype(np.float32); sc=Y.run(None,{'waveform':x/(abs(x).max()+1e-9)*.8})[0]; g=sc[:,[NM.index(w) for w in want]].mean(1)-1.2*sc[:,[NM.index(w) for w in bad]].max(1); n=max(1,int(L/.48)); 
    c=np.convolve(g,np.ones(n)/n,'valid') if len(g)>=n else np.array([0]); i=int(c.argmax()); return i*.48,float(c.max())
def loop(f,L,want,bad=BAD,xf=1.2,at=None,af='highpass=f=60',rms=.09,sr=24000,q='32k'):
    x=load(SRC+f); d=len(x)/SR; L=min(L,d-xf-.1); s,score=(at,0) if at is not None else best(SRC+f,L+xf,want,bad); s=max(0,min(s,d-L-xf-.02)); n=int(L*SR); m=int(xf*SR); y=filt(x[int(s*SR):int(s*SR)+n+m],af); y=y[:n+m]; t=np.linspace(0,np.pi/2,m); z=y[:n].copy(); k=min(m,len(y)-n); z[:k]=y[:k]*np.sin(t[:k])+y[n:n+k]*np.cos(t[:k])
    z*=rms/np.sqrt((z**2).mean()); pk=abs(z).max(); z=np.tanh(z*1.05)/1.05 if pk>.8 else z; print(f'  loop {f} from {s:.1f}s for {L:.1f}s score {score:.2f} peak {pk:.2f}'); return np.concatenate([z,z[:int(.4*SR)]]),L,sr,q
def shot(f,a=0,b=None,peak=.8,af=None,rate=1,fo=.06,sr=32000,q='40k'):
    x=load(SRC+f); x=x[int(a*SR):int(b*SR) if b else None]; 
    if af: x=filt(x,af)
    if rate!=1: x=np.interp(np.arange(0,len(x)-1,rate),np.arange(len(x)),x)
    e=np.abs(x); th=e.max()*.02; i=np.where(e>th)[0]; x=x[max(0,i[0]-200):i[-1]+int(.08*SR)].copy(); k=int(fo*SR); x[-k:]*=np.linspace(1,0,k); x[:60]*=np.linspace(0,1,60); return x*peak/abs(x).max(),0,sr,q
W=['Bird vocalization, bird call, bird song','Chirp, tweet']
def layer(a,b,g,rate=1,hp=150):
    x=filt(shot(a,rate=rate)[0],f'highpass=f={hp}'); x/=abs(x).max(); y=shot(b,0,.8,af='highpass=f=900',rate=rate)[0]; n=int(.3*SR); P=lambda v:np.concatenate([v,np.zeros(max(0,n-len(v)))])[:n]; z=P(x)+g*P(y); z[-900:]*=np.linspace(1,0,900); return z*.85/abs(z).max(),0,32000,'40k'
S={
 'oh':lambda:shot('gv/gasp_female_06.ogg',sr=44100,q='64k'),
 'cackle':lambda:shot('witch-cackle-1.ogg',sr=44100,q='64k',fo=.03),
 'haha':lambda:shot('cyclops-laugh-01.ogg',0,1.8,rate=.88,af='bass=g=4:f=140',sr=44100,q='64k'),
 'fire':lambda:loop('esc/4-182368-A-12.wav',3.6,['Fire','Crackle'],xf=1,rms=.022,sr=32000),
 'fire2':lambda:loop('esc/1-17808-A-12.wav',3.7,['Fire','Crackle'],xf=1,at=0,af='highpass=f=260',rms=.028,sr=32000),
 'shore':lambda:loop('gv/bed_beach_01.ogg',10.6,['Waves, surf','Ocean'],xf=2,af='highpass=f=170,highpass=f=170'),
 'sea':lambda:loop('gv/bed_beach_02.ogg',9,['Ocean','Water'],xf=2,sr=16000,q='24k'),
 'crowd':lambda:loop('gv/bed_crowd_01.ogg',11,['Chatter','Hubbub, speech noise, speech babble','Speech'],xf=1.5),
 'dawn':lambda:loop('gv/bed_residential_02.ogg',10,W,xf=1.5,af='highpass=f=900',rms=.05,sr=32000),
 'crickets':lambda:loop('esc/3-129678-A-13.wav',3.4,['Cricket','Insect'],xf=1,af='highpass=f=1200',rms=.05,sr=32000),
 'wind':lambda:loop('wx/wind.ogg',10,['Wind'],bad=['Vehicle','Speech'],xf=2,af='highpass=f=160,highpass=f=160',sr=16000,q='24k'),
 'rain':lambda:loop('wx/rain.ogg',7,['Rain','Water'],xf=1.5,af='highpass=f=200',rms=.07,sr=32000),
 'saw':lambda:loop('esc/3-96606-A-49.wav',3.2,['Sawing','Wood'],xf=.5,rms=.1),
 'ham1':lambda:layer('clang-dull-1.ogg','pick-metallic-1.ogg',1.2),'ham2':lambda:layer('kn/impactWood_medium_000.ogg','pick-metallic-1.ogg',1.2,.97,350),'ham3':lambda:layer('clang-dull-1.ogg','pick-metallic-1.ogg',1,1.06),
 'plank':lambda:shot('kn/impactPlank_medium_000.ogg'),
 'chisel':lambda:shot('pick-metallic-1.ogg',0,.8,af='highpass=f=300'),
 'bird1':lambda:shot('gv/songbird_01.ogg'),'bird2':lambda:shot('gv/songbird_04.ogg'),'bird3':lambda:shot('gv/songbird_03.ogg'),'coo':lambda:shot('bird-pigeon-1.ogg'),
 'crow':lambda:shot('bird-crow-02.ogg',0,1.6),'gull1':lambda:shot('gv/gull_01.ogg'),'gull2':lambda:shot('gv/gull_04.ogg'),
 'hen':lambda:shot('chicken-03.ogg'),'sheep1':lambda:shot('sheep-01.ogg'),'sheep2':lambda:shot('sheep-03.ogg'),'horse':lambda:shot('horse-whinny-01.ogg'),
 'cow':lambda:shot('esc/3-163727-A-3.wav',0,2.2),
 'purr':lambda:loop('gv/purr_misha.wav',6.4,['Purr','Cat'],bad=['Speech','Music'],xf=1.1,af='highpass=f=35',rms=.1,sr=16000,q='24k'),
 'mew1':lambda:shot('esc/5-177614-A-5.wav',.3,.86,af='highpass=f=180',peak=.7),'mew2':lambda:shot('esc/2-110010-A-5.wav',0,.62,af='highpass=f=180',peak=.7),'mew3':lambda:shot('esc/5-256452-A-5.wav',0,.9,af='highpass=f=180',peak=.7),
 'talk1':lambda:shot('gv/mumble_female_02.ogg'),'talk2':lambda:shot('gv/mumble_female_04.ogg'),'talk3':lambda:shot('gv/mumble_male_06.ogg'),'talk4':lambda:shot('gv/mumble_male_02.ogg'),'hum':lambda:shot('gv/hum_female_01.ogg'),
 'laugh1':lambda:shot('gv/laugh_male_01.ogg'),'laugh2':lambda:shot('gv/laugh_female_04.ogg'),
 'shout1':lambda:shot('gv/shout_male_01.ogg'),'shout2':lambda:shot('gv/shout_male_02.ogg'),'shout3':lambda:shot('gv/shout_female_01.ogg'),'shout4':lambda:shot('gv/hey_female_06.ogg'),
}
R=[]; tot=0; os.makedirs('/tmp/pack',exist_ok=True)
for k,f in S.items():
    x,L,sr,q=f(); p=f'/tmp/pack/{k}.mp3'; subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(SR),'-ac','1','-i','-','-ar',str(sr),'-c:a','libmp3lame','-b:a',q,p],input=x.tobytes(),check=True); b=open(p,'rb').read(); tot+=len(b); R.append((k,round(L,4),base64.b64encode(b).decode())); print(f'{k:9}{len(x)/SR:6.2f}s {len(b)//1024:3} KB')
V=('oh','cackle','haha')
for name,pick in (('voices',[r for r in R if r[0] in V]),('place',[r for r in R if r[0] not in V])): open(f'{OUT}/{name}.js','w').write('/* Recorded sounds, packed by tools/sound/pack.py. Who made them: CREDITS.md */\n(window.SOUNDS = window.SOUNDS || []).push('+json.dumps(pick,separators=(',',':'))+');\n')
print(tot//1024,'KB')
