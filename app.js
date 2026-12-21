const $=id=>document.getElementById(id), txt=(id,v)=>$(id).textContent=v
const fmt=x=>Math.round(x).toLocaleString('en-US'),pct=x=>(100*x).toFixed(2)+'%'
$('menu').onclick=()=> $('menu').setAttribute('aria-expanded',$('links').classList.toggle('open'))
$('links').onclick=()=>{$('links').classList.remove('open');$('menu').setAttribute('aria-expanded',false)}
// Fine moving point fields at the edges of the masthead.
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
let visible=true,last=-100
new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(canvas)
function field(t){
 if(visible&&t-last>55){
 last=t
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2)}
 ctx.clearRect(0,0,w,h);ctx.fillStyle='white'
 for(let i=0;i<22;i++)for(let j=0;j<=100;j++){
 const x=j*w/100,y=h*(.91+.077*Math.sin(6*j/100+t/3800+i*.085)+.007*i)
 ctx.globalAlpha=.17*(1-i/25);ctx.fillRect(x,y,1.4,1.4)
 }
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(field)
}
field(0)
for(const id of ['splitArt','faultArt']){
 let svg='',dots=''
 for(let j=0;j<2;j++)for(let i=0;i<16;i++){
 const a=i*Math.PI/8,x=117+j*206+78*Math.cos(a),y=60+48*Math.sin(a)
 const c=id==='faultArt'?'#d7c9ff':j?'#ff8950':'#7049ff'
 svg+='<path opacity=".4" stroke="'+c+'" fill="none" d="M'+x+' '+y+' Q220 60 '+(id==='faultArt'?323-j*206:117+j*206)+' 60"/>'
 dots+='<circle cx="'+x+'" cy="'+y+'" r="3.7" fill="'+c+'"/>'
 }
 $(id).innerHTML=svg+dots
}
let weights=[],states=[],seed=73,model,config,clock=400,anim=0,mode='normal',live=[],points=[],loaded=false
const colors={A:'#6b47fa',B:'#dc682d',off:'#888590',both:'#191327'}
function setup(){
 const key=$('size').value
 weights=key==='live'?live.slice():key==='skew'?Array.from({length:32},(_,i)=>1/(i+1)):Array(+key).fill(1)
 loaded=false;preset('normal')
}
function preset(p){
 mode=p
 const n=weights.length
 states=weights.map((_,i)=>p==='down'&&i<n*.36?'off':p==='split'&&i>=n/2?'B':p==='double'?(i<n*.4?'both':i%2?'A':'B'):'A')
 $('delay').value=p==='slow'?1050:300;$('deadline').value=400
 build()
}
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>preset(b.dataset.preset))
$('size').onchange=setup
$('reset').onclick=()=>{seed=73;$('size').value='32';setup()}
$('seed').onclick=()=>{seed=1+Math.floor(Math.random()*999999);build()}
$('delay').oninput=$('deadline').oninput=()=>{mode='custom';build()}
function stop(){cancelAnimationFrame(anim);anim=0;txt('play','Replay round')}
const picker=document.createElement('select'),switchVote=document.createElement('button')
picker.setAttribute('aria-label','Choose validator')
picker.style.cssText='flex:1;min-width:0;width:100px;padding:0 8px;font-size:14px'
switchVote.textContent='Cycle vote'
switchVote.style.padding='0 10px'
const manual=document.createElement('div')
manual.className='row';manual.style.marginTop='14px';manual.append(picker,switchVote)
$('map').nextElementSibling.after(manual)
switchVote.onclick=()=>{const buttons=$('map').querySelectorAll('button');buttons[picker.selectedIndex].click();switchVote.focus({preventScroll:true})}
function build(){
 stop()
 config={weights,states,seed,delay:+$('delay').value,deadline:+$('deadline').value}
 model=simulate(config)
 $('scrub').max=config.deadline
 txt('ms',config.delay+' ms');txt('limit',config.deadline+' ms');txt('seed','Reseed · '+seed)
 txt('origin',loaded?'Imported weights from receipt':$('size').value==='live'?'Top 32 weights normalized within this sample. V01 has the largest stake.':'Synthetic stake distribution')
 txt('notice','')
 document.querySelectorAll('#presets button').forEach(b=>b.classList.toggle('active',mode===b.dataset.preset))
 const map=$('map');map.classList.toggle('dense',weights.length===64)
 points=weights.map((_,i)=>{
 const n=weights.length,ring=n===64?i%3:n===32?i%2:0,r=n===16?42:n===32?29+ring*15:23+ring*10.5
 const a=n===64?2*Math.PI*Math.floor(i/3)/(ring===0?22:21):i*2*Math.PI/n
 return [50+r*Math.cos(a),50+r*Math.sin(a)]
 })
 map.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none">'+model.events.map(e=>'<line x1="'+points[e.i][0]+'" y1="'+points[e.i][1]+'" x2="'+(e.branch==='A'?41:59)+'" y2="50" stroke="'+colors[e.branch]+'" stroke-width=".27"/>').join('')+
 ['A','B'].map((b,i)=>'<rect x="'+(35+i*18)+'" y="43" rx="2" width="12" height="14" fill="'+colors[b]+'"/><text x="'+(41+18*i)+'" y="52" font-size="5" text-anchor="middle" fill="white">'+b+'</text>').join('')+'</svg>'
 const selected=Math.max(0,Math.min(picker.selectedIndex,weights.length-1))
 picker.replaceChildren()
 states.forEach((s,i)=>{
 const b=document.createElement('button');b.className='node';b.textContent=i+1;b.title='V'+(i+1)+' · '+s+' · '+pct(weights[i]/model.total);b.setAttribute('aria-label',b.title)
 Object.assign(b.style,{left:points[i][0]+'%',top:points[i][1]+'%',background:s==='both'?'linear-gradient(120deg,#6b47fa 50%,#dc682d 50%)':colors[s]})
 picker.add(new Option(b.title,i))
 b.onclick=()=>{picker.selectedIndex=i;states[i]=({A:'B',B:'off',off:'both',both:'A'})[s];mode='custom';build();map.querySelectorAll('button')[i].focus({preventScroll:true})}
 map.append(b)
 })
 picker.selectedIndex=selected
 const order=weights.map((w,i)=>i).sort((a,b)=>weights[b]-weights[a])
 const sweep=states.map(()=>'A');let removed=0,html=''
 for(let i=0;i<=weights.length;i++){
 const end=simulate({...config,states:sweep}).at(config.deadline)
 html+='<tr><td>'+i+'</td><td>'+pct(removed/model.total)+'</td><td>'+pct(end.A)+'</td><td>'+(end.qa?end.qa+' ms':'Stalled')+'</td></tr>'
 if(i<weights.length){removed+=weights[order[i]];sweep[order[i]]='off'}
 }
 $('sweep').innerHTML=html
 draw(config.deadline)
}
function draw(ms){
 clock=ms;$('scrub').value=ms
 const r=model.at(ms)
 txt('time',ms+' / '+config.deadline+' ms');txt('result',r.result)
 for(const branch of ['A','B']){txt(branch.toLowerCase(),pct(r[branch]));$('bar'+branch).style.width=r[branch]*100+'%'}
 txt('timing','Quorum  ·  A '+(r.qa?r.qa+' ms':'—')+'  /  B '+(r.qb?r.qb+' ms':'—'))
 document.querySelectorAll('#map line').forEach((l,i)=>l.setAttribute('opacity',model.events[i].t<=ms?.68:.09))
 if(!anim||ms===config.deadline||$('events').closest('details').open){
 $('events').innerHTML=model.events.concat(states.flatMap((s,i)=>s==='off'?[{i,branch:'Offline',w:weights[i]}]:[])).map(e=>'<tr><td>V'+(e.i+1)+'</td><td>'+pct(e.w/model.total)+'</td><td>'+e.branch+'</td><td>'+(e.t?e.t+' ms':'—')+'</td><td>'+(!e.t?'Withheld':e.t>config.deadline?'Late':e.t>ms?'Pending':'Counted')+'</td></tr>').join('')
 }
}
$('play').onclick=()=>{
 if(anim){stop();draw(clock);txt('play','Resume');return}
 const start=performance.now(),base=clock>=config.deadline?0:clock
 txt('play','Pause')
 function tick(t){const ms=Math.min(config.deadline,base+Math.floor((t-start)*config.deadline/5500));draw(ms);if(ms>=config.deadline)stop();else anim=requestAnimationFrame(tick)}
 anim=requestAnimationFrame(tick)
}
$('scrub').oninput=()=>{stop();draw(+$('scrub').value)}
$('step').onclick=()=>{stop();draw(Math.min(config.deadline,model.events.find(e=>e.t>(clock===config.deadline?0:clock))?.t??config.deadline))}
async function receipt(c){
 const m=simulate(c),data={version:1,config:c,events:m.events,result:m.at(c.deadline)}
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))
 return {...data,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
}
$('save').onclick=async()=>{
 const r=await receipt(structuredClone(config)),a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));a.download='round-'+seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);txt('notice','SHA-256 · '+r.sha256)
}
$('load').onclick=()=>$('receipt').click()
$('receipt').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
 if(f.size>100000)throw Error()
 const data=JSON.parse(await f.text()),c=data.config
 if(c.delay%10||c.delay>1400||c.deadline%10||c.deadline<50||c.deadline>1500||JSON.stringify(await receipt(c))!==JSON.stringify(data))throw Error()
 weights=c.weights;states=c.states;seed=c.seed;loaded=true;mode='custom'
 if(!$('imported')){$('size').add(new Option('Imported receipt','imported'));$('size').lastChild.id='imported';$('imported').disabled=true}
 $('size').value='imported';$('delay').value=c.delay;$('deadline').value=c.deadline;build();txt('notice','Verified · '+data.sha256);$('play').click()
 }catch{txt('notice','Verification failed. Check the file, parameters and digest.')}
 e.target.value=''
}
setup()

