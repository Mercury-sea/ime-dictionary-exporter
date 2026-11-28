import {documentSchema,initialDocument,type Lexicon} from './lexicon';

export const builtIns=new Set(initialDocument().profiles.map(p=>p.id));
export function restoreBuiltins(current:Lexicon,scope:'all'|string):Lexicon{
 const originals=initialDocument().profiles.filter(p=>scope==='all'||p.id===scope);
 if(!originals.length)throw new Error('这本词库不是内置词库，不能恢复为默认内容。');
 const byId=new Map(originals.map(p=>[p.id,p]));
 const existing=new Set(current.profiles.map(p=>p.id));
 // Match immutable IDs, not editable names; preserve the user's shelf order.
 const profiles=current.profiles.map(p=>byId.get(p.id)||p);
 profiles.push(...originals.filter(p=>!existing.has(p.id)));
 if(profiles.length>20)throw new Error('补回内置词库后会超过 20 本，请先整理词库；当前数据未改动。');
 if(profiles.reduce((n,p)=>n+p.entries.length,0)>10000)throw new Error('恢复后会超过 10,000 条记录，请先整理词库；当前数据未改动。');
 return documentSchema.parse({...current,profiles});
}
