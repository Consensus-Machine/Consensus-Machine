const providers = [process.env.SOLANA_RPC_URL, 'https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com','https://solana.drpc.org'].filter(Boolean)
async function rpc(method,params=[]){
 for(const url of providers){
  try{
   const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(3400)})
   if(res.ok){const {result}=await res.json();if(result!=null)return result}
  }catch{}
 }
 return null
}
module.exports=async(req,res)=>{
 const commitment='finalized'
 if(req.query.view==='stake'){
  const accounts=await rpc('getVoteAccounts',[{commitment}])
  if(!accounts?.current?.length)return res.status(503).json({error:'Vote accounts unavailable'})
  const byNode=new Map()
  for(const v of [...accounts.current,...accounts.delinquent]){
   if(v.activatedStake>0)byNode.set(v.nodePubkey,(byNode.get(v.nodePubkey)||0)+v.activatedStake/1e9)
  }
  const nodes=[...byNode].sort((a,b)=>b[1]-a[1])
  const total=nodes.reduce((s,v)=>s+v[1],0)
  let sum=0,threshold=0
  for(const [,weight] of nodes){sum+=weight;threshold++;if(sum>=total/3)break}
  res.setHeader('Cache-Control','public,s-maxage=180,stale-while-revalidate=60')
  return res.json({time:Date.now(),weights:req.query.curve==="1"?nodes.map(n=>n[1]):undefined,nodes:nodes.slice(0,32),count:nodes.length,total,threshold})
 }
 const [epoch,samples,leader]=await Promise.all([rpc('getEpochInfo',[{commitment}]),rpc('getRecentPerformanceSamples',[24]),rpc('getSlotLeader',[{commitment:'processed'}])])
 if(!epoch&&!samples?.length)return res.status(503).json({error:'RPC temporarily unavailable'})
 res.setHeader('Cache-Control','public,s-maxage=8,stale-while-revalidate=8')
 return res.json({time:Date.now(),epoch,leader,samples:samples||[]})
}
