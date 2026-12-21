(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const menus=[...document.querySelectorAll('nav details')]
 function close(except){menus.forEach(d=>{if(d!==except)d.open=false})}
 $('links').onclick=e=>{
  if(e.target.closest('summary')){close(e.target.closest('details'));return}
  if(e.target.closest('a'))hide()
 }
 function hide(){close();$('links').classList.remove('open');$('menu').setAttribute('aria-expanded','false')}
 document.addEventListener('click',e=>{if(!e.target.closest('nav'))hide()})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()})
 window.addEventListener('hashchange',()=>{hide();if(location.hash==='#top')window.scrollTo(0,0)})
 const track=document.querySelector('.ticker')
 const copy=track.firstElementChild.cloneNode(true);copy.setAttribute('aria-hidden','true');track.append(copy)
 let label=0
 if(!reduced)setInterval(()=>{txt('eyebrow',['The Solana consensus network','The validator research lab','The fault injection engine'][++label%3])},4800)
 const ribbon=$('ribbon')
 new MutationObserver(()=>{
 const items=[...ribbon.children]
 if(!items.length||items[0].children.length)return
 txt('slotNumber',items[0].textContent.split(' · ')[1])
 for(const b of items){
 const [k,v]=b.textContent.split(' · ');b.textContent=k
 const span=document.createElement('span');span.textContent=v;b.append(span)
 }
 const progress=$('leader').textContent.match(/progress ([\d.]+%)/)
 $('progress').style.setProperty('--progress',progress?progress[1]:'0%')
 }).observe(ribbon,{childList:true})
 // Compact charts share the existing mainnet requests.
 const plot=(id,values)=>{
  const peak=Math.max(...values,1)
  $(id).replaceChildren(...values.map(v=>{
   const line=document.createElement('i')
   line.style.height=100*v/peak+'%'
   line.title=v.toLocaleString('en-US',{maximumFractionDigits:1})+(id==='wave'?' TPS':' SOL')
   return line
  }))
 }
 function refreshSignals(){
  const stale=$('status').textContent.includes('unavailable')
  if(stale){txt('slotNumber','—');$('ribbon').replaceChildren();$('progress').style.setProperty('--progress','0%')}
  const fraction=$('leader').textContent.match(/progress ([0-9.]+%)/)
  txt('progressText',!stale&&fraction?fraction[1]:'—')
  if(!fraction)$('progress').style.setProperty('--progress','0%')
  plot('wave',stale?[]:Array.from($('chart').children,x=>Number(x.dataset.tps)))
  const ready=!$('use').disabled
  const vals=[...$('stakeStats').querySelectorAll('b')]
  ;['identities','sol','share32','cut'].forEach((id,i)=>txt(id,ready?vals[i]?.textContent||'—':'—'))
  plot('weightsPlot',ready?live:[])
  $('load32').disabled=!ready
  txt('load32',ready?'Load 32 weights →':$('stakeStatus').textContent.includes('unavailable')?'Feed unavailable':'Loading…')
 }
 const observer=new MutationObserver(refreshSignals)
 for(const id of ['chart','stakeStatus','status','leader'])observer.observe($(id),{childList:true})
 refreshSignals()
 $('load32').onclick=()=>$('use').click()
 function outage(){
  const count=+$('offline').value
  const c={weights:Array(32).fill(1),states:Array.from({length:32},(_,i)=>i<count?'off':'A'),delay:300,deadline:400,seed:73}
  const r=simulate(c).at(400)
  txt('countOff',count+' offline · '+(32-count)+' voting')
  txt('outcome',r.qa?'Quorum · '+r.qa+' ms':'Quorum stalled')
  $('outcome').classList.toggle('stalled',!r.qa)
  $('nodesMini').innerHTML='<i></i>'.repeat(32-count)+'<i class="absent"></i>'.repeat(count)
  $('applyOutage').onclick=()=>{
   $('reset').click()
   states=c.states.slice();mode='custom';build();$('play').click()
  }
 }
 $('offline').oninput=outage;outage()
 let mesh=''
 for(let i=0;i<88;i++){
 const c=Math.cos(i/88*Math.PI*2)
 mesh+='<ellipse cx="112" cy="139" rx="146" ry="'+(38+22*c)+'" transform="rotate('+i*2.07+' 112 139)" stroke="#fff" opacity=".75" fill="none" stroke-width=".65"/>'
 }
 document.querySelector('#book1 svg').innerHTML=mesh
 const cards=[
 ['normal','Healthy','◉','All 32 validators vote for the same fork. With equal weights, vote 22 crosses the two-thirds threshold. Step through the trace to see which validator delivers it.'],
 ['split','Partition','◐','Two groups each control half the stake. Neither branch can reach quorum. Switch six of the 32 votes from B to A to restore it.'],
 ['down','Outage','◌','Twelve validators go offline. Their stake stays in the denominator, leaving 20 votes available. Bring two back to recover quorum.'],
 ['double','Double vote','◈','Thirteen of the 32 validators vote on both forks. Their overlapping stake lets two conflicting quorums form within a single round.'],
 ['slow','Latency spike','◷','Votes can arrive after the 400 ms deadline. Increase the deadline while keeping the same seed to isolate the effect of slower delivery.']]
 let which=0,paused=reduced
 function select(i){
 which=i
 const [mode,name,icon,description]=cards[i]
 txt('quote',description);txt('symbol',icon);txt('try','Run '+name.toLowerCase()+' scenario　›')
 $('try').onclick=()=>{$('reset').click();preset(mode)}
 Array.from($('cases').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 }
 function control(){txt('pause',paused?'▶':'Ⅱ');$('pause').setAttribute('aria-label',paused?'Play carousel':'Pause carousel')}
 cards.forEach(([,name,icon],i)=>{const b=document.createElement('button');b.textContent=icon+'　'+name;b.onclick=()=>{paused=true;control();select(i)};$('cases').append(b)})
 select(0);control();$('pause').onclick=()=>{paused=!paused;control()}
 setInterval(()=>{if(!paused&&!document.hidden&&!$('scenarios').matches(':focus-within'))select((which+1)%cards.length)},8500)
 const dialog=$('paper')
 function paper(title,content,mode){
 dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=content
 dialog.querySelector('a').onclick=()=>{dialog.close();$('reset').click();preset(mode)}
 dialog.showModal()
 }
 $('book1').onclick=()=>paper('Quorum intersection','Let A and B be the sets of validators supporting two forks. Each quorum needs strictly more than ⅔ of total stake. Since the union can hold at most 100%, the overlap must exceed ⅓.\n\nIn the 32-validator experiment, each branch needs at least 22 equal votes. Two sets of 22 must share at least 12 validators. Try the double-vote preset and inspect the vote trace.','double')
 $('book2').onclick=()=>paper('Vote timing','Sort votes by arrival. Add each weight once per branch. The earliest arrival that takes the running sum above ⅔ gives the quorum time.\n\nThe model accepts arrivals exactly at the deadline. Try raising the latency preset’s deadline to 1,100 ms. Every simulated delay in that preset falls below it.','slow')
 $('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);txt('share','Copied');setTimeout(()=>txt('share','Copy URL'),1600)}catch{prompt('Copy this URL',location.href)}}
 $('find').onsubmit=e=>{
 e.preventDefault()
 const q=e.target.querySelector('input').value.trim()
 const rows=[...$('validators').rows]
 const found=rows.find(r=>q&&r.cells[1].textContent.startsWith(q))
 if(!found){txt('message',rows.length?'No match in the top 32. Prefixes are case-sensitive.':'Stake snapshot unavailable.');return}
 txt('message','');location.hash='stake'
 rows.forEach(r=>r.style.background='')
 found.style.background='#eae4ff';setTimeout(()=>found.scrollIntoView({block:'center'}),250)
 }
})()
