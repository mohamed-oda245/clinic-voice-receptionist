const { handleMessage, newSession } = require('/tmp/voice/lib/engine');
(async()=>{
 const run=async(label, turns)=>{
  let s=newSession();
  console.log('--- '+label);
  for(const t of turns){
    const r=await handleMessage(s,t,null); s=r.session;
    console.log('>> '+t+'\n   '+(r.replies||[]).join(' | ').replace(/\n/g,' ').slice(0,160));
  }
 };
 await run('callback: pain then time phrase', ['ضرسي بيوجعني','من امبارح','أحمد فتحي','01000000000']);
 await run('booking: time phrase at name step', ['احجز','تبييض','مدينة نصر','بكره','٦ مساء','من امبارح','محمد عودة','01001234567']);
 await run('stubborn: twice', ['احجز','تبييض','مدينة نصر','بكره','٦ مساء','من امبارح','من امبارح','01001234567']);
})();
