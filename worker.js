import {hex,encode,multiply,tree,rows,commitment} from './engine.mjs'
import {generateRandomKeysSync} from 'paillier-bigint'
self.onmessage=async({data:{n,pair,fault,add}})=>{
 try{
 if(add){
 const {publicKey:p,privateKey:s}=generateRandomKeysSync(2048)
 const a=p.encrypt(BigInt(add[0])),b=p.encrypt(BigInt(add[1])),c=p.addition(a,b)
 return postMessage({cipher:c.toString(16),sum:s.decrypt(c).toString()})
 }
 const start=performance.now(),output=multiply(pair,n)
 if(fault)output[0]++
 const ms=performance.now()-start
 const root=(await tree(rows(output,n))).root,digest=await commitment(n,pair,root)
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 const key=hex(await crypto.subtle.exportKey('raw',keys.publicKey))
 const signature=hex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},keys.privateKey,encode(digest)))
 postMessage({output,root,ms,vote:{key,signature,digest}})
 }catch(e){postMessage({error:e.message})}
}
