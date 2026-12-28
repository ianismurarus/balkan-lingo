// Tot codul stă într-o funcție cu nume, ca aplicația să se poată compara cu versiunea de pe site (vezi update, la final).
(function balkanLingo(){
// Limba aplicației și limba învățată, alese la prima pornire. Lecțiile sunt scrise în română (SOURCE);
// pentru altă limbă, lessons/<curs>/<limbă>.json conține traducerea textelor.
const KEY='reci-progres',SETTINGS='reci-setari',SAFE='reci-copie',DAYS='reci-zile',SOURCE='ro';
const COURSES=[{id:'sr',coffee:'kafa',ready:true,speech:'sr-RS'},{id:'hr',coffee:'kava'},{id:'bs',coffee:'kahva'}];
const read=key=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch(e){console.warn(e);return {}}};
let cantSave=false; // memoria e plină sau blocată: meniul avertizează
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(e){console.warn(e);cantSave=true}};
const settings=read(SETTINGS);
let UI=null; // ui.json: textele interfeței, pe limbi
function t(key,vars={}){
let s=UI[settings.ui][key];
if(typeof s==='object'&&!('n' in vars))return s;
if(typeof s==='object')s=s[new Intl.PluralRules(settings.ui).select(vars.n)]??s.other;
return s.replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
}

// i = pasul curent; again = exercițiile greșite, care vin după ultimul exercițiu al lecției
let id='',next='',exercises=[],i=0,again=[];
// ms = timpul de lucru în lecție; plus = rakija din combo; fast = rakija din răspunsuri rapide; result = recompensele lecției abia terminate
let ms=0,since=0,plus=0,fast=0,result=null;
const app=document.getElementById('app'),msg=document.getElementById('msg'),p=document.getElementById('p'),bar=document.getElementById('bar'),foot=document.getElementById('foot'),act=document.getElementById('act'),back=document.getElementById('back');

// Progresul, pe dispozitiv: {"sr/01":{i, again, total:nr. exerciții, best:cele mai puține greșeli, t:când ai lucrat ultima dată}}
// Păstrează doar intrările întregi, ca un fișier stricat sau făcut cu rea intenție să nu strice restul. O dată din viitor ar bloca salvările, deci nu se ia în seamă.
const count=n=>Number.isInteger(n)&&n>=0;
function clean(data){
const good={};
for(const [k,x] of Object.entries(data||{})){
if(!/^\w+\/\w+$/.test(k)||!x||!count(x.i)||!count(x.total))continue;
good[k]={i:x.i,total:x.total,t:x.t>0&&x.t<=Date.now()?x.t:0,again:(Array.isArray(x.again)?x.again:[]).filter(a=>count(a?.k)).map(a=>Array.isArray(a.only)?{k:a.k,only:a.only.filter(count)}:{k:a.k})};
if(count(x.best))good[k].best=x.best;
if(count(x.ms))good[k].ms=x.ms;
if(count(x.plus))good[k].plus=Math.min(x.plus,999);
if(count(x.fast))good[k].fast=Math.min(x.fast,999);
}
return good;
}
// Unește două progrese: la fiecare lecție rămân starea cea mai nouă și cel mai bun rezultat. Nimic nu dispare.
function merge(a,b){
const all={...a};
for(const [k,y] of Object.entries(b)){
const x=all[k],best=Math.min(x?.best??Infinity,y.best??Infinity);
all[k]={...(x&&x.t>y.t?x:y)};
if(best<Infinity)all[k].best=best;
}
return all;
}
let progress=clean(read(KEY));
// Zilele în care ai terminat măcar o lecție și rakija câștigată în fiecare: {"2026-12-27":15}
const cleanDays=d=>Object.fromEntries(Object.entries(d||{}).filter(([k,n])=>/^\d{4}-\d\d-\d\d$/.test(k)&&count(n)).map(([k,n])=>[k,Math.min(n,5000)]));
function mergeDays(a,b){
const all={...a};
for(const [k,n] of Object.entries(b))all[k]=Math.max(all[k]??0,n);
return all;
}
let days=cleanDays(read(DAYS)),fresh=false; // fresh: prima lecție de azi, seria a crescut și încă nu ți-am arătat
function dayKey(ago=0){
const d=new Date();d.setHours(12);d.setDate(d.getDate()-ago); // la prânz, ca schimbarea orei să nu sară o zi
return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}
const worked=ago=>dayKey(ago)in days;
// Câte zile la rând. Ziua de azi nu rupe seria până la miezul nopții.
function dayStreak(){
let k=worked(0)?0:1,n=0;
while(worked(k)){n++;k++}
return n;
}
const saved=x=>progress[settings.course+'/'+x]||{};
function save(data){
progress[settings.course+'/'+id]={...saved(id),total:exercises.length,t:Date.now(),...data};
store();
}
// Scrie progresul în două locuri. Citește întâi ce e salvat, ca două file deschise să nu își șteargă progresul una alteia.
let copying=Promise.resolve(),asked=false;
function store(){
progress=merge(clean(read(KEY)),progress);
cantSave=false;
write(KEY,progress);
days=mergeDays(cleanDays(read(DAYS)),days);
write(DAYS,days);
write(SETTINGS,settings);
if(!asked){asked=true;navigator.storage?.persist?.().catch(console.warn)} // cere browserului să nu șteargă datele când rămâne fără spațiu
if(!window.caches)return;
const body=backup();
copying=copying.then(()=>caches.open(SAFE)).then(c=>c.put('copie',new Response(body))).catch(console.warn);
}
const backup=()=>JSON.stringify({app:'balkan-lingo',saved:new Date().toISOString(),settings,progress,days});
// La pornire: dacă prima copie lipsește sau e stricată, o completează din a doua.
async function recover(){
try{
const copy=window.caches&&await (await caches.open(SAFE)).match('copie');
if(!copy)return;
const d=await copy.json();
progress=merge(progress,clean(d.progress));
days=mergeDays(days,cleanDays(d.days));
for(const k of ['ui','course','sound','buzz','mic','theme','name','hidden','player','listed','sent','place'])settings[k]??=d.settings?.[k];
}catch(e){console.warn(e)}
}

// Tema: cea a telefonului, până alegi tu alta din Setări. Se schimbă și culoarea barei de sus a telefonului.
const isDark=()=>settings.theme?settings.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
function applyTheme(){
if(!settings.theme)return;
document.documentElement.dataset.theme=settings.theme;
document.querySelectorAll('meta[name=theme-color]').forEach(m=>{m.content=isDark()?'#101d2b':'#eef3f6'});
}

