// Same seed and weights yield the same delivery order on every client.
function simulate(c){
 const {weights,states,seed,delay,deadline}=c
 const n=weights.length
 if(![16,32,64].includes(n)||!Array.isArray(weights)||!Array.isArray(states)||states.length!==n||
 !weights.every(x=>Number.isFinite(x)&&x>0&&x<1e10)||!states.every(x=>['A','B','off','both'].includes(x))||
 !Number.isInteger(seed)||seed<1||seed>1e8||!Number.isInteger(delay)||delay<1||delay>2000||!Number.isInteger(deadline)||deadline<1||deadline>3000)throw Error('Invalid scenario')
 let r=seed
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
 const total=weights.reduce((a,b)=>a+b,0)
 const events=[]
 weights.forEach((w,i)=>{
  for(const branch of ['A','B']){
   const t=Math.round(10+rand()*delay)
   if(states[i]===branch||states[i]==='both')events.push({i,branch,t,w})
  }
 })
 events.sort((a,b)=>a.t-b.t)
 function at(ms){
  let A=0,B=0,qa=null,qb=null
  for(const e of events){
   if(e.t>Math.min(ms,deadline))break
   if(e.branch==='A'){A+=e.w;if(qa===null&&A*3>total*2)qa=e.t}
   else{B+=e.w;if(qb===null&&B*3>total*2)qb=e.t}
  }
  return {A:A/total,B:B/total,qa,qb,result:qa&&qb?'Conflicting quorums':qa?'A reached quorum':qb?'B reached quorum':ms<deadline?'Collecting votes':'Quorum stalled'}
 }
 return {events,total,at}
}
if(typeof module!=='undefined')module.exports=simulate
