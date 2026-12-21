;(()=>{
const $=id=>document.getElementById(id)
const join=$('joinHold'),leave=$('leaveHold'),note=$('holdStatus')
const mint='EDrbsPFbkrwCizdh4KpdTA9LQzGmbw9GEdkGqzBsqj2Q',owner=()=>window.cmWallet.current()?.publicKey?.toString()
let account,busy=false
const key=a=>'cm:staking:'+mint+':'+a
const read=a=>JSON.parse(localStorage.getItem(key(a))||'{"active":false,"points":0,"streak":0,"last":-1}')
function render(a,day=Math.floor(Date.now()/86400000)){
 const s=a&&read(a)
 $('loyalty').textContent=s?s.points:'—'
 $('streakDays').textContent=s?(s.last<day-1?0:s.streak):'—'
 leave.hidden=!s?.active
 join.textContent=!a?'Connect wallet':!s.active?'Start soft staking':s.last===day?'Refresh balance':'Daily check-in'
}
async function check(enroll){
 if(busy)return
 busy=join.disabled=leave.disabled=true
 try{
 const p=await window.cmWallet.requireProvider()
 const a=p.publicKey.toString()
 account=a
 render(a)
 $('held').textContent='…'
 note.textContent='Reading finalized balance…'
 const r=await fetch('/api/chain?op=holdings&key='+encodeURIComponent(a),{cache:'no-store',signal:AbortSignal.timeout(14000)})
 const d=await r.json()
 if(owner()!==a)return
 if(!r.ok||d.owner!==a||d.mint!==mint||!Number.isInteger(d.day))throw Error()
 const amount=BigInt(d.amount),s=read(a)
 $('held').textContent=(amount/1000000n).toLocaleString('en-US')+('.'+String(amount%1000000n).padStart(6,'0')).replace(/0+$/,'').replace(/\.$/,'')
 if(amount<1000000n){note.textContent='At least one token is required for a check-in.';return}
 let gained=false
 if(enroll){
 s.active=true
 if(s.last<d.day){
 s.streak=s.last===d.day-1?s.streak+1:1
 s.last=d.day;s.points++;gained=true
 }
 localStorage.setItem(key(a),JSON.stringify(s))
 }
 render(a,d.day)
 note.textContent=gained?'Checked in · +1 point':s.active&&s.last===d.day?'Checked in today · Next check-in at 00:00 UTC':'Eligible · '+a.slice(0,5)+'…'+a.slice(-4)
 }catch(e){
 $('held').textContent='—'
 note.textContent=owner()?'Balance or browser storage unavailable. Retry.':'Connect a wallet to continue.'
 }finally{busy=join.disabled=leave.disabled=false;sync()}
}
function sync(){
 const a=owner()
 if(busy||a===account)return
 account=a
 $('held').textContent='—';note.textContent=''
 if(a)check(false);else render(null)
}
join.onclick=()=>check(!!owner()&&account===owner())
leave.onclick=()=>{
 const a=owner()
 if(!a||a!==account)return sync()
 const s=read(a);s.active=false
 localStorage.setItem(key(a),JSON.stringify(s));render(a)
 note.textContent='Stopped · Points saved in this browser.'
}
new MutationObserver(sync).observe($('connect'),{childList:true,subtree:true})
sync()
})()