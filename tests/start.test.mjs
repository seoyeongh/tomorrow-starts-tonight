import assert from "node:assert/strict";
import { wakeFromNow } from "../js/sleepMath.js";
let p=0; const c=(n,f)=>{try{f();p++;console.log("PASS",n)}catch(e){console.log("FAIL",n,e.message);process.exitCode=1}};
c("23:00 + 15분 + 7시간30분 = 06:45",()=>assert.equal(wakeFromNow(23*60,450,15),6*60+45));
c("자정 넘김",()=>assert.equal(wakeFromNow(23*60+50,360,0),5*60+50));
c("바로 잠들면 지연 0",()=>assert.equal(wakeFromNow(60,540,0),600));
console.log(`${p}개 통과`);
