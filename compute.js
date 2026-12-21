import {validate,inputs,multiply,tree,path,checkPath,rows,verify,hex,bytes,encode,hash,recover} from './engine.mjs'
import {ed25519} from '@noble/curves/ed25519'
import {Matrix,SVD,EVD} from 'ml-matrix'
import {split,combine} from 'shamir-secret-sharing'
import {keccak_256} from '@noble/hashes/sha3'
import {PublicKey,Transaction,TransactionInstruction} from '@solana/web3.js'
const $=id=>document.getElementById(id),show=(id,s)=>$(id).textContent=s
const err=s=>{throw Error(s)}
function route(){
 const links=[...document.querySelectorAll('#tools a')]
 const id=links.some(a=>a.hash===location.hash&&a.pathname===location.pathname)?location.hash.slice(1):'tensor'
 for(const el of document.querySelectorAll('section'))el.hidden=el.id!==id
 for(const a of links)a.classList.toggle('current',a.hash==='#'+id)
 show('status','')
 window.scrollTo(0,0)
}
window.onhashchange=route;route()
function action(id,fn,event='onclick'){
 $(id)[event]=async()=>{
 const b=$(id);b.disabled=true;show('status','')
 try{await fn()}catch(e){if(id==='run')show('result','Run failed');if(id==='he')show('cipher','Operation failed');show('status',e.message||String(e));$('status').scrollIntoView({block:'nearest'})}
 finally{b.disabled=false}
 }
}
function job(data){
 return new Promise((ok,no)=>{
 const w=new Worker('/worker.js')
 const stop=()=>{clearTimeout(timer);w.terminate()}
 const timer=setTimeout(()=>{stop();no(Error('Worker timeout'))},120000)
 w.onmessage=({data})=>{stop();data.error?no(Error(data.error)):ok(data)}
 w.onerror=e=>{stop();no(Error(e.message||'Worker unavailable'))}
 w.postMessage(data)
 })
}
const save=(obj,name)=>{const a=document.createElement('a');a.download=name+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function generate(){const seed=$('seed').valueAsNumber;if(!Number.isInteger(seed)||seed<1||seed>4294967295)err('Choose a positive 32-bit seed');$('pair').value=JSON.stringify(inputs(+$('size').value,seed))}
function read(){const n=+$('size').value,pair=JSON.parse($('pair').value);validate(n,pair);return {n,pair}}
generate();action('gen',generate);action('size',generate,'onchange')
let current,mt,previous
const need=()=>current||err('Run a tensor job or import a verified receipt first.')
function paint({n,output}){
 const canvas=$('heat');canvas.hidden=false;const g=canvas.getContext('2d'),max=Math.max(1,...output.map(Math.abs)),w=512/n
 output.forEach((x,i)=>{g.fillStyle='hsl('+(x<0?171:255)+' 70% '+(13+64*Math.abs(x)/max)+'%)';g.fillRect(i%n*w,Math.floor(i/n)*w,w-1,w-1)})
 canvas.title='Matrix product · violet positive, teal negative'
}
async function display(r){
 const agree=await verify(r)
 if(r.wallet){
 const pub=new PublicKey(r.wallet.address)
 if(!/^[0-9a-f]{128}$/.test(r.wallet.signature)||!ed25519.verify(bytes(r.wallet.signature),encode('CM1:'+r.digest),pub.toBytes(),{zip215:false}))err('Wallet signature mismatch')
 }
 current=r;paint(r)
 $('export').disabled=$('decompose').disabled=false
 const message=r.n+' × '+r.n+' · '+agree+'/3 matching signatures · CPU verified\nRoot  '+r.root+'\nCM1   '+r.digest+(r.wallet?'\nWallet signature verified · '+r.wallet.address:'')
 show('result',message);show('receipt',message);show('svd','');show('txout','')
 $('votes').replaceChildren(...r.votes.map((v,i)=>{const a=document.createElement('span');a.className=v.digest===r.digest?'':'bad';a.textContent='W0'+(i+1)+' · '+v.digest.slice(0,10)+(a.className?' dissent':' matched');return a}))
}
function clearReceipt(){
 current=null
 $('export').disabled=$('decompose').disabled=true
 $('heat').hidden=true
 for(const k of ['result','receipt','svd','votes','txout'])show(k,'')
}
action('run',async()=>{
 clearReceipt()
 const data=read(),fault=$('fault').checked
 show('result','Signing three worker outputs…')
 const results=await Promise.all([0,1,2].map(i=>job({...data,fault:fault&&i===2})))
 const winner=results.find(a=>results.filter(b=>a.vote.digest===b.vote.digest).length>=2)
 if(!winner)err('No majority')
 await display({version:1,...data,output:winner.output,root:winner.root,digest:winner.vote.digest,votes:results.map(v=>v.vote)})
})
action('export',()=>save(need(),'consensus-'+current.digest.slice(0,10)))
action('import',async()=>{
 const f=$('import').files[0];if(!f)return
 clearReceipt();$('import').value=''
 if(f.size>500000)err('Receipt too large')
 const r=JSON.parse(await f.text())
 await display(r);$('size').value=r.n;$('pair').value=JSON.stringify(r.pair)
},'onchange')
action('decompose',()=>{
 const {n,output}=need(),svd=new SVD(Matrix.from1DArray(n,n,output))
 show('svd','Rank '+svd.rank+' · Singular values\n'+svd.diagonal.map(v=>v.toPrecision(4)).join('  '))
})
action('dag',async()=>{
 const {n,pair}=read(),values={},log=[],jobs={A:[],B:[],C:[],D:[],E:['A','B'],F:['C','D'],G:['E','F']}
 let running=0
 await new Promise((done,fail)=>{
 function tick(){
 for(const [id,deps] of Object.entries(jobs)){
 if(running===2||!deps.every(k=>values[k]))continue
 delete jobs[id];running++
 const task=deps.length?Promise.resolve(values[deps[0]].map((x,i)=>x+values[deps[1]][i])):job({n,pair:[id==='A'||id==='C'?pair[0]:pair[0].slice().reverse(),id==='B'||id==='C'?pair[1].slice().reverse():pair[1]]}).then(r=>r.output)
 task.then(async out=>{
 const digest=await hash(JSON.stringify(out))
 values[id]=out;log.push(id+' ← '+(deps.join(' + ')||'matrix product')+' · '+digest.slice(0,id==='G'?64:14))
 show('dagout',log.join('\n'));running--;if(id==='G')done();else tick()
 }).catch(fail)
 }
 }
 tick()
 })
})
async function snapshot(){
 const entries=$('records').value.split('\n')
 if(!entries[0]||entries.length>4096||$('records').value.length>500000)err('Provide 1–4096 entries, first entry nonempty')
 const next=await tree(entries);previous=mt;mt={...next,entries}
 show('roots',entries.length+' leaves · '+next.levels.length+' levels\n'+mt.root+(previous?'\nPrevious '+previous.root+'\n'+(previous.root===mt.root?'Unchanged':'Changed'):''))
 show('checked','');$('index').max=entries.length-1
}
action('tree',snapshot)
action('from',async()=>{const r=need();$('records').value=rows(r.output,r.n).join('\n');await snapshot()})
action('branch',async()=>{
 if(!mt||mt.entries.join('\n')!==$('records').value)await snapshot()
 const i=$('index').valueAsNumber;if(!Number.isInteger(i)||i<0||i>=mt.entries.length)err('Invalid leaf index')
 $('proof').value=JSON.stringify({i,row:mt.entries[i],siblings:path(mt.levels,i)},null,2)
 show('checked','Proof ready')
})
action('verifyPath',async()=>{
 if(!mt||mt.entries.join('\n')!==$('records').value)err('Commit the current entries first')
 const {i,row,siblings}=JSON.parse($('proof').value)
 show('checked',Number.isInteger(i)&&i>=0&&i<mt.entries.length&&typeof row==='string'&&Array.isArray(siblings)&&siblings.length===mt.levels.length-1&&siblings.every(s=>/^[0-9a-f]{64}$/.test(s))&&await checkPath(row,i,siblings,mt.root)?'Valid inclusion proof':'Invalid inclusion proof')
})
async function gpu({n,pair}){
 const adapter=await navigator.gpu?.requestAdapter()
 if(!adapter)err('No WebGPU adapter')
 const d=await adapter.requestDevice()
 try{
 const size=n*n*4,U=GPUBufferUsage
 const buffers=[0,1,2].map(()=>d.createBuffer({size,usage:U.STORAGE|U.COPY_SRC|U.COPY_DST}))
 pair.forEach((a,i)=>d.queue.writeBuffer(buffers[i],0,new Int32Array(a)))
 const readback=d.createBuffer({size,usage:U.MAP_READ|U.COPY_DST})
 const module=d.createShaderModule({code:`@group(0) @binding(0) var<storage,read> a:array<i32>;
 @group(0) @binding(1) var<storage,read> b:array<i32>;
 @group(0) @binding(2) var<storage,read_write> c:array<i32>;
 @compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) p:vec3u){
 let n=${n}u;if(p.x>=n || p.y>=n){return;} var v=0i;
 for(var k=0u;k<n;k++){v+=a[p.y*n+k]*b[k*n+p.x];} c[p.y*n+p.x]=v;}`})
 const pipe=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
 const cmd=d.createCommandEncoder(),pass=cmd.beginComputePass()
 pass.setPipeline(pipe);pass.setBindGroup(0,d.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}))
 pass.dispatchWorkgroups(Math.ceil(n/8),Math.ceil(n/8));pass.end()
 cmd.copyBufferToBuffer(buffers[2],0,readback,0,size);d.queue.submit([cmd.finish()]);await readback.mapAsync(GPUMapMode.READ)
 return Array.from(new Int32Array(readback.getMappedRange()))
 }finally{d.destroy()}
}
action('benchmark',async()=>{
 const data=read(),{n,pair}=data,t=performance.now(),expected=multiply(pair,n)
 let s='JavaScript · '+(performance.now()-t).toFixed(3)+' ms'
 for(const [name,fn] of [['WASM',async()=>{
 const {instance:{exports:m}}=await WebAssembly.instantiate(await (await fetch('/matrix.wasm')).arrayBuffer())
 const mem=new Int32Array(m.memory.buffer);mem.set(pair.flat());m.multiply(n);return Array.from(mem.slice(n*n*2,n*n*3))
 }],['3 workers',async()=>{const r=await Promise.all([job(data),job(data),job(data)]);if(r.some(v=>JSON.stringify(v.output)!==JSON.stringify(expected)))err('Worker mismatch');return r[0].output}],['WebGPU',()=>gpu(data)]]){
 show('benchout',s+'\nRunning '+name+'…')
 try{const start=performance.now(),out=await fn();s+='\n'+name+' · '+(performance.now()-start).toFixed(3)+' ms · '+(JSON.stringify(expected)===JSON.stringify(out)?'matched':'MISMATCH')}
 catch(e){s+='\n'+name+' · '+e.message}
 }
 show('benchout',s)
})
const missing=new Set()
for(let i=0;i<16;i++){
 const b=document.createElement('button');b.textContent=(i<8?'D':'P')+(i%8+1)
 b.onclick=()=>{if(missing.has(i))missing.delete(i);else missing.add(i);b.classList.toggle('lost',missing.has(i));show('recovered',missing.size+' missing')}
 $('fragments').append(b)
}
action('recover',async()=>{
 const f=$('payload').files[0];if(f&&(!f.size||f.size>65536))err('Choose 1 to 65536 bytes')
 const data=f?new Uint8Array(await f.arrayBuffer()):crypto.getRandomValues(new Uint8Array(4096))
 const restored=recover(data,[...missing]);show('recovered',restored.length+' bytes recovered · '+missing.size+' lost · byte match\nSHA-256 '+hex(await crypto.subtle.digest('SHA-256',restored)))
})
let commitment
action('split',async()=>{
 const data=crypto.getRandomValues(new Uint8Array(32));commitment=await hash(hex(data))
 $('shares').value=(await split(data,5,3)).map(hex).join('\n');show('secret','Commitment '+commitment)
})
action('combine',async()=>{
 const list=$('shares').value.trim().split('\n')
 if(!commitment||list.length<3||list.length>5||list.some(a=>!/^([0-9a-f]{66})$/.test(a)))err('Generate shares and retain at least three lines')
 show('secret',await hash(hex(await combine(list.map(bytes))))===commitment?'Recovered · commitment matches':'Mismatch')
})
action('he',async()=>{
 const add=['left','right'].map(id=>$(id).valueAsNumber)
 if(add.some(v=>!Number.isSafeInteger(v)||v<0||v>1e9))err('Select integers from 0 to 1 billion')
 show('cipher','Generating temporary keys…')
 const {sum,cipher}=await job({add});show('cipher','Decrypted sum '+sum+' · '+(+sum===add[0]+add[1]?'verified':'mismatch')+'\nCiphertext prefix '+cipher.slice(0,96)+'…')
})