// Versiunea sunetelor: 3. Mărește numărul când schimbi sounds.js, ca aplicațiile deschise să se actualizeze.
// Sunet și vibrație, fiecare cu butonul lui în meniu. streak = răspunsuri corecte la rând; melodia continuă cu fiecare.
let streak=0;
function feel(name,step){
if(typeof Sounds==='undefined')return;
if(settings.sound!==false)Sounds.play(name,step);
if(settings.buzz!==false)Sounds.buzz(name);
}

// Apăsarea: butonul coboară când îl atingi, stă jos cât îl ții și se ridică dacă ieși de pe el sau începi să derulezi. Acțiunea vine la ridicarea degetului.
const control=e=>e.target.closest?.('button:enabled,a[href],summary');
let held=null,late=0,forced=null;
const over=e=>e.clientX>=held.box.left&&e.clientX<=held.box.right&&e.clientY>=held.box.top&&e.clientY<=held.box.bottom;
function lift(){
if(!held)return;
const {b,at}=held;held=null;
setTimeout(()=>{if(held?.b!==b)b.classList.remove('press')},at+90-performance.now()); // și o atingere scurtă trebuie să se vadă
}
addEventListener('pointerdown',e=>{
if(!e.isPrimary)return;
lift();clearTimeout(late);forced=null;
const b=!e.button&&control(e);
if(!b)return;
held={b,box:b.getBoundingClientRect(),at:performance.now(),touch:e.pointerType!=='mouse'};
b.classList.add('press');
});
addEventListener('pointermove',e=>{
if(!held||!e.isPrimary)return;
if(!e.buttons)lift();else held.b.classList.toggle('press',over(e));
});
addEventListener('pointerup',e=>{
if(!held||!e.isPrimary)return;
const {b,at,touch}=held;
// După o apăsare lungă, unele telefoane nu mai trimit „click”: îl trimitem noi.
if(touch&&over(e)&&performance.now()-at>400)late=setTimeout(()=>{if(b.isConnected){forced=b;b.click()}},80);
lift();
});
addEventListener('pointercancel',lift);
addEventListener('blur',lift);
addEventListener('contextmenu',e=>{if(held?.touch)e.preventDefault()});
addEventListener('dragstart',e=>{if(held)e.preventDefault()});
addEventListener('click',e=>{
clearTimeout(late);
const b=control(e);
if(e.isTrusted&&forced&&forced===b){forced=null;e.preventDefault();e.stopImmediatePropagation();return} // a venit totuși, după al nostru
if(b&&settings.buzz!==false&&typeof Sounds!=='undefined')Sounds.buzz('tap');
},true);

// Amestecare cinstită (Fisher-Yates): fiecare ordine are aceeași șansă.
function mix(a){
const b=[...a];
for(let k=b.length-1;k>0;k--){const r=Math.floor(Math.random()*(k+1));[b[k],b[r]]=[b[r],b[k]]}
return b;
}
function el(t,txt,par,cls){const e=document.createElement(t);e.textContent=txt;if(cls)e.className=cls;par.append(e);return e}

// Exercițiul de la pasul curent. La reluare, „match” păstrează doar perechile greșite (only).
function current(){
if(i<exercises.length)return {k:i,ex:exercises[i]};
const a=again[i-exercises.length];
if(!a)return null;
const ex=exercises[a.k],pairs=ex.pairs&&a.only?a.only.map(n=>ex.pairs[n]).filter(Boolean):[];
return {k:a.k,ex:pairs.length?{...ex,pairs}:ex};
}
// Lecția s-a terminat: nota arată câte răspunsuri au fost bune din prima, iar rakija = nota, +5 fără nicio greșeală, +1 la fiecare 5 corecte la rând, +1 la fiecare răspuns rapid și corect.
function finish(){
const asked=exercises.filter(x=>x.type!=='learn'&&x.type!=='speak').length,wrong=again.length;
const grade=wrong?Math.max(1,Math.min(9,Math.round(10*asked/(asked+wrong)))):10;
result={grade,plus,fast,ms,perfect:!wrong,rakija:grade+(wrong?0:5)+plus+fast};
days=mergeDays(cleanDays(read(DAYS)),days);
const today=dayKey();
if(!(today in days))fresh=true;
days[today]=(days[today]??0)+result.rakija;
ms=plus=fast=0;
save({i:0,again:[],ms,plus,fast,best:Math.min(wrong,saved(id).best??wrong)});
sync();
}
// Notează pasul terminat; dacă a fost greșit, îl adaugă la final.
function record(ok,only){
const now=performance.now();
ms+=Math.round(Math.min(now-since,60000));since=now; // cel mult un minut pe exercițiu, ca o pauză să nu se pună
if(!ok)again.push({k:current().k,only});
p.value=i+1-again.length;
if(i+1<exercises.length+again.length)save({i:i+1,again,ms,plus,fast});
else finish();
}
// Mesajul de jos: titlu, explicație și, când e cazul, o notă.
function say(title,text,note){
msg.textContent='';
if(title)el('b',title,msg);
if(text)el('span',text,msg);
if(note)el('small',note,msg);
}
// Butonul principal stă mereu jos, în același loc.
function action(label,go){
act.textContent='';
const b=el('button',label,act,'main');
b.onclick=go;
return b;
}
// Răspunsurile corecte la rând, deasupra barei.
function combo(){
const box=document.getElementById('combo'),text=streak>=3?t('combo',{n:streak}):'';
p.classList.toggle('hot',!!text);
if(box.textContent===text)return;
box.textContent='';
if(text)el('b',text,box);
}
// Cât timp ai ca răspunsul să fie „rapid”: destul cât să citești tot, fără să te grăbești prea tare.
function quickTime(x){
if(x.type==='choice')return 3000+45*[x.question,...x.options].join('').length;
if(x.type==='order')return 3000+2500*x.words.length;
return x.type==='match'?3500*x.pairs.length:0;
}
function done(ok,title,text,only){
const {ex}=current(),quick=ok&&i<exercises.length&&performance.now()-since<quickTime(ex);
if(quick)fast++;
if(!ok)streak=0;else if(++streak%5===0&&i<exercises.length)plus++; // la reluarea greșelilor, combo-ul se vede, dar nu mai aduce rakija
record(ok,only);
if(ok)feel('correct',streak-1);else feel('wrong');
combo();
[...app.querySelectorAll('button:not(.hear)')].forEach(b=>b.disabled=true);
foot.className=ok?'good':'wrong';
if(ok&&streak%5===0&&ex.type!=='speak')title=t('bravo',{name:settings.name});
say(title,text,ok?(quick?t('quick'):''):t(only?'againPairs':'again'));
action(t('next'),()=>{i++;show()}).focus({preventScroll:true});
}

