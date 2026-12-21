export const hex=arr=>Array.from(new Uint8Array(arr),v=>v.toString(16).padStart(2,'0')).join('')
export const bytes=s=>new Uint8Array(s.match(/../g).map(v=>parseInt(v,16)))
export const encode=s=>new TextEncoder().encode(s)
export const hash=async s=>hex(await crypto.subtle.digest('SHA-256',encode(s)))
export function inputs(n,seed){
 let x=seed
 return Array.from({length:2},()=>Array.from({length:n*n},()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return (x>>>16)%19-9}))
}
export function multiply([a,b],n){
 const out=Array(n*n).fill(0)
 for(let i=0;i<n;i++)for(let k=0;k<n;k++)for(let j=0;j<n;j++)out[i*n+j]+=a[i*n+k]*b[k*n+j]
 return out
}
export function validate(n,pair){
 if(![4,8,16,32,64].includes(n)||!Array.isArray(pair)||pair.length!==2||pair.some(a=>!Array.isArray(a)||a.length!==n*n||a.some(v=>!Number.isInteger(v)||Math.abs(v)>1000)))throw Error('Use two flat integer arrays of n² entries each, between −1000 and 1000.')
}
export async function tree(rows){
 let level=await Promise.all(rows.map((s,i)=>hash('leaf:'+i+':'+s)))
 const levels=[level]
 while(level.length>1){
 const next=[]
 for(let i=0;i<level.length;i+=2)next.push(hash('node:'+level[i]+(level[i+1]||level[i])))
 levels.push(level=await Promise.all(next))
 }
 return {levels,root:level[0]}
}
export function path(levels,i){
 return levels.slice(0,-1).map(l=>{const sibling=l[i^1]||l[i];i>>=1;return sibling})
}
export async function checkPath(row,i,siblings,root){
 let h=await hash('leaf:'+i+':'+row)
 for(const s of siblings){h=await hash('node:'+(i%2?s+h:h+s));i>>=1}
 return h===root
}
export const rows=(out,n)=>Array.from({length:n},(_,i)=>JSON.stringify(out.slice(i*n,i*n+n)))
export async function commitment(n,pair,root){return hash(JSON.stringify(['CM1',n,pair,root]))}
export async function verify(r){
 const {n,pair,root,output,digest,votes}=r
 validate(n,pair)
 if(r.version!==1||JSON.stringify(output)!==JSON.stringify(multiply(pair,n))||(await tree(rows(output,n))).root!==root||digest!==await commitment(n,pair,root)||!Array.isArray(votes)||votes.length!==3)throw Error('Receipt data or root mismatch')
 const keys=new Set()
 let agree=0
 for(const v of votes){
 const key=await crypto.subtle.importKey('raw',bytes(v.key),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(v.signature),encode(v.digest)))throw Error('Worker signature invalid')
 keys.add(hex(await crypto.subtle.exportKey('raw',await crypto.subtle.importKey('raw',bytes(v.key),{name:'ECDSA',namedCurve:'P-256'},true,['verify']))))
 if(v.digest===digest)agree++
 }
 if(keys.size!==3||agree<2)throw Error('No distinct signing majority')
 return agree
}
// Systematic Reed–Solomon via polynomial evaluation over GF(257).
const range=n=>Array.from({length:n},(_,i)=>i)
export function recover(input,missing){
 const inv=[0,1]
 for(let i=2;i<257;i++)inv[i]=257-Math.floor(257/i)*inv[257%i]%257
 function transform(data,xs,ys){return ys.map(y=>{
 const row=new Uint16Array(data[0].length)
 xs.forEach((x,i)=>{let w=1;for(const z of xs)if(z!==x)w=w*(y-z+257)*inv[(x-z+257)%257]%257
 if(w)for(let k=0;k<row.length;k++)row[k]=(row[k]+w*data[i][k])%257})
 return row})}
 const base=range(8),source=base.map(i=>Uint16Array.from(range(Math.ceil(input.length/8)),k=>input[8*k+i]||0))
 const all=transform(source,base,range(16)),survive=range(16).filter(i=>!missing.includes(i)).slice(0,8)
 if(survive.length<8)throw Error('Need 8 surviving fragments')
 const restored=transform(survive.map(i=>all[i]),survive,base)
 if(!input.every((v,i)=>restored[i%8][i>>3]===v))throw Error('Byte mismatch')
 return Uint8Array.from(input,(_,i)=>restored[i%8][i>>3])
}
