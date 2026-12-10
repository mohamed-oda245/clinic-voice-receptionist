const { handleMessage, newSession, summary } = require('/tmp/voice/lib/engine');
const run=async(label, turns)=>{
  let s=newSession();
  console.log('--- '+label);
  for(const t of turns){
    const r=await handleMessage(s,t,null); s=r.session;
    console.log('>> '+t+'\n   '+(r.replies||[]).join(' | ').replace(/\n/g,' ').slice(0,170));
  }
  console.log('   summary: '+JSON.stringify(summary(s)).slice(0,180));
};
(async()=>{
 await run('callback: ask for a human, then a time phrase', ['عايز أكلم حد','من امبارح','أحمد فتحي','01000000000']);
 await run('callback: stubborn twice', ['عايز أكلم حد','من امبارح','من امبارح','01000000000']);
 await run('callback: yes/no still re-asks', ['عايز أكلم حد','تمام','أحمد فتحي']);
})();