// Clasamentul stă în Firebase (Firestore), gratuit. Cele două valori sunt publice; ce are voie fiecare jucător e scris în firestore.rules.
// Cât timp sunt goale, aplicația merge normal, iar ecranul spune că încă nu e pornit clasamentul.
const BOARD={project:'balkan-lingo',key:'AIzaSyCyw2q1f-CiD_ynSuEf-hm2Mff4uSaz4NI'};
const DOCS=()=>'https://firestore.googleapis.com/v1/projects/'+BOARD.project+'/databases/(default)/documents';
const rakijaTotal=()=>Object.values(days).reduce((a,b)=>a+b,0);
// Scoate din nume literele invizibile și semnele puse grămadă peste o literă. Aceeași regulă e și în firestore.rules: schimbă-le împreună.
const niceName=s=>String(s||'').replace(/[\u115F\u1160\u3164\uFFA0]/g,'').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').normalize('NFC').replace(/(^|[ ._'-])\p{M}+/gu,'$1').replace(/(\p{M}{2})\p{M}+/gu,'$1').replace(/\s+/g,' ').trim().slice(0,20).replace(/\p{Cs}/gu,'').trim();
async function call(url,body,token){
const form=body instanceof URLSearchParams,headers={};
if(body&&!form)headers['Content-Type']='application/json';
if(token)headers.Authorization='Bearer '+token;
const r=await fetch(url,{method:body?'POST':'GET',headers,body:form?body:body&&JSON.stringify(body)});
if(!r.ok)throw Object.assign(new Error('Clasament: HTTP '+r.status),{status:r.status});
return r.json();
}
// Fiecare dispozitiv primește un cont anonim, fără parolă și fără email.
let session={token:'',until:0};
async function signIn(){
if(settings.player&&Date.now()<session.until)return session.token;
const until=Date.now()+50*60000;
if(settings.player)try{
const r=await call('https://securetoken.googleapis.com/v1/token?key='+BOARD.key,new URLSearchParams({grant_type:'refresh_token',refresh_token:settings.player.refresh}));
Object.assign(settings.player,{uid:r.user_id,refresh:r.refresh_token});session={token:r.id_token,until};
return session.token;
}catch(e){if(e.status!==400)throw e} // contul nu mai există: facem altul
const r=await call('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+BOARD.key,{returnSecureToken:true});
Object.assign(settings,{player:{uid:r.localId,refresh:r.refreshToken},listed:false,sent:''});session={token:r.idToken,until};
store();
return session.token;
}
const query=(more={})=>({from:[{collectionId:'players'}],...more});
const commit=async write=>call(DOCS()+':commit',{writes:[write]},await signIn());
const myDoc=()=>DOCS().split('/v1/')[1]+'/players/'+settings.player.uid;
// Locul tău: câți au mai multă rakija, plus unu. Regulile lasă cel mult 50 de rânduri la o citire, deci după locul 50 nu știm exact (0).
async function placeOf(n){
const [r]=await call(DOCS()+':runAggregationQuery',{structuredAggregationQuery:{structuredQuery:query({where:{fieldFilter:{field:{fieldPath:'rakija'},op:'GREATER_THAN',value:{integerValue:String(n)}}},limit:50}),aggregations:[{alias:'n',count:{}}]}});
const above=Number(r.result.aggregateFields.n.integerValue);
return above<50?above+1:0;
}
// Trimite numele și totalul. Creșterea e limitată în timp, la fel ca în firestore.rules; ce depășește se trimite data viitoare.
async function publish(){
if(!settings.name)return;
if(settings.hidden)return leave();
const name=niceName(settings.name),total=Math.min(rakijaTotal(),1e6),want=name+'|'+total;
if(!total||[...name].length<2||settings.sent===want)return;
const token=await signIn();
const doc=await call(DOCS()+'/players/'+settings.player.uid,null,token).catch(e=>{if(e.status!==404)throw e});
const had=doc?Number(doc.fields.rakija.integerValue):0;
const most=doc?had+40+25*Math.min(100,Math.max(0,Math.floor((Date.now()-Date.parse(doc.fields.updated.timestampValue))/60000))):500;
let n=Math.max(had,Math.min(total,most));
const send=()=>commit({update:{name:myDoc(),fields:{name:{stringValue:name},rakija:{integerValue:String(n)}}},updateTransforms:[{fieldPath:'updated',setToServerValue:'REQUEST_TIME'}]});
settings.listed=true;store(); // înainte de trimitere: dacă răspunsul se pierde, „ascunde-mă” tot știe că are ce șterge
await send().catch(e=>{
if(e.status!==403||n<=had+40)throw e;
n=had+40;return send(); // ceasul telefonului merge înainte: cerem doar cât e sigur permis
});
settings.sent=n>=total?want:'';
store();
settings.place=await placeOf(n);
store();
}
async function leave(){
if(!settings.listed||!settings.player)return;
await commit({delete:myDoc()});
Object.assign(settings,{listed:false,sent:'',place:0});
store();
}
// Continuă ca jucătorul dintr-o copie. Întâi verifică dacă acel cont chiar merge, abia apoi îl lasă pe cel de acum.
async function become(from,name){
const until=Date.now()+50*60000;
const r=await call('https://securetoken.googleapis.com/v1/token?key='+BOARD.key,new URLSearchParams({grant_type:'refresh_token',refresh_token:from.refresh}));
if(r.user_id!==from.uid)throw new Error('alt jucător');
await leave();
Object.assign(settings,{player:{uid:r.user_id,refresh:r.refresh_token},listed:true,sent:'',place:0,name:name||settings.name});
session={token:r.id_token,until};
store();
}
// Pe rând, ca două trimiteri să nu se calce. Fără internet nu se pierde nimic: se trimite data viitoare.
let sending=Promise.resolve();
const sync=(job=publish)=>BOARD.project?sending=sending.then(job).catch(console.warn):sending;

// Pronunția: lessons/<curs>/audio.json spune ce fișier are fiecare text. Butonul apare doar unde există înregistrare.
let recordings={};
const player=new Audio(),clips={}; // clips: sunetele descărcate, gata de redat pe loc
const clip=text=>recordings[text]&&'lessons/'+settings.course+'/audio/'+recordings[text];
// Sunetul se ia întreg, nu direct din <audio>: Safari cere bucăți de fișier, iar copia offline nu le poate da.
async function fetchClip(url){
if(clips[url])return clips[url];
const r=await fetch(url);
if(!r.ok)throw new Error(url+': HTTP '+r.status);
return clips[url]??=URL.createObjectURL(await r.blob());
}
// Textele cu pronunție dintr-o lecție: cuvintele noi și propoziția de spus la final.
const voiced=list=>list.flatMap(x=>x.type==='learn'?x.words.map(w=>w.word):x.type==='speak'?[x.text]:[]).map(clip).filter(Boolean);
const prefetch=list=>voiced(list).forEach(url=>fetchClip(url).catch(console.warn));
let playing=null; // butonul care se aude acum
function hush(){player.pause();playing?.classList.remove('sel');playing=null}
player.onended=hush;
function hearButton(text,card){
const url=clip(text);
if(!url)return;
const b=el('button','',card,'hear');
b.setAttribute('aria-label',t('hear',{text}));
b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>';
b.onclick=async()=>{
if(mic)return; // cât ascultă microfonul, s-ar auzi pe sine
hush();playing=b;b.classList.add('sel');
try{
const src=clips[url]||await fetchClip(url);
if(playing!==b)return;
player.src=src;
await player.play();
}catch(e){
if(playing!==b||e.name==='AbortError')return;
console.warn(e);hush();say('',t('hearFailed'));
}
};
}

// Vorbirea: browserul transformă vocea în text, iar noi îl comparăm cu propoziția. Nu măsoară accentul, doar dacă te-ai făcut înțeles.
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
let mic=null,hears=!!Speech;
const CYRILLIC=Object.fromEntries('а-a б-b в-v г-g д-d ђ-đ е-e ж-ž з-z и-i ј-j к-k л-l љ-lj м-m н-n њ-nj о-o п-p р-r с-s т-t ћ-ć у-u ф-f х-h ц-c ч-č џ-dž ш-š'.split(' ').map(x=>x.split('-')));
const latin=s=>s.replace(/[Ѐ-ӿ]/g,c=>{const l=CYRILLIC[c.toLowerCase()]??c;return c===c.toLowerCase()?l:l[0].toUpperCase()+l.slice(1)});
const plain=s=>latin(s).toLowerCase().replace(/đ/g,'dj').normalize('NFD').replace(/[^a-z]/g,'');
// Câte litere trebuie schimbate ca să ajungi de la a la b.
function distance(a,b){
let row=[...Array(b.length+1).keys()];
for(let x=1;x<=a.length;x++)row=row.reduce((r,up,y)=>(r.push(y?Math.min(up+1,r[y-1]+1,row[y-1]+(a[x-1]!==b[y-1])):x),r),[]);
return row[b.length];
}
// Iartă mici diferențe („gdje” pentru „gde”), dar nu alt cuvânt („kafa” pentru „karta”). Cuvintele de una-două litere trebuie să fie exacte: „ne” schimbă tot sensul.
const wordsOf=s=>s.split(/\s+/).filter(plain);
function close(a,b){
a=plain(a);b=plain(b);
return distance(a,b)<=(b.length<3?0:Math.max(1,b.length*.25));
}
function matches(said,want){
const a=wordsOf(said),b=wordsOf(want),letters=distance(plain(said),plain(want));
if(a.length!==b.length)return letters<=1; // doar cuvinte lipite sau despărțite altfel
return letters<=plain(want).length*.2&&b.every((x,k)=>close(a[k],x));
}
// Cuvintele din propoziție care nu s-au auzit, căutate în ordine.
function missing(said,want){
const a=wordsOf(said);let from=0;
return wordsOf(want).filter(x=>{const k=a.findIndex((y,n)=>n>=from&&close(y,x));if(k<0)return true;from=k+1;return false});
}

// Pe calculator, un microfon care a stat degeaba pierde primul cuvânt. Îl deschidem, așteptăm să prindă sunet (cel mult 2 secunde) și îl ținem deschis cât asculți.
// Pe telefon nu: acolo doar un singur program poate folosi microfonul. Întoarce funcția care îl închide.
async function wake(){
if(navigator.userAgentData?.mobile!==false||!navigator.mediaDevices)return ()=>{};
const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
const stop=()=>stream.getTracks().forEach(x=>x.stop());
try{
const c=new AudioContext(),a=c.createAnalyser(),d=new Float32Array(a.fftSize),t0=performance.now();
c.createMediaStreamSource(stream).connect(a);
do{await new Promise(ok=>setTimeout(ok,50));a.getFloatTimeDomainData(d)}while(!d.some(x=>x)&&performance.now()-t0<2000);
c.close();
}catch(e){console.warn(e)}
return stop;
}

// Cuvintele de așezat nu au majusculă și punctuație, ca să nu trădeze locul. Numele proprii („names” din index.json și din traducere) rămân cum sunt.
let names=[],uiNames=[];
function tile(w,c){
const s=w.replace(/[.,!?…]/g,'');
return names.includes(s)||c.reverse&&uiNames.includes(s)?s:s[0].toLowerCase()+s.slice(1);
}

// Câte o funcție pentru fiecare „type” din fișierele JSON.
const types={
learn(c){
const g=el('div','',app,'g learn');
c.words.forEach(w=>{const d=el('div','',g,'word');hearButton(w.word,d);el('b',w.word,d).lang='sr-Latn';el('span',w.meaning,d);if(w.note)el('small',w.note,d);if(w.you&&settings.name!=='Ana')el('small',t('youSay',{text:w.word.replace('Ana',settings.name)}),d)});
action(t('gotIt'),()=>{record(true);i++;show()});
},
choice(c){
const g=el('div','',app,'g choice');
mix(c.options).forEach(o=>{const b=el('button',o,g);b.onclick=()=>{
const ok=o===c.answer;
if(!ok)b.className='bad';
[...g.children].find(x=>x.textContent===c.answer).className='ok';
done(ok,t(ok?'correct':'wrong'),ok?'':t('answer',{answer:c.answer}));
}});
},
match(c){
const g=el('div','',app,'g two');let s=null,n=0;const R=mix(c.pairs),missed=new Set(),all=exercises[current().k].pairs;
mix(c.pairs).forEach((x,k)=>{[[x,0],[R[k],1]].forEach(([pair,side])=>{const b=el('button',pair[side],g);b.onclick=()=>{
if(!s||s.side===side){if(s)s.b.classList.remove('sel');s={b,pair,side};b.classList.add('sel');return}
if(s.pair===pair){[b,s.b].forEach(z=>{z.className='ok';z.disabled=true});msg.textContent='';if(++n===c.pairs.length)done(!missed.size,t(missed.size?'mixedPairs':'correct'),'',[...missed]);else feel('pair',n-1)}
else{s.b.classList.remove('sel');[pair,s.pair].forEach(x=>missed.add(all.indexOf(x)));say('',t('noMatch'));
const two=[b,s.b];two.forEach(z=>z.classList.add('bad'));setTimeout(()=>two.forEach(z=>z.classList.remove('bad')),600)}
s=null}})});
},
order(c){
const right=c.words.map(w=>tile(w,c)),extra=c.extraWords.map(w=>tile(w,c));
const line=el('div','',app,'chips');line.id='line';const g=el('div','',app,'g chips');
// Cuvintele nu apar niciodată gata așezate; la două cuvinte ordinea rămâne la întâmplare, ca să nu fie mereu inversă.
let tiles;
do tiles=mix([...right,...extra]);
while(right.length>2&&tiles.filter(w=>!extra.includes(w)).join()===right.join());
tiles.forEach(w=>{const b=el('button',w,g);b.onclick=()=>{b.disabled=true;const chip=el('button',w,line);chip.onclick=()=>{chip.remove();b.disabled=false}}});
action(t('check'),()=>{
const got=[...line.children].map(e=>e.textContent).join(' '),want=c.words.join(' ');
if(!got){say('',t('tapWords'));return}
// „also”: alte ordini la fel de corecte ale acelorași cuvinte.
const hit=[want,...(c.also||[])].find(s=>s.split(' ').map(w=>tile(w,c)).join(' ')===got);
done(!!hit,t(hit?'correct':'wrong'),hit||t('answer',{answer:want}));
});
},
// Nu se pune niciodată ca greșeală: poți sări peste el, iar recunoașterea vocii se poate înșela.
speak(c){
const card=el('div','',app,'word say');hearButton(c.text,card);el('b',c.text,card).lang='sr-Latn';el('span',c.meaning,card);
const hint=el('p',settings.mic?'':t('speechInfo'),app,'hint'); // explicația apare până folosești prima dată microfonul, apoi rămâne în Setări
let misses=0;
const pass=()=>{record(true);i++;show()};
const skip=()=>{el('button',t('cantSpeak'),act).onclick=pass};
const manual=()=>{hint.textContent=t('speechNone');action(t('saidIt'),pass)};
const again=(title,text)=>{
say(title,text);
if(misses<3){action(t(title||text?'tryAgain':'speak'),listen);skip();return}
say(title,text,t('keepGoing'));action(t('next'),pass);el('button',t('tryAgain'),act).onclick=listen;
};
function listen(){
hush();
if(!settings.mic){settings.mic=true;store()}
const r=mic=new Speech();let timer,cue;
// Doar primul răspuns contează, și numai cât timp exercițiul e încă pe ecran.
const end=go=>{if(mic!==r)return;mic=null;clearTimeout(timer);clearTimeout(cue);r.abort();r.sleep?.();card.classList.remove('live');go()};
const off=()=>end(()=>{hears=false;say();manual()});
r.lang=COURSES.find(x=>x.id===settings.course).speech;r.maxAlternatives=5;
// Microfonul are nevoie de o clipă până prinde sunetul; fără pauza asta se pierde primul cuvânt.
r.onstart=()=>{if(mic!==r)return;cue=setTimeout(()=>{if(mic!==r)return;card.classList.add('live');say(t('listening'))},600);timer=setTimeout(off,12000)}; // aplicația instalată pe iPhone poate asculta fără să răspundă
r.onresult=e=>end(()=>{
const heard=Array.from(e.results[0],x=>x.transcript);
if(heard.some(x=>matches(x,c.text))){done(true,t('understood'));return}
misses++;
const [best,lost]=heard.map(x=>[x,missing(x,c.text)]).sort((x,y)=>x[1].length-y[1].length)[0],part=lost.length&&lost.length<wordsOf(c.text).length;
again(t(part?'almost':'notYet'),t('heard',{text:latin(best)})+(part?'. '+t('missing',{words:lost.join(' ').replace(/[.,!?]/g,'')}):''));
});
r.onerror=e=>{
const retry={'no-speech':'speechSilence','not-allowed':'speechBlocked','audio-capture':'speechBlocked',network:'speechOffline'}[e.error];
if(retry)end(()=>again('',t(retry)));else off();
};
r.onend=()=>end(()=>again('',t('speechSilence')));
act.textContent='';skip();say('',t('getReady'));
wake().catch(e=>console.warn(e)).then(sleep=>{ // fără acces la microfon, recunoașterea spune singură ce lipsește
if(mic!==r){sleep?.();return}
r.sleep=sleep;
try{r.start()}catch(e){console.warn(e);off()}
});
}
if(hears)again();else manual();
}
};

function clear(){
hush();
mic?.abort();mic?.sleep?.();mic=null;
app.textContent=msg.textContent=act.textContent=foot.className='';
scrollTo(0,0);
}
const ICONS={
fire:'<path d="M12 2c1 4 6 6.500 6 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.500-5.500.3 1.500 1 2.300 2 2.800C10 8 10.500 5 12 2z"/>',
cup:'<path d="M7 3h10v2h4v2c0 3-1.800 5-4.500 5.200A5 5 0 0 1 13 14.900V18h3v3H8v-3h3v-3.100a5 5 0 0 1-3.500-2.700C4.800 12 3 10 3 7V5h4zM5 7c0 1.500.6 2.600 2 3V7zm14 0h-2v3c1.400-.4 2-1.500 2-3z"/>',
rakija:'<path d="M9 2h6v2h-1v4c0 1.500 3 3 3 6.500 0 4-2 6.500-5 6.500s-5-2.500-5-6.500C7 11 10 9.500 10 8V4H9z"/>',
grade:'<path d="M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z"/>',
time:'<path d="M10 1h4v2h-4z"/><circle cx="12" cy="13" r="9"/><path d="M12 8v5l3 2" fill="none" stroke="var(--card)" stroke-width="2" stroke-linecap="round"/>'
};
const icon=(name,par)=>par.insertAdjacentHTML('beforeend','<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+ICONS[name]+'</svg>');
// Numără de la from la to. Textul final e pus de la început, deci rămâne corect și fără animație.
function countUp(e,from,to,text,wait=0){
e.textContent=text(to);
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
const start=performance.now()+wait;
requestAnimationFrame(function step(now){
if(!e.isConnected)return;
const k=Math.min(1,Math.max(0,(now-start)/700));
e.textContent=text(Math.round(from+(to-from)*(1-(1-k)**2)));
if(k<1)requestAnimationFrame(step);
});
}
const forward=()=>action(t(next?'nextLesson':'allLessons'),()=>{location.hash=next});
// Finalul lecției: recompensele, apoi, la prima lecție din zi, seria.
function endScreen(){
streak=0;combo();feel('finale');
const e=el('div','',app,'end');
el('div','',e,'kilim');
el('h2',t(result?.perfect?'lessonPerfect':'lessonDone',{name:settings.name}),e);
el('b','Čestitamo!',e).lang='sr-Latn';
if(result){
const g=el('div','',e,'gains'),clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
[['rakija',result.rakija,n=>'+'+n],['grade',result.grade,n=>n+'/10'],['time',Math.round(result.ms/1000),clock]].forEach(([name,n,text],k)=>{
const c=el('div','',g,'gain '+name);el('small',t(name),c);
const b=el('b','',c);icon(name,b);countUp(el('span','',b),0,n,text,k*350);
});
const extra=[result.perfect&&t('bonusPerfect'),result.plus&&t('bonusCombo',{n:result.plus}),result.fast&&t('bonusFast',{n:result.fast})].filter(Boolean);
if(extra.length)el('p',t('bonus',{list:extra.join(', ')}),e,'bonus');
}
if(fresh)action(t('next'),streakScreen);else forward();
el('button',t('repeat'),act).onclick=()=>{i=0;again=[];p.value=0;show()};
}
function streakScreen(){
clear();fresh=false;
const n=dayStreak(),e=el('div','',app,'end');
countUp(el('b','',e,'days'),n-1,n,String,250);
el('h2',t('dayStreak',{n}),e);
const w=el('div','',e,'week'),letter=new Intl.DateTimeFormat(settings.ui,{weekday:'narrow'});
w.setAttribute('aria-hidden','true');
for(let k=6;k>=0;k--){
const d=new Date();d.setHours(12);d.setDate(d.getDate()-k);
const day=el('span',letter.format(d),w,worked(k)?'ok':'');el('i',worked(k)?'✓':'',day);
}
el('p',t('streakTomorrow',{name:settings.name}),e);
forward();
}
function show(){
clear();
const now=current();
combo();
since=performance.now();
if(!now){endScreen();return}
if(i>=exercises.length)el('p',t('review'),app,'again');
el('h2',now.ex.question||t(now.ex.type==='speak'?'sayAloud':'newWords'),app);
types[now.ex.type](now.ex);
}

const finished=l=>saved(l.id).best!==undefined,started=l=>saved(l.id).i>0;

// Lecția la care ai rămas: ultima începută, altfel prima neterminată de după ultima lucrată.
function resume(lessons){
const last=lessons.filter(l=>saved(l.id).t).sort((a,b)=>saved(b.id).t-saved(a.id).t)[0];
if(!last)return lessons.find(started)||lessons.find(l=>!finished(l));
if(started(last))return last;
return lessons.slice(lessons.indexOf(last)).find(l=>!finished(l))||lessons.find(l=>!finished(l));
}
// Cât ai parcurs dintr-o lecție începută.
function position(l,par){
const s=saved(l.id),wrong=(s.again||[]).length;
if(s.i>=s.total)el('small',t('toFix',{n:s.total+wrong-s.i}),par,'fix');
else if(s.i>0)el('small',t('inProgress',{n:s.i-wrong,all:s.total}),par);
}

const folds={}; // capitolele deschise sau închise de utilizator, cât timp e pornită aplicația
function menu(list,lessons){
const now=resume(lessons);
const top=el('div','',app,'course');
el('h2',t('courses')[settings.course],top);
el('a',t('settings'),top).href='#setari';
if(cantSave)el('p',t('cantSave'),app,'warn');
const total=rakijaTotal(),n=dayStreak(),s=el('div','',app,'stats');
[['fire',n,t('dayStreak',{n}),t('dayShort',{n})],['rakija',total,t('rakija').toLowerCase(),'']].forEach(([name,x,label,short])=>{
const e=el('span','',s,name);e.setAttribute('role','img');e.setAttribute('aria-label',x+' '+label);
icon(name,e);el('b',x,e);el('em',label,e);if(short)el('em',short,e,'short');
});
const rank=el('a','',s,'rank');rank.href='#clasament';icon('cup',rank);el('span',settings.place&&!settings.hidden?t('place',{n:settings.place}):t('board'),rank);
if(!worked(0)){s.firstChild.classList.add('off');el('p',t(n?'streakKeep':'streakNew'),s)}
if(now){
const a=el('a','',app,'resume');a.href='#'+now.id;
el('span',t(started(now)?'continueLesson':lessons.some(finished)?'nextLesson':'startWith'),a);
el('b',now.title,a);
position(now,a);
a.querySelector('small')?.removeAttribute('class');
}else{const w=el('div','',app,'word');el('b','Čestitamo!',w);el('span',t('allDone'),w);w.style.marginBottom='18px'}
list.chapters.forEach(c=>{
const d=el('details','',app),s=el('summary','',d),n=c.lessons.filter(finished).length,all=c.lessons.length;
d.open=folds[c.title]??c.lessons.includes(now);
s.onclick=()=>{folds[c.title]=!d.open};
el('h3',c.title,s);
el('small',n===all?t('chapterDone'):t('chapterCount',{n,all}),s,n===all?'ok':'');
const bar=el('progress','',s);bar.max=all;bar.value=n;bar.setAttribute('aria-label',t('chapterProgress',{title:c.title}));
c.lessons.forEach((l,k)=>{
const a=el('a','',d,'lesson');a.href='#'+l.id;
a.classList.toggle('ok',finished(l));a.classList.toggle('now',l===now);
el('i',finished(l)?'✓':k+1,a).setAttribute('aria-hidden','true');
const text=el('span','',a);
el('b',l.title,text);
if(finished(l))el('span',t('finished'),text,'sr'); // bifa se vede; textul e pentru cititoarele de ecran
position(l,text);
});
});
}
function settingsScreen(){
el('h2',t('settings'),app);
const list=el('div','',app,'list');
const link=(label,value,hash)=>{const a=el('a','',list,'row');a.href=hash;el('span',label,a);el('b',value,a)};
link(t('yourName'),settings.name,'#nume');
link(t('learning'),t('courses')[settings.course],'#curs');
link(t('appLang'),t('name'),'#start');
const toggle=(key,isOn,change)=>{
const b=el('button','',list,'row'),mark=()=>b.setAttribute('aria-checked',isOn());
b.setAttribute('role','switch');el('span',t(key),b);el('i','',b);mark();
b.onclick=()=>{change(!isOn());store();mark()};
};
toggle('dark',isDark,on=>{settings.theme=on?'dark':'light';applyTheme()});
if(typeof Sounds!=='undefined'){
toggle('sound',()=>settings.sound!==false,on=>{settings.sound=on;if(on)Sounds.play('correct',3)});
if(Sounds.canBuzz)toggle('buzz',()=>settings.buzz!==false,on=>{settings.buzz=on;if(on)Sounds.buzz('correct')});
}
toggle('ranked',()=>!settings.hidden,on=>{settings.hidden=!on;sync()});
link(t('backup'),'','#copie');
if(Speech){const about=el('p','',app,'hint');el('b',t('speaking')+': ',about);about.append(t('speechInfo'))}
}
// Copia pe care o păstrezi tu: singura care rezistă când schimbi telefonul sau ștergi datele browserului.
function backupScreen(){
el('h2',t('backup'),app);
el('p',t('backupInfo'),app);
const g=el('div','',app,'g');
el('button',t('backupSave'),g,'main').onclick=async()=>{
const file=new File([backup()],'balkan-lingo-'+new Date().toISOString().slice(0,10)+'.txt',{type:'text/plain'});
if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
try{await navigator.share({files:[file]});say('',t('backupSaved'));return}
catch(e){if(e.name==='AbortError')return;console.warn(e)}
}
const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();
setTimeout(()=>URL.revokeObjectURL(a.href),60000);
say('',t('backupSaved'));
};
const input=document.createElement('input');input.type='file';
input.onchange=async()=>{
try{
if(input.files[0].size>1e6)throw new Error('fișier prea mare'); // o copie adevărată are câteva zeci de KB
const d=JSON.parse(await input.files[0].text());
if(d.app!=='balkan-lingo')throw new Error('alt fișier');
progress=merge(progress,clean(d.progress));
days=mergeDays(days,cleanDays(d.days));
store();
const v=visit,loaded=t('backupLoaded',{n:Object.values(progress).filter(x=>x.best!==undefined).length});
const end=(text=loaded)=>{sync();if(v===visit){act.textContent='';say('',text)}};
// Poți rămâne același jucător și pe telefonul nou, dar numai dacă spui tu că da: copia poate fi a altcuiva.
const from=d.settings?.player,name=niceName(d.settings?.name);
if(!BOARD.project||typeof from?.refresh!=='string'||!/^\w{1,128}$/.test(from.uid)||from.uid===settings.player?.uid){end();return}
if(v!==visit)return;
say(loaded,t('samePlayer',{name:name||'?'}));
action(t('samePlayerYes'),()=>{
act.textContent='';
const job=sending.then(()=>become(from,name));
sending=job.then(()=>end(),e=>{console.warn(e);end(t('samePlayerFail'))});
});
el('button',t('samePlayerNo'),act).onclick=()=>end();
}catch(e){console.warn(e);say('',t('backupBad'))}
finally{input.value=''}
};
el('button',t('backupLoad'),g).onclick=()=>input.click();
}

// Numele: la prima pornire, înainte de prima lecție, și din Setări. Nu e un cont cu parolă; rămâne pe dispozitiv și în copia de siguranță.
function nameScreen(){
const first=!settings.name;
el('h2',t('askName'),app);
el('p',t('nameInfo'),app);
const input=el('input','',app,'field');
input.value=settings.name||'';input.maxLength=20;input.autocomplete='nickname';input.enterKeyHint='done';input.spellcheck=false;
input.setAttribute('aria-label',t('yourName'));
const save=()=>{
const name=niceName(input.value);
if([...name].length<2){say('',t('nameShort'));input.focus();return}
settings.name=name;store();sync();
go(first?(location.hash.slice(1)==='nume'?'':location.hash.slice(1)):'setari');
};
input.onkeydown=e=>{if(e.key==='Enter')save()};
action(t(first?'next':'save'),save);
}
function playerRow(list,place,name,n,me){
const d=el('div','',list,'player'+(me?' me':''));
el('i',place||'–',d);el('span',name,d);
const b=el('b',n,d);icon('rakija',b);
return d;
}
async function boardScreen(v){
el('h2',t('board'),app);
const list=el('div','',app,'list'),hint=el('p','',app,'hint'),mine=()=>playerRow(list,settings.place,settings.name,rakijaTotal(),true);
if(!BOARD.project){mine();hint.textContent=t('boardSoon');return}
list.hidden=true;hint.textContent=t('boardLoading');
try{
await sync();
const rows=(await call(DOCS()+':runQuery',{structuredQuery:query({orderBy:[{field:{fieldPath:'rakija'},direction:'DESCENDING'}],limit:50})})).filter(x=>x.document);
if(v!==visit)return;
let place=0,before=null,found=false;
rows.forEach(({document:d},k)=>{
const n=Number(d.fields.rakija.integerValue),me=!settings.hidden&&d.name.endsWith('/'+settings.player?.uid);
if(n!==before){place=k+1;before=n} // la egalitate, același loc
found||=me;
if(me&&settings.place!==place){settings.place=place;store()}
playerRow(list,place,niceName(d.fields.name.stringValue)||'?',n,me);
});
if(!found&&!settings.hidden)mine().classList.toggle('far',rows.length>0);
list.hidden=!list.children.length;
hint.textContent=t(settings.hidden?'boardHidden':rakijaTotal()?'boardInfo':'boardFirst');
}catch(e){
if(v!==visit)return;
console.warn(e);list.hidden=true;hint.textContent=t('boardOffline');
}
}

// Schimbarea adresei deschide ecranul; dacă adresa e deja aceea, îl deschidem direct.
const go=hash=>{if(location.hash.slice(1)===hash)route();else location.hash=hash};

// Primul ecran: limba pe care o vorbești. Apare înainte să știm limba, deci în toate deodată.
function chooseUI(){
const h=el('h2','',app,'ask');
const g=el('div','',app,'g');
Object.entries(UI).forEach(([code,ui])=>{
el('span',ui.ask,h).lang=code;
const b=el('button',ui.name,g,'talk');b.lang=code;
b.onclick=()=>{settings.ui=code;store();go(COURSES.some(c=>c.ready&&c.id===settings.course)?'':'curs')};
});
}
// Al doilea ecran: limba pe care vrei să o înveți.
async function chooseCourse(v){
const sizes=await Promise.all(COURSES.map(async c=>{
if(!c.ready)return t('soon');
const {chapters}=await load(c.id+'/index');
return t('chapters',{n:chapters.length})+', '+t('lessons',{n:chapters.flatMap(x=>x.lessons).length});
}));
if(v!==visit)return;
el('p',t('tagline'),app,'lead');
el('h2',t('chooseCourse'),app);
const g=el('div','',app,'g');
COURSES.forEach((c,k)=>{
const b=el('button','',g,'pick');b.disabled=!c.ready;
el('b',c.coffee,b).lang=c.id+'-Latn';
el('span',t('courses')[c.id],b);
el('small',sizes[k],b);
b.onclick=()=>{settings.course=c.id;store();go('')};
});
el('p',t('coffee'),app);
el('a',t('appLanguage'),app,'foot-link').href='#start';
}

async function load(name){
const url='lessons/'+name+'.json',r=await fetch(url,{cache:'no-cache'}); // lecțiile modificate apar imediat
if(!r.ok)throw new Error(url+': HTTP '+r.status);
return r.json();
}
// Traduce textele românești (texts) și înlocuiește exemplele sârbești legate de vorbitor (words).
function translate(x,{texts,words}){
const T=s=>texts[s]??s,W=s=>s.replace(/\p{L}+/gu,w=>words[w]??w);
// Opțiunile sunt fie toate românești, fie toate sârbești: „da” sârbesc nu trebuie să devină „yes”.
const O=x.options?.every(o=>texts[o])?T:W;
return {...x,
question:T(x.question),
// „reverse”: traduci din sârbă, deci cuvintele de așezat sunt în limba ta
words:x.reverse?T(x.words.join(' ')).split(' '):x.words?.map(w=>x.type==='learn'?{...w,word:W(w.word),meaning:T(w.meaning),note:T(w.note)}:W(w)),
extraWords:x.extraWords?.map(x.reverse?T:W),
also:x.also?.map(x.reverse?T:W),
pairs:x.pairs?.map(([a,b])=>[W(a),T(b)]),
options:x.options?.map(O),
answer:x.answer&&O(x.answer),
text:x.text&&W(x.text),meaning:x.meaning&&T(x.meaning)};
}

// Exercițiile cu „you”: true vorbesc despre tine, deci numele tău ia locul Anei.
function personal(x){
if(!x.you)return x;
const me=s=>s.replace('Ana',settings.name);
return {...x,options:x.options.map(me),answer:me(x.answer)};
}

// Adresa decide ecranul: #start și #curs aleg limbile, #nume cere numele, #clasament arată jucătorii, fără # e meniul, #01 e lecția 01. Așa merge și butonul Înapoi.
const h1=document.querySelector('h1'),band=document.getElementById('kilim');
// Ecranele: start (cu chilim mare), menu, page (Setări, copia de siguranță) și lesson.
function frame(screen,up=''){
document.body.dataset.screen=screen;
const inside=screen==='lesson'||screen==='page';
bar.hidden=!inside;h1.hidden=band.hidden=inside;p.hidden=screen!=='lesson';
band.classList.toggle('slim',screen==='menu');
back.textContent=up?'‹ '+t('settings'):UI[settings.ui]?t('back'):'';back.href='#'+up;
}
let visit=0;
async function route(){
const v=++visit,hash=location.hash.slice(1);
clear();
days=mergeDays(cleanDays(read(DAYS)),days);
progress=merge(clean(read(KEY)),progress); // poate ai lucrat între timp în altă filă
try{
if(!UI){
const r=await fetch('ui.json',{cache:'no-cache'});
if(!r.ok)throw new Error('ui.json: HTTP '+r.status);
UI=await r.json();
if(v!==visit)return;
}
if(!UI[settings.ui]||hash==='start'){frame('start');chooseUI();return}
document.documentElement.lang=settings.ui;
document.title=h1.textContent+': '+t('tagline');
p.setAttribute('aria-label',t('lessonProgress'));
if(!COURSES.some(c=>c.ready&&c.id===settings.course)||hash==='curs'){frame('start');await chooseCourse(v);return}
if(!settings.name||hash==='nume'){frame(settings.name?'page':'start','setari');nameScreen();return}
if(hash==='clasament'){frame('page');await boardScreen(v);return}
if(hash==='setari'){frame('page');settingsScreen();return}
if(hash==='copie'){frame('page','setari');backupScreen();return}
frame('menu');
const dir=settings.course+'/';
const [list,dict]=await Promise.all([load(dir+'index'),settings.ui===SOURCE?null:load(dir+settings.ui)]);
if(dict)list.chapters.forEach(c=>[c,...c.lessons].forEach(x=>{x.title=dict.texts[x.title]??x.title}));
const lessons=list.chapters.flatMap(c=>c.lessons),l=lessons.find(l=>l.id===hash);
const [data,sounds]=l?await Promise.all([load(dir+l.id),load(dir+'audio').catch(()=>({}))]):[]; // fără lista sunetelor, lecția merge ca înainte
if(v!==visit)return; // între timp s-a deschis alt ecran
names=list.names||[];uiNames=dict?.names||[];
if(!l){menu(list,lessons);sync();return}
id=l.id;exercises=dict?data.exercises.map(x=>translate(x,dict)):data.exercises;
next=lessons[lessons.indexOf(l)+1]?.id||'';
recordings=sounds;
prefetch(exercises);
// Și sunetele lecției următoare, ca să le ai dacă rămâi fără internet.
if(next)load(dir+next).then(d=>{if(v===visit)prefetch(dict?d.exercises.map(x=>translate(x,dict)):d.exercises)}).catch(console.warn);
({i=0,again=[],ms=0,plus=0,fast=0}=saved(id));result=null;
const was=saved(id).total||0;
if(was!==exercises.length){ // lecția s-a schimbat de la ultima vizită: păstrează locul și greșelile rămase
again=again.slice(Math.max(0,i-was)).filter(a=>a.k<exercises.length);
i=Math.min(i,was,exercises.length-1);
}
again=again.filter(a=>a.k<exercises.length); // o salvare stricată nu are voie să blocheze lecția
exercises=exercises.map(personal);
p.max=exercises.length;p.value=i-again.length;
frame('lesson');
streak=0;
show();
}catch(e){
if(v!==visit)return;
console.error(e);
msg.textContent=UI?.[settings.ui]?t('loadError'):'Aplicația nu s-a putut încărca. The app could not be loaded.';
}
}
// O aplicație ținută deschisă ar rămâne pe versiunea veche: când revii la meniu, se reîncarcă dacă a apărut una nouă.
const mine=balkanLingo.toString().replace(/\r\n/g,'\n');
async function update(){
if(location.hash)return;
try{
const text=(await (await fetch('app.js',{cache:'no-cache'})).text()).replace(/\r\n/g,'\n'),tried=sessionStorage.getItem('reci-versiune');
if(text.includes(mine)||!/\}\)\(\);\s*$/.test(text)||tried===String(text.length)||location.hash)return;
sessionStorage.setItem('reci-versiune',text.length); // o singură încercare pentru fiecare versiune
location.reload();
}catch(e){console.warn(e)}
}
recover().then(()=>{applyTheme();addEventListener('hashchange',()=>{route();update()});route()});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(console.error);
})();
