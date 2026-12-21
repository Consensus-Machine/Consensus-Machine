const endpoints=[process.env.SOLANA_RPC_URL,'https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com','https://solana.drpc.org'].filter(Boolean)
module.exports=async(req,res)=>{
 const {op,key=''}=req.query
 const pub=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(key)
 const final={commitment:'finalized'}
 const mint='EDrbsPFbkrwCizdh4KpdTA9LQzGmbw9GEdkGqzBsqj2Q'
 const actions={
 holdings:pub&&['getTokenAccountsByOwner',[key,{mint},{...final,encoding:'jsonParsed'}]],
 block:['getLatestBlockhash',[final]],
 tree:pub&&['getAccountInfo',[key,{...final,encoding:'base64',dataSlice:{offset:0,length:80}}]],
 root:pub&&/^\d{1,9}$/.test(req.query.offset)&&['getAccountInfo',[key,{...final,encoding:'base64',dataSlice:{offset:Number(req.query.offset),length:32}}]],
 history:pub&&['getSignaturesForAddress',[key,{...final,limit:100}]],
 tx:/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(key)&&['getTransaction',[key,{...final,encoding:'jsonParsed',maxSupportedTransactionVersion:0}]]
 }
 const action=actions[op]
 if(!Array.isArray(action))return res.status(400).json({error:'Check the address or signature'})
 const [method,params]=action
 res.setHeader('Cache-Control',['block','holdings'].includes(op)?'no-store':'public,s-maxage=10')
 for(const url of endpoints){
 try{
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(3000)})
 if(!r.ok)continue
 const data=await r.json()
 if(op==='holdings'&&data.result){
 let total=0n
 for(const row of data.result.value){
 const info=row.account.data.parsed.info
 if(info.mint!==mint||info.owner!==key||info.tokenAmount.decimals!==6)throw Error('Unexpected token account')
 total+=BigInt(info.tokenAmount.amount)
 }
 return res.json({mint,owner:key,amount:String(total),day:Math.floor(Date.now()/86400000),slot:data.result.context.slot})
 }
 if(data.result!=null)return res.json(data.result)
 }catch{}
 }
 res.status(503).json({error:'No finalized result available. Check the input or retry shortly.'})
}
