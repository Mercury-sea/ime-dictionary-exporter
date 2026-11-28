import assert from 'node:assert/strict';
import {test} from 'node:test';
import {initialDocument,type Profile} from '../src/lib/lexicon';
import {restoreBuiltins} from '../src/lib/builtin-restore';

const custom:Profile={id:'my-book',name:'全拼与简码',description:'同名的自建词库',format:'gboard',inputScheme:'custom',entries:[{id:'my-word',phrase:'保留这个词',code:'keep',priority:4,enabled:false,gboardMetadata:[{language:'zh-CN',pos:''}]}],disabledWords:['保留这个词'],relations:[{id:'my-tag',kind:'custom',label:'自用',phrases:['保留这个词']}]};
test('单本还原名称、输入码、优先级、状态和标记；不改变原始对象或其它词库',()=>{
 const doc=initialDocument(),canonical=structuredClone(doc.profiles[0]);
 doc.profiles[0]={...canonical,name:'改过名字',inputScheme:'custom',entries:[{id:'changed',phrase:'临时词条',code:'tmp',priority:9,enabled:false}],disabledWords:['临时词条'],relations:[{id:'new-mark',kind:'custom',label:'临时',phrases:['临时词条']}]};
 doc.profiles.push(structuredClone(custom));const before=structuredClone(doc);
 const result=restoreBuiltins(doc,canonical.id);
 assert.deepEqual(result.profiles[0],canonical);assert.deepEqual(result.profiles.slice(1),before.profiles.slice(1));assert.deepEqual(doc,before);
});
test('全部恢复保持现有顺序，补回已删词库；同名自建词库不被替换',()=>{
 const defaults=initialDocument().profiles;
 const doc={profiles:[structuredClone(custom),{...defaults[2],entries:[]},defaults[0]]};
 const result=restoreBuiltins(doc,'all');
 assert.deepEqual(result.profiles[0],custom);assert.deepEqual(result.profiles.slice(0,3).map(p=>p.id),doc.profiles.map(p=>p.id));
 assert.equal(result.profiles.length,defaults.length+1);
 for(const p of defaults)assert.deepEqual(result.profiles.find(x=>x.id===p.id),p);
 assert.deepEqual(restoreBuiltins(result,'all'),result);
});
test('只补回指定词库，不额外补齐其它内置词库',()=>{
 const result=restoreBuiltins({profiles:[custom]},'full');
 assert.deepEqual(result.profiles.map(p=>p.id),['my-book','full']);assert.deepEqual(result.profiles[0],custom);
 assert.throws(()=>restoreBuiltins({profiles:[custom]},custom.id),/不是内置词库/);
});
test('恢复后超过词库容量时拒绝整次操作，不删自建词库腾位',()=>{
 const doc={profiles:Array.from({length:20},(_,i)=>({...structuredClone(custom),id:'own-'+i}))};const before=structuredClone(doc);
 assert.throws(()=>restoreBuiltins(doc,'all'),/20 本/);assert.deepEqual(doc,before);
});
test('恢复后超过记录容量时拒绝整次操作，不截断已有词条',()=>{
 const doc={profiles:[{...custom,relations:[],disabledWords:[],entries:Array.from({length:10000},(_,i)=>({id:String(i),phrase:'自用词'+i,code:'x',priority:1,enabled:true}))}]};const before=structuredClone(doc);
 assert.throws(()=>restoreBuiltins(doc,'all'),/10,000 条/);assert.deepEqual(doc,before);
});
