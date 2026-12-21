import fs from 'node:fs'
import {build} from 'esbuild'
import {compile} from 'watr'
import * as logos from 'simple-icons'
fs.mkdirSync('public',{recursive:true})
for(const file of 'engine.mjs index.html app.js model.js style.css home.css home.js night.css staking.js wallet-picker.js glass.css mark.svg compute.html compute.css proof.html zk-worker.js'.split(' '))fs.copyFileSync(file,'public/'+file)
fs.copyFileSync('node_modules/o1js/dist/web/index.js','public/o1.js')
const icons=['Solana','Webgpu','Webassembly','Javascript','V8','Nodedotjs','Vercel','Github','Npm','Html5']
const strip='<div class="brands" aria-label="Technology stack">'+icons.map(key=>{
 const logo=logos['si'+key]
 return '<span title="'+logo.title+'"><svg viewBox="0 0 24 24" aria-hidden="true" fill="#'+(['000000','181717'].includes(logo.hex)?'dddded':logo.hex)+'"><path d="'+logo.path+'"/></svg>'+logo.title+'</span>'
}).join('')+'</div>'
for(const page of ['index','compute']){
 const file='public/'+page+'.html'
 fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<!--STACK-->',strip))
}
await build({entryPoints:['compute.js','worker.js'],outdir:'public',bundle:true,minify:true,platform:'browser',inject:['./shim.js'],define:{global:'globalThis','process.env.NODE_ENV':'"production"'}})
fs.writeFileSync('public/matrix.wasm',compile(fs.readFileSync('matrix.wat','utf8')))


for(const name of ['touch','social']){
  fs.writeFileSync('public/'+name+'.png',Buffer.from(fs.readFileSync(name+'.b64','utf8'),'base64'))
}
