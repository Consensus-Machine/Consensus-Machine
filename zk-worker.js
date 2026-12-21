import {Field,ZkProgram,SelfProof,Poseidon,setNumberOfWorkers} from './o1.js'
setNumberOfWorkers(2)
const circuit=ZkProgram({name:'ConsensusSquareV1',publicOutput:Field,methods:{
 leaf:{privateInputs:[Field,Field],async method(x,salt){return {publicOutput:Poseidon.hash([Field(0),x.mul(x),salt])}}},
 aggregate:{privateInputs:[SelfProof,SelfProof],async method(a,b){a.verify();b.verify();return {publicOutput:Poseidon.hash([Field(1),a.publicOutput,b.publicOutput])}}}
}})
let compiled
self.onmessage=async({data})=>{
 try{
 postMessage('Compiling the proof circuit…')
 compiled??=circuit.compile()
 const {verificationKey}=await compiled
 if(data.proof){
 const p=await circuit.Proof.fromJSON(data.proof)
 if(!await circuit.verify(p))throw Error('Invalid proof')
 return postMessage({valid:true,output:p.publicOutput.toString()})
 }
 const proofs=[]
 for(const x of data.values){
 postMessage('Proving private square '+(proofs.length+1)+'…')
 const {proof}=await circuit.leaf(Field(x),Field.random())
 if(!await circuit.verify(proof))throw Error('Leaf verification failed')
 proofs.push(proof)
 }
 let p=proofs[0]
 if(proofs.length===2){
 postMessage('Verifying both proofs inside the recursive circuit…')
 p=(await circuit.aggregate(...proofs)).proof
 if(!await circuit.verify(p))throw Error('Aggregation failed')
 }
 postMessage({valid:true,output:p.publicOutput.toString(),proof:p.toJSON(),vk:verificationKey.hash.toString()})
 }catch(e){postMessage({error:e.message})}
}
