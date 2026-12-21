const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const test=require('node:test')
const mint='EDrbsPFbkrwCizdh4KpdTA9LQzGmbw9GEdkGqzBsqj2Q'
const owner='test-wallet'
const key='cm:staking:'+mint+':'+owner
const wait=()=>new Promise(resolve=>setImmediate(resolve))
test('soft staking uses finalized balances, preserves prior points and separates wallets',async()=>{
 const nodes={},db=new Map()
 let current=owner, day=20000, amount='5000001',sync,wrong=false
 function element(){return {style:{},replaceChildren(){this.rows=[]},append(x){this.rows.push(x)}}}
 const document={getElementById:id=>nodes[id]??=element(),createElement:element}
 const localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)}
 const state=()=>JSON.parse(db.get(key))
 const provider=()=>current?{publicKey:current}:null
 db.set(key,JSON.stringify({active:true,last:day-1,points:11,streak:6}))
 vm.runInNewContext(readFileSync('staking.js','utf8'),{
  document,localStorage,AbortSignal,setInterval(){},MutationObserver:class{constructor(fn){sync=fn}observe(){}},
  window:{cmWallet:{current:provider,requireProvider:async()=>provider()},addEventListener(){}},
  fetch:async()=>({ok:true,json:async()=>({mint:wrong?'wrong':mint,owner:current,day,amount,slot:123})})
 })
 await wait()
 const click=()=>nodes.joinHold.onclick()
 assert.equal(nodes.held.textContent,'5.000001')
 nodes.halfStake.onclick();assert.equal(nodes.stakeAmount.value,'2.5')
 for(const invalid of ['0.99','6','1.0000001','1e4']){
   nodes.stakeAmount.value=invalid;await click();assert.equal(state().points,11)
 }
 nodes.maxStake.onclick();await click()
 assert.equal(state().points,12);assert.equal(state().streak,7)
 assert.equal(state().amount,'5.000001');assert.equal(nodes.stakeLog.rows.length,1)
 nodes.leaveHold.onclick();assert.equal(state().active,false)
 await click();await click();assert.equal(state().points,12)
 day+=2;await click();await click()
 assert.equal(state().points,13);assert.equal(state().streak,1)
 current='other';sync();await wait()
 assert.equal(nodes.loyalty.textContent,0)
 assert.equal(nodes.stakeLog.rows.length,0)
 amount='999999';await click();assert.equal(db.size,1)
 amount='3000000';wrong=true;await click();assert.equal(db.size,1)
 current=null;sync();assert.equal(nodes.stakeControls.hidden,true)
})
