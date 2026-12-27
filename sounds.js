// Sunetele aplicației, compuse din cod: tamburică, trompete și tobă, în gama hijaz din muzica balcanică.
// Fiecare răspuns corect la rând cântă următoarea bucată din aceeași melodie; finalul lecției o cântă întreagă, în ritm de 7/8.
const Sounds=(()=>{
const TUNE=[[74,75,78],[78,79,81],[81,82,81,79],[78,75,74]]; // note MIDI: 74 = re
const SECOND={74:70,75:72,78:74,79:75,81:78,82:79}; // vocea a doua, la terță, ca la două trompete
const hz=n=>440*2**((n-69)/12);

// O coardă ciupită (Karplus-Strong): un zgomot scurt care se rotește prin coardă și se stinge.
const strings={};
function string(c,n){
const key=n+'/'+c.sampleRate;
if(strings[key])return strings[key];
const rate=c.sampleRate,period=rate/hz(n),b=c.createBuffer(1,Math.round(rate*.9),rate),y=b.getChannelData(0),start=Math.ceil(period)+1;
// Ciupitura: coarda trasă într-un punct (forma unui triunghi) și puțin zgomot de la pană.
const pick=k=>{const x=k%period/period;return (x<.18?x/.18:(1-x)/.82)*2-1+(Math.random()-.5)*.7};
const at=p=>{const k=Math.floor(p),f=p-k;return y[k]*(1-f)+y[k+1]*f};
for(let k=0;k<y.length;k++)y[k]=k<start?pick(k):.996*.5*(at(k-period-.5<0?0:k-period-.5)+at(k-period+.5));
// Aceeași tărie pentru toate notele, măsurată după ce trece ciupitura; vârfurile se rotunjesc.
let power=0;const from=Math.round(rate*.02),to=Math.round(rate*.12);
for(let k=from;k<to;k++)power+=y[k]**2;
const gain=.3/Math.sqrt(power/(to-from));
for(let k=0;k<y.length;k++)y[k]=Math.tanh(y[k]*gain)*Math.min(1,(y.length-k)/(rate*.05));
return strings[key]=b;
}
function pluck(c,out,n,when,loud=.5,tone=0){ // corzi duble, puțin dezacordate, ca la tamburică; tone taie sunetele ascuțite de peste atâția Hz
if(tone){const f=c.createBiquadFilter();f.type='lowpass';f.Q.value=.5;f.frequency.value=tone;f.connect(out);out=f}
[1,1.004].forEach((detune,k)=>{
const s=c.createBufferSource(),g=c.createGain();
s.buffer=string(c,n);s.playbackRate.value=detune;g.gain.value=loud*1.1;
s.connect(g).connect(out);s.start(when+k*.006);
});
}
function trumpet(c,out,n,when,long,loud=.16){
const g=c.createGain(),f=c.createBiquadFilter(),end=when+long;
f.type='lowpass';f.Q.value=1;
f.frequency.setValueAtTime(700,when);f.frequency.exponentialRampToValueAtTime(3600,when+.05);f.frequency.exponentialRampToValueAtTime(1900,end);
g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(loud,when+.025);g.gain.setValueAtTime(loud*.85,Math.max(when+.03,end-.06));g.gain.linearRampToValueAtTime(0,end);
[-5,6].forEach(cents=>{
const o=c.createOscillator();o.type='sawtooth';o.detune.value=cents;
o.frequency.setValueAtTime(hz(n-.8),when);o.frequency.exponentialRampToValueAtTime(hz(n),when+.035); // atacul alunecat al trompetelor
if(long>.4){const v=c.createOscillator(),d=c.createGain();v.frequency.value=6;d.gain.setValueAtTime(0,when);d.gain.linearRampToValueAtTime(hz(n)*.012,end);v.connect(d).connect(o.frequency);v.start(when);v.stop(end)}
o.connect(f);o.start(when);o.stop(end);
});
f.connect(g).connect(out);
}
function dum(c,out,when,loud=.7){ // bătaia groasă a tobei
const o=c.createOscillator(),g=c.createGain();
o.frequency.setValueAtTime(170,when);o.frequency.exponentialRampToValueAtTime(62,when+.09);
g.gain.setValueAtTime(loud,when);g.gain.exponentialRampToValueAtTime(.001,when+.24);
o.connect(g).connect(out);o.start(when);o.stop(when+.25);
}
function tek(c,out,when,loud=.18){ // nuiaua subțire
const s=c.createBufferSource(),b=c.createBuffer(1,Math.round(c.sampleRate*.04),c.sampleRate),y=b.getChannelData(0),f=c.createBiquadFilter(),g=c.createGain();
for(let k=0;k<y.length;k++)y[k]=(Math.random()*2-1)*(1-k/y.length)**3;
s.buffer=b;f.type='bandpass';f.frequency.value=3200;g.gain.value=loud;
s.connect(f).connect(g).connect(out);s.start(when);
}

const score={
correct(c,out,t,streak){
const notes=TUNE[streak%4],last=t+(notes.length-1)*.095; // cu o octavă mai jos decât finalul, ca să fie cald
notes.forEach((n,k)=>pluck(c,out,n-12,t+k*.095,k===notes.length-1?.42:.3,600));
dum(c,out,t,.18);dum(c,out,last,.26);
if(streak%4===3)[66,69,74].forEach((n,k)=>pluck(c,out,n,last+.03*(k+1),.2,600)); // patru la rând: se încheie cu un acord
},
pair(c,out,t,step){pluck(c,out,[62,63,66,67,69,70][step%6],t,.36,600)},
wrong(c,out,t){pluck(c,out,63,t,.35);pluck(c,out,62,t+.12,.4);dum(c,out,t+.12,.2)},
finale(c,out,t){
const e=.125;let at=0;
[[74,1],[75,1],[78,1],[79,2],[81,2],[82,1],[81,1],[79,1],[78,1],[75,1],[74,2]].forEach(([n,long])=>{
trumpet(c,out,n,t+at*e,long*e*.92,.15);trumpet(c,out,SECOND[n],t+at*e,long*e*.92,.08);pluck(c,out,n,t+at*e,.35);
at+=long;
});
[0,7].forEach(bar=>{[0,3,5].forEach(k=>dum(c,out,t+(bar+k)*e,.5));[1,2,4,6].forEach(k=>tek(c,out,t+(bar+k)*e))});
const hit=t+14*e;
[62,74,78,81,86].forEach(n=>trumpet(c,out,n,hit,.75,.09));pluck(c,out,86,hit,.4);dum(c,out,hit,.6);
}
};
// Trimite un sunet spre difuzor sau, la teste, spre un context offline.
function render(c,name,when,step=0){
const soft=c.createDynamicsCompressor(),out=c.createGain();
soft.threshold.value=-14;soft.ratio.value=6;soft.attack.value=.002;out.gain.value=.7;
out.connect(soft).connect(c.destination);
score[name](c,out,when,step);
}
let ctx=null;
function play(name,step){
try{
ctx??=new (window.AudioContext||window.webkitAudioContext)();
const go=()=>render(ctx,name,ctx.currentTime+.02,step);
if(ctx.state==='running')go();else ctx.resume().then(go).catch(console.warn);
}catch(e){console.warn(e)}
}

// Vibrațiile urmează bătăile tobei: [vibrează, pauză, vibrează…] în milisecunde. Pe iPhone, browserul nu le permite.
const BUZZ={tap:[8],pair:[10],correct:[14,70,30],wrong:[45,60,45],finale:[45,330,30,220,30,220,45,330,30,220,30,220,120]};
const buzz=name=>{try{navigator.vibrate?.(BUZZ[name])}catch(e){console.warn(e)}};
return {play,buzz,render,canBuzz:'vibrate' in navigator};
})();
