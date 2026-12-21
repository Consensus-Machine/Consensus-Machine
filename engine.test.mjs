import assert from 'node:assert/strict'
import {inputs,multiply,tree,path,checkPath,recover,verify,commitment,rows,encode,hex} from './engine.mjs'
for(const n of [4,8,16,32,64]){
 const pair=inputs(n,73),out=multiply(pair,n),lines=rows(out,n)
 const {root,levels}=await tree(lines)
 assert(await checkPath(lines[2],2,path(levels,2),root))
 assert(!await checkPath(lines[2]+'!',2,path(levels,2),root))
 const digest=await commitment(n,pair,root)
 const votes=[]
 for(let i=0;i<3;i++){
 const {publicKey,privateKey}=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 const key=hex(await crypto.subtle.exportKey('raw',publicKey))
 const d=i===0?'0'.repeat(64):digest
 votes.push({key,digest:d,signature:hex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},privateKey,encode(d)))})
 }
 const r={version:1,n,pair,root,digest,votes,output:out}
 assert.equal(await verify(r),2)
 await assert.rejects(verify({...r,votes:[votes[1],votes[1],votes[1]]}))
 await assert.rejects(verify({...r,output:out.slice(1)}))
}
for(let i=0;i<16;i++){
 const src=crypto.getRandomValues(new Uint8Array(2053))
 const missing=Array.from({length:8},(_,j)=>(i+j*3)%16)
 assert.deepEqual(recover(src,missing),src)
 assert.throws(()=>recover(src,[0,1,2,3,4,5,6,7,8]))
}
console.log('Signed worker majority, tampering, Merkle inclusion and erasure tests passed')