function neural(x,y,seed){
 let rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
 const weights=Array.from({length:6},()=>[rand(),rand(),rand(),rand()])
 let bias=0
 function predict(x,y,label){
 const h=weights.map(([a,b,c])=>Math.tanh(a*x+b*y+c))
 const p=1/(1+Math.exp(-weights.reduce((s,w,i)=>s+w[3]*h[i],bias)))
 if(label===undefined)return p
 const d=.12*(label-p);bias+=d
 weights.forEach((w,i)=>{const e=d*w[3]*(1-h[i]**2);w[0]+=e*x;w[1]+=e*y;w[2]+=e;w[3]+=d*h[i]})
 }
 for(let i=0;i<900;i++)for(let j=0;j<4;j++)predict(j&1,j>>1,(j&1)^(j>>1))
 return predict(x,y)
}
action('infer',()=>{
 const x=$('x').valueAsNumber,y=$('y').valueAsNumber
 if(!(x>=0&&x<=1&&y>=0&&y<=1))err('Use inputs between 0 and 1')
 const preds=[73,31,19].map(seed=>neural(x,y,seed))
 const positive=preds.filter(v=>v>=.5).length
 show('prediction',preds.map((p,i)=>'Model '+(i+1)+' · P(1) = '+p.toFixed(5)).join('\n')+'\nMajority class '+Number(positive>=2)+' · '+Math.max(positive,3-positive)+'/3 · Spread '+(Math.max(...preds)-Math.min(...preds)).toFixed(5))
})
action('analyze',()=>{
 const edges=$('edges').value.trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number))
 if(edges.length>4096||edges.some(e=>e.length!==2||e[0]===e[1]||e.some(k=>!Number.isInteger(k)||k<0||k>=128)))err('Use node numbers 0–127 with one distinct pair on each line')
 const n=Math.max(...edges.flat())+1,L=Matrix.zeros(n,n)
 for(const [a,b] of edges){
 if(L.get(a,b))continue
 L.set(a,b,-1);L.set(b,a,-1)
 for(const i of [a,b])L.set(i,i,L.get(i,i)+1)
 }
 const v=new EVD(L,{assumeSymmetric:true}).realEigenvalues.sort((a,b)=>a-b)
 show('spectrum',n+' nodes (0–'+(n-1)+') · '+v.filter(x=>x<1e-8).length+' components\nλ₂ = '+Math.max(0,v[1]).toFixed(6)+'\n'+v.map(x=>x.toFixed(3)).join('  '))
})
async function rpc(op,key='',offset=0){
 const res=await fetch('/api/chain?'+new URLSearchParams({op,key,offset}))
 const d=await res.json()
 if(!res.ok)err(d.error||'RPC request failed')
 return d
}
const memo='MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
let provider,reviewed
async function connect(){
 provider=await window.cmWallet.requireProvider()
 return provider.publicKey.toString()
}
action('sign',async()=>{
 const r=need(),address=await connect()
 const sig=await provider.signMessage(encode('CM1:'+r.digest),'utf8')
 await display({...r,wallet:{address,signature:hex(sig.signature||sig)}})
 show('txout','Wallet signature checked. Signed receipt exported.')
 save(current,'signed-receipt')
})
action('anchor',async()=>{
 const r=need(),address=await connect()
 await verify(r)
 reviewed={address,digest:r.digest}
 show('summary','Fee payer '+address+'\nMemo CM1:'+r.digest+'\nMainnet network fee applies. Check the fee and instruction in your wallet before signing.')
 $('review').showModal()
})
$('cancel').onclick=()=>$('review').close()
action('send',async()=>{
 $('review').close()
 const {address,digest}=reviewed
 if(provider!==window.cmWallet.current()||current.digest!==digest||provider.publicKey?.toString()!==address)err('Account or receipt changed. Review again.')
 const block=await rpc('block')
 const payer=new PublicKey(address)
 const tx=new Transaction({feePayer:payer,recentBlockhash:block.value.blockhash})
 tx.add(new TransactionInstruction({programId:new PublicKey(memo),keys:[{pubkey:payer,isSigner:true,isWritable:false}],data:Buffer.from('CM1:'+digest)}))
 if(provider!==window.cmWallet.current()||provider.publicKey?.toString()!==address)err("Wallet changed. Review again.")
 const response=await provider.signAndSendTransaction(tx)
 const signature=response.signature||response
 $('tx').value=signature;show('txout','Submitted · '+signature+'\nCheck the finalized memo after confirmation.')
})
action('inspect',async()=>{
 const tx=await rpc('tx',$('tx').value.trim())
 if(!tx.meta||tx.meta.err)err('Transaction did not succeed')
 const memos=tx.transaction.message.instructions.filter(i=>i.programId===memo&&/^CM1:[0-9a-f]{64}$/.test(i.parsed)).map(i=>i.parsed.slice(4))
 show('txout','Finalized slot '+tx.slot+'\n'+(memos.length?memos.join('\n')+(current?memos.includes(current.digest)?'\nDigest matches loaded receipt':'\nDigest mismatch':''):'No CM1 memo'))
})
action('history',async()=>{
 const history=await rpc('history',await connect())
 const list=history.filter(tx=>!tx.err&&tx.memo?.includes('CM1:'))
 show('txout',list.map(t=>t.slot+' · '+t.signature+'\n'+t.memo).join('\n')||'No CM1 memos in the most recent 100 transactions.')
})
let spl
action('fetchTree',async()=>{
 spl=null
 const address=new PublicKey($('address').value.trim()).toString()
 const header=async()=>{
 const a=(await rpc('tree',address)).value
 if(a?.owner!=='cmtDvXumGCrqC1Age74AVPhSRVXJMd8PJS91L8KbNCK')err('Expected an SPL Account Compression v1 tree')
 return Buffer.from(a.data[0],'base64')
 }
 const h=await header()
 if(h.length!==80||h[0]!==1||h[1]!==0)err('Unsupported tree format')
 const depth=h.readUInt32LE(6),index=Number(h.readBigUInt64LE(64))
 if(depth>32||depth<1||index>=h.readUInt32LE(2))err('Invalid tree header')
 const root=await rpc('root',address,80+index*(40+32*depth))
 const digest=Buffer.from(root.value.data[0],'base64').toString('hex')
 if(digest.length!==64||!(await header()).equals(h))err('Tree moved. Read again.')
 spl={depth,digest,address}
 show('treeInfo','Finalized slot '+root.context.slot+' · Depth '+depth+' · Sequence '+h.readBigUInt64LE(56)+'\nRoot '+digest)
})
action('verifySPL',()=>{
 if(!spl||spl.address!==$('address').value.trim())err('Read the selected tree first')
 let i=$('pos').valueAsNumber
 const hashes=$('siblings').value.trim().split(/\s+/)
 if(!Number.isInteger(i)||i<0||i>=2**spl.depth||hashes.length!==spl.depth+1||hashes.some(s=>!/^([0-9a-f]{64})$/i.test(s)))err('Check index, proof length and hash encoding')
 let digest=bytes(hashes.shift())
 for(const sibling of hashes){const s=bytes(sibling);digest=keccak_256(new Uint8Array(i%2?[...s,...digest]:[...digest,...s]));i=Math.floor(i/2)}
 show('spl',hex(digest)===spl.digest?'Valid for the loaded root':'Invalid path')
})
