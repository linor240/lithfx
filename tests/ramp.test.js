const fs=require('fs');
const src=fs.readFileSync(require('path').join(__dirname,'..','LithFX','jsx','host.jsx'),'utf8').replace(/^\uFEFF/,'');
global.$={global:global,os:"Windows"}; global.Folder=function(p){this.fsName=p;}; Folder.userData={fsName:"/tmp"};
global.File=function(p){this.fsName=p;}; global.KeyframeInterpolationType={LINEAR:6612,BEZIER:6613,HOLD:6614};
global.KeyframeEase=function(s,i){this.speed=s;this.influence=i;};
class Prop{constructor(){this.keys=[];this.val=0;}get numKeys(){return this.keys.length}
  setValueAtTime(t,v){if(this.hidden&&this.hidden())throw new Error("property hidden");const k=this.keys.findIndex(k=>Math.abs(k.t-t)<1e-6);if(k>=0)this.keys[k].v=v;else{this.keys.push({t,v,ii:6613,oi:6613});this.keys.sort((a,b)=>a.t-b.t);}}
  removeKey(i){this.keys.splice(i-1,1);if(!this.keys.length&&this.onEmpty)this.onEmpty();} keyTime(i){return this.keys[i-1].t} nearestKeyIndex(t){let b=1,d=1e9;this.keys.forEach((k,i)=>{if(Math.abs(k.t-t)<d){d=Math.abs(k.t-t);b=i+1}});return b}
  valueAtTime(t){return this.keys.length?this.keys[0].v:this.val} setTemporalContinuousAtKey(){} setTemporalAutoBezierAtKey(){}
  setInterpolationTypeAtKey(i,a,b){if(![6612,6613,6614].includes(a)||![6612,6613,6614].includes(b))throw new Error("bad interp");this.keys[i-1].ii=a;this.keys[i-1].oi=b;}
  setTemporalEaseAtKey(i,a,b){if(!(a[0] instanceof KeyframeEase&&b[0] instanceof KeyframeEase)||a.length!==1||b.length!==1)throw new Error("bad ease");this.keys[i-1].ei=a[0];this.keys[i-1].eo=b[0];}}
global.FootageItem=function(){};global.AVLayer=function(){};global.CompItem=function(){};
function layer(name,inP,outP,start,srcDur,opts={}){const L=Object.create(AVLayer.prototype);const tr=new Prop();
  Object.assign(L,{name,inPoint:inP,outPoint:outP,startTime:start,stretch:100,hasVideo:true,canSetTimeRemapEnabled:true,_tr:false,
   source:Object.assign(Object.create(FootageItem.prototype),{duration:srcDur,frameRate:300,mainSource:{isStill:false}}),
   property:(n)=>tr, sourceTime:(t)=>t-L.startTime},opts);
  Object.defineProperty(L,"timeRemapEnabled",{get:()=>L._tr,set:(v)=>{L._tr=v;if(v){tr.setValueAtTime(L.startTime,0);tr.setValueAtTime(L.startTime+srcDur,srcDur);}}});
  // comme dans AE : propriété cachée sans Time Remap, et retirer la dernière clé désactive le Time Remap
  tr.hidden=()=>!L._tr; tr.onEmpty=()=>{L._tr=false;};
  L._prop=tr;return L;}
const c=Object.create(CompItem.prototype);c.frameRate=60;
const A=layer("clip A 24f",10,10.4,9.2,1.8), B=layer("clip B 7f",10.4,10.5167,10,1.2), C=layer("photo",11,11.5,11,5,{source:Object.assign(Object.create(FootageItem.prototype),{duration:5,mainSource:{isStill:true}})}),
      D=layer("clip D au bout",12,12.4,11.0,1.05), E=layer("étiré",13,13.5,13,2,{stretch:50});
c.selectedLayers=[A,B,C,D,E];
global.app={project:{activeItem:c},beginUndoGroup(){},endUndoGroup(){}};
eval(src);
const assert=require("assert");
const r=JSON.parse(FK.run("speedRamp",JSON.stringify({fwSpeed:1.2,rwPct:22,rwSpeed:4,minFrames:8})));
assert.ok(r.ok, r.msg); assert.strictEqual(r.data.done,1);
assert.deepStrictEqual(r.data.skipped.map(s=>s.name),["clip B 7f","photo","clip D au bout","étiré"]);
const k=A._prop.keys; assert.strictEqual(k.length,3);
assert.ok(Math.abs((k[0].t-10)*60)<1e-6 && Math.abs((k[1].t-10)*60-19)<1e-6 && Math.abs((k[2].t-10)*60-24)<1e-6, "clés aux bonnes images");
assert.ok(k[1].v>k[0].v && k[2].v<k[1].v, "aller puis retour");
assert.strictEqual(k[1].ei.influence,74); assert.strictEqual(k[1].eo.influence,33); assert.strictEqual(k[0].eo.influence,39);
assert.strictEqual(A.inPoint,10); assert.strictEqual(A.outPoint,10.4);
// le plan : aller croissant, retour décroissant, jamais hors de la source, pour toutes les durées
for (let n=9;n<=120;n++) for (const [fw,rw,pct] of [[1.2,4,22],[0.45,1.6,20],[1.5,6,20],[2.5,8,40],[0.3,1,10]]) {
  const p=JSON.parse(FK.run("rampPlan",JSON.stringify({n,fps:60,s0:0.5,srcDur:3,srcFps:300,fwSpeed:fw,rwPct:pct,rwSpeed:rw,minFrames:8}))).data;
  assert.ok(!p.skip,"n="+n); const v=p.keys.map(k=>k.v);
  assert.ok(v[1]>v[0] && v[2]<v[1] && v[2]>=0 && v[1]<=3, "n="+n+" "+v);
  assert.strictEqual(p.keys[2].f,n); assert.ok(p.rw>=1 && p.fw>=3);
}
console.log("speed ramp : tous les tests passent");
