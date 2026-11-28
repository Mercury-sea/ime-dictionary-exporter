import type {Profile} from './lexicon';

// A private preview link opens an independent example; the normal books and their storage never change.
export function isRelationDemo(location:Pick<Location,'protocol'|'href'>|undefined=globalThis.location){
 if(!location||!['https:','http:'].includes(location.protocol))return false;
 try{return new URL(location.href).searchParams.get('example')==='relations';}catch{return false;}
}
export function relationExample():Profile{
 const pairs=[['晨光','chenguang'],['晨光','cg'],['清风','qingfeng'],['露水','lushui'],['朝阳','zhaoyang'],['细雨','xiyu'],['薄雾','bowu'],['云层','yunceng'],['微风','weifeng'],['远山','yuanshan'],['夜色','yese'],['曙光','shuguang'],['晨曦','chenxi'],['午后','wuhou'],['星空','xingkong'],['晚霞','wanxia']];
 return {id:'relation-demo',name:'晨间词集',description:'交互示例 · 点「晨光」旁的近义标记，或双击它的输入码。',inputScheme:'pinyin',format:'sogou',entries:pairs.map(([phrase,code],i)=>({id:'example-'+i,phrase,code,priority:i===1?2:1,enabled:true})),relations:[
  {id:'morning-light',kind:'related',phrases:['晨光','晨曦','曙光']},
  {id:'morning-tag',kind:'custom',label:'晨间',phrases:['晨光','朝阳','露水']},
  {id:'wind',kind:'related',phrases:['微风','清风']},{id:'quiet',kind:'custom',label:'夜间',phrases:['夜色']}
 ]};
}
