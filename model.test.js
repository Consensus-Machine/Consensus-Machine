const assert=require('node:assert/strict'),sim=require('./model')
for(const n of [16,32,64]){
 const c={weights:Array(n).fill(1),states:Array(n).fill('A'),deadline:400,delay:300,seed:73}
 const end=()=>sim(c).at(400)
 assert.equal(end().A,1)
 assert.deepEqual(sim(c).events,sim(c).events)
 c.states.fill('B',n/2)
 assert.equal(end().result,'Quorum stalled')
 c.states=c.states.map((_,i)=>i<n*.4?'both':i%2?'A':'B')
 assert.equal(end().result,'Conflicting quorums')
 c.states.fill('A');c.states[0]='off';c.weights[0]=(n-1)/2
 assert.equal(end().qa,null)
 c.weights[0]-=.01;assert.ok(end().qa)
 c.delay=1400;assert.equal(end().qa,null)
 assert.equal(sim(c).at(0).A,0)
 assert.throws(()=>sim({...c,seed:-1}))
}
console.log('All quorum tests passed')
