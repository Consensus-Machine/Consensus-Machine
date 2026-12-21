;(()=>{
const $=id=>document.getElementById(id)
const join=$('joinHold'),leave=$('leaveHold'),note=$('holdStatus'),input=$('stakeAmount')
const mint='EDrbsPFbkrwCizdh4KpdTA9LQzGmbw9GEdkGqzBsqj2Q',owner=()=>window.cmWallet?.current()?.publicKey?.toString()
const unit=1000000n, key=a=>'cm:staking:'+mint+':'+a
const dayNow=()=>Math.floor(Date.now()/86400000)
const format=n=>String(n/unit)+('.'+String(n%unit).padStart(6,'0')).replace(/0+$/,'').replace(/\.$/,'')
function parse(value){
 if(!/^\d{1,10}(\.\d{1,6})?$/.test(value.trim()))return 0n
 const [whole,fraction='']=value.trim().split('.')
 return BigInt(whole)*unit+BigInt(fraction.padEnd(6,'0'))
}
let account,busy=false,balance=0n,day=dayNow(),offset=0
function read(a){
 const s=JSON.parse(localStorage.getItem(key(a))||'null')||{active:false,points:0,last:-1,streak:0}
 s.entries=Array.isArray(s.entries)?s.entries.slice(0,30):[]
 return s
}
function render(a,restore=false){
 const s=a&&read(a),checked=s?.last===day,streak=s&&s.last>=day-1?s.streak:0
 if(restore)input.value=s?.amount||'1'
 $('loyalty').textContent=s?s.points:'—'
 $('streakDays').textContent=s?streak:'—'
 $('stakeControls').hidden=!s
 $('stakeHistory').hidden=!s?.entries.length
 $('stakeLog').replaceChildren()
 for(const entry of s?.entries||[]){
   const row=document.createElement('div')
   row.textContent=new Date(entry.day*86400000).toISOString().slice(0,10)+' UTC · '+entry.amount+' Consensus · +1 point · Slot '+entry.slot
   $('stakeLog').append(row)
 }
 const target=streak<7?7:streak<30?30:(Math.floor(streak/30)+1)*30
 $('stakeProgress').textContent=(streak>=30?'30-day milestone · ':streak>=7?'7-day milestone · ':'')+streak+' / '+target+' days'+(checked?' · Next check-in at 00:00 UTC':'')
 $('stakeFill').style.width=Math.min(100,streak/target*100)+'%'
 leave.hidden=!s?.active
 join.textContent=!a?'Connect wallet':!s.active?'Start soft staking':checked?'Refresh balance':'Daily check-in'
 input.disabled=busy||checked
 $('halfStake').disabled=busy||checked||balance<2n*unit
 $('maxStake').disabled=busy||checked||balance<unit
}
function display(a,restore=false){
 try{render(a,restore)}catch{
   render(null,true)
   note.textContent='Browser storage unavailable. Enable site storage to use soft staking.'
 }
}
async function check(enroll){
 if(busy)return
 busy=join.disabled=leave.disabled=true
 try{
   const p=await window.cmWallet.requireProvider(),a=p.publicKey.toString()
   if(owner()!==a)return
   const changed=a!==account
   if(changed){balance=0n;account=a;enroll=false}
   display(a,changed)
   $('held').textContent='…'
   note.textContent='Reading finalized balance…'
   const r=await fetch('/api/chain?op=holdings&key='+encodeURIComponent(a),{cache:'no-store',signal:AbortSignal.timeout(15000)})
   const d=await r.json()
   if(owner()!==a)return
   if(!r.ok||d.owner!==a||d.mint!==mint||!Number.isInteger(d.day)||!Number.isSafeInteger(d.slot)||!/^\d+$/.test(d.amount))throw Error()
   day=d.day;offset=day-dayNow()
   balance=BigInt(d.amount)
   $('held').textContent=format(balance)
   const s=read(a)
   if(balance<unit){note.textContent='At least one Consensus token is needed to check in.';return}
   if(enroll&&s.last!==day){
     const amount=parse(input.value)
     if(amount<unit||amount>balance){note.textContent='Choose at least 1 token within your balance, with up to 6 decimal places.';return}
     if(s.last>day)throw Error()
     s.amount=format(amount)
     s.streak=s.last===day-1?s.streak+1:1
     s.points++;s.last=day;s.active=true
     s.entries=[{day,slot:d.slot,amount:s.amount},...s.entries].slice(0,30)
     localStorage.setItem(key(a),JSON.stringify(s))
     note.textContent='Checked in · '+s.amount+' Consensus · +1 point'
   }else{
     if(enroll&&!s.active){s.active=true;localStorage.setItem(key(a),JSON.stringify(s))}
     note.textContent=s.last===day?'Already checked in today · '+(s.amount||'1')+' Consensus':'Eligible · '+a.slice(0,5)+'…'+a.slice(-4)
   }
 }catch{
   balance=0n;$('held').textContent='—'
   note.textContent=owner()?'Balance or browser storage unavailable. Retry.':'Connect a wallet to continue.'
 }finally{
   busy=join.disabled=leave.disabled=false
   if(owner()!==account)sync();else display(account)
 }
}
function sync(){
 if(busy)return
 const a=owner()
 if(a===account)return
 balance=0n;account=a
 $('held').textContent='—';note.textContent=''
 display(a,true)
 if(a)check(false)
}
join.onclick=()=>check(!!owner()&&account===owner())
$('maxStake').onclick=()=>{input.value=format(balance)}
$('halfStake').onclick=()=>{input.value=format(balance/2n)}
leave.onclick=()=>{
 const a=owner()
 if(busy||!a||a!==account)return sync()
 try{
   const s=read(a);s.active=false
   localStorage.setItem(key(a),JSON.stringify(s));display(a)
   note.textContent='Stopped · Points saved in this browser.'
 }catch{note.textContent='Could not save. Check browser storage.'}
}
window.addEventListener('storage',e=>{if(account&&e.key===key(account))display(account,true)})
setInterval(()=>{if(!busy&&account&&day!==dayNow()+offset)check(false)},30000)
new MutationObserver(sync).observe($('connect'),{childList:true,subtree:true})
sync()
})()
