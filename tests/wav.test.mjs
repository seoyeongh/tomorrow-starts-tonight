import assert from "node:assert/strict";
import { makeSeamlessLoop, limitPeak, encodeWav } from "../js/wav.js";
let p=0; const c=(n,f)=>{try{f();p++;console.log("PASS",n)}catch(e){console.log("FAIL",n,e.message);process.exitCode=1}};
c("WAV 헤더(RIFF/WAVE/fmt/data)와 크기",()=>{
  const w=encodeWav(new Float32Array([0,0.5,-0.5,1]),22050); const dv=new DataView(w.buffer);
  const tx=(o,n)=>String.fromCharCode(...w.slice(o,o+n));
  assert.equal(tx(0,4),"RIFF");assert.equal(tx(8,4),"WAVE");assert.equal(tx(36,4),"data");
  assert.equal(w.length,44+8);assert.equal(dv.getUint32(24,true),22050);assert.equal(dv.getUint16(22,true),1);assert.equal(dv.getUint32(40,true),8);});
c("샘플 값 변환(0.5→약 16383, 범위 밖은 자름)",()=>{
  const w=encodeWav(new Float32Array([0.5,-2,2]),8000);const dv=new DataView(w.buffer);
  assert.ok(Math.abs(dv.getInt16(44,true)-16383)<2);assert.equal(dv.getInt16(46,true),-32768);assert.equal(dv.getInt16(48,true),32767);});
c("이음새: 루프 끝→시작이 끝부분에서 그대로 이어짐",()=>{
  const L=100,F=20,r=new Float32Array(L+F);for(let i=0;i<L+F;i++)r[i]=Math.sin(i*0.3);
  const out=makeSeamlessLoop(r,L,F);assert.equal(out.length,L);
  assert.ok(Math.abs(out[0]-r[L])<1e-6);   // 시작값 = 끝부분 이어짐
  assert.ok(Math.abs(out[F]-r[F])<1e-6);   // 섞기 구간 이후는 원본
  assert.ok(Math.abs(out[L-1]-r[L-1])<1e-6);});
c("피크 제한: 크면 줄이고 작으면 유지",()=>{
  const a=new Float32Array([2,-1]);limitPeak(a,0.9);assert.ok(Math.abs(a[0]-0.9)<1e-6);
  const b=new Float32Array([0.3,-0.2]);limitPeak(b,0.9);assert.ok(Math.abs(b[0]-0.3)<1e-6);});
console.log(`${p}개 통과`);