const metrics=(id,entries)=>$(id).innerHTML=entries.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
async function get(url){
 const res=await fetch(url,{signal:AbortSignal.timeout(14000)})
 if(!res.ok)throw Error()
 return res.json()
}
let updating=false
async function network(){
 if(updating)return
 updating=true
 try{
 const {time,epoch:e,leader,samples}=await get('/api/network')
 const tps=s=>s.numTransactions/s.samplePeriodSecs,s=samples[0]
 txt('status','Solana mainnet · RPC snapshot')
 txt('netStatus','Fetched '+new Date(time).toLocaleTimeString()+' · Auto-refresh every 20 seconds')
 const entries=[['Finalized slot',e?fmt(e.absoluteSlot):'—'],['Epoch',e?fmt(e.epoch):'—'],['Transactions / s',s?fmt(tps(s)):'—'],['Mean slot',s?.numSlots?fmt(s.samplePeriodSecs*1000/s.numSlots)+' ms':'—']]
 metrics('metrics',entries)
 $('ribbon').innerHTML=entries.map(([k,v])=>'<b>'+k+' · '+v+'</b>').join('')
 txt('leader',(e?'Epoch progress '+pct(e.slotIndex/e.slotsInEpoch)+' · ':'')+'Processed leader · '+(leader||'Unavailable'))
 $('chart').replaceChildren()
 const max=Math.max(1,...samples.map(tps))
 txt('sample',s?'Throughput · '+samples.length+' samples · select a bar':'Performance samples unavailable')
 for(const sample of samples.reverse()){
 const b=document.createElement('button');b.dataset.tps=tps(sample);b.style.height=100*tps(sample)/max+'%'
 b.title='Slot '+fmt(sample.slot)+' · '+fmt(tps(sample))+' TPS over '+sample.samplePeriodSecs+'s';b.setAttribute('aria-label',b.title);b.onclick=b.onfocus=()=>txt('sample',b.title);$('chart').append(b)
 }
 }catch{txt('status','Mainnet feed unavailable');txt('netStatus','RPC unavailable. Any previous readings are stale. Retrying automatically.')}
 finally{updating=false}
}
async function stake(){
 txt('stakeStatus','Reading activated stake…')
 try{
 const data=await get('/api/network?view=stake')
 if(data.nodes.length!==32)throw Error()
 live=data.nodes.map(n=>n[1]);let sum=0
 $('validators').replaceChildren()
 data.nodes.forEach(([key,w],i)=>{
 sum+=w;const row=$('validators').insertRow()
 for(const v of [i+1,key,fmt(w),pct(w/data.total),pct(sum/data.total)])row.insertCell().textContent=v
 })
 metrics('stakeStats',[['Staked identities',fmt(data.count)],['Activated SOL',fmt(data.total)],['Top 32 share',pct(sum/data.total)],['Nodes to reach ⅓',fmt(data.threshold)]])
 txt('stakeStatus','Mainnet snapshot · '+new Date(data.time).toLocaleTimeString()+' · Ranked by activated stake')
 $('liveOption').disabled=$('use').disabled=false;txt('liveOption','Mainnet · top 32 weights')
 }catch{txt('stakeStatus','Stake feed unavailable. Any prior snapshot is stale. Refresh to retry.');txt('liveOption','Top 32 · unavailable');$('liveOption').disabled=$('use').disabled=true}
}
$('use').onclick=()=>{$('size').value='live';setup();location.hash='lab';$('lab').scrollIntoView()}
$('refresh').onclick=()=>{network();stake()}
network();stake();setInterval(()=>{if(!document.hidden)network()},20000)
