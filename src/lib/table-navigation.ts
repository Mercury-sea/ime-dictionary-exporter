import type {WordGroup} from './word-groups';
import type {Entry} from './lexicon';

export function sortWordRows(groups:WordGroup[],order:string):WordGroup[]{
 if(order==='original')return groups;
 const by=(a:Entry,b:Entry)=>!a.code&&!!b.code?1:!!a.code&&!b.code?-1:(order==='code-desc'?-1:1)*a.code.localeCompare(b.code,'en')||a.priority-b.priority;
 const first=new Map(groups.map(g=>[g,g.entries.reduce((a,b)=>by(a,b)<=0?a:b)]));
 return [...groups].sort((a,b)=>by(first.get(a)!,first.get(b)!));
}
// Include at most the one requested word; retain the active order and every actual filter match.
export function revealWord(ordered:WordGroup[],matches:WordGroup[],word?:string){
 if(!word)return {rows:matches,index:-1,outside:false};
 const existing=matches.findIndex(g=>g.phrase===word);
 if(existing!==-1)return {rows:matches,index:existing,outside:false};
 const accepted=new Set(matches.map(g=>g.phrase));
 const rows=ordered.filter(g=>g.phrase===word||accepted.has(g.phrase)),index=rows.findIndex(g=>g.phrase===word);
 return index===-1?{rows:matches,index:-1,outside:false}:{rows,index,outside:true};
}
