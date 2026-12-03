import {entrySchema,parseBackup,relationKey,type Entry,type Format,type Profile,type Relation,type ShieldItem} from './lexicon';
import {type InputScheme} from './input-schemes';
import {mergeGboard,parseGboardText,readGboardBytes} from './gboard';
import {normalizeShieldItems} from './shields';
import {relationsForEntries,withEntries} from './relations';

export type Incoming={
 label:string;
 target:Format;
 entries:Entry[];
 duplicates:number;
 inputScheme?:InputScheme;
 description?:string;
 disabledWords?:string[];
 relations?:Relation[];
 shields?:Record<string,ShieldItem[]>;
 backupProfiles?:Profile[];
};

const max=8*1024*1024;

export function profileToIncoming(profile:Profile,backupProfiles?:Profile[]):Incoming{
 const entries=profile.entries.map(e=>({...e,id:crypto.randomUUID()}));
 const relations=profile.relations?.map(r=>({...r,id:crypto.randomUUID(),phrases:[...r.phrases]}));
 const shields=profile.shields?Object.fromEntries(Object.entries(profile.shields).map(([k,v])=>[k,normalizeShieldItems(v)])):undefined;
 return {
  label:`JSON 备份 · ${profile.name}`,
  target:profile.format,
  entries,
  duplicates:0,
  inputScheme:profile.inputScheme,
  description:profile.description,
  disabledWords:profile.disabledWords?[...profile.disabledWords]:undefined,
  relations,
  shields,
  backupProfiles
 };
}

export function mergeIncomingProfile(target:Profile,data:Incoming):{profile:Profile;added:number;updated:number;duplicates:number;mergedShields:number;mergedRelations:number}{
 const result=mergeGboard(target,data.entries);
 const mergedEntries=result.entries;
 const validWords=new Set(mergedEntries.map(e=>e.phrase));
 const existingWords=new Set(target.entries.map(e=>e.phrase));

 // Carry disabled status only for newly added words so existing enabled words stay untouched
 let disabledWords=target.disabledWords?[...target.disabledWords]:undefined;
 if(data.disabledWords?.length){
  const set=new Set(disabledWords||[]);
  for(const w of data.disabledWords){
   if(validWords.has(w)&&!existingWords.has(w))set.add(w);
  }
  disabledWords=set.size?[...set]:undefined;
 }

 // Merge shields cleanly
 let mergedShields=0;
 let shields:Record<string,ShieldItem[]>|undefined=target.shields?{...target.shields}:undefined;
 if(data.shields&&Object.keys(data.shields).length){
  const map:Record<string,ShieldItem[]>={...(shields||{})};
  for(const [w,list] of Object.entries(data.shields)){
   if(!validWords.has(w))continue;
   const prev=map[w]||[];
   const combined=normalizeShieldItems([...prev,...list]);
   if(combined.length>prev.length)mergedShields+=combined.length-prev.length;
   if(combined.length)map[w]=combined;
  }
  shields=Object.keys(map).length?map:undefined;
 }

 // Merge relations cleanly without duplicate keys or IDs
 let mergedRelations=0;
 let relations=target.relations?[...target.relations]:undefined;
 if(data.relations?.length){
  const cur=relations||[];
  const keys=new Set(cur.map(relationKey));
  const ids=new Set(cur.map(r=>r.id));
  const incomingRels=relationsForEntries(data.relations,mergedEntries)||[];
  const extra:Relation[]=[];
  for(const r of incomingRels){
   const k=relationKey(r);
   if(keys.has(k))continue;
   keys.add(k);
   const id=ids.has(r.id)?crypto.randomUUID():r.id;
   ids.add(id);
   extra.push({...r,id});
  }
  if(extra.length){
   mergedRelations=extra.length;
   relations=[...cur,...extra];
  }
 }

 const {disabledWords:_dw,relations:_rel,shields:_sh,...base}=target;
 const assembled:Profile={
  ...base,
  entries:mergedEntries,
  ...(disabledWords?{disabledWords}:{}),
  ...(relations?{relations}:{}),
  ...(shields?{shields}:{})
 };
 return {profile:withEntries(assembled,mergedEntries),added:result.added,updated:result.updated,duplicates:result.duplicates,mergedShields,mergedRelations};
}

export function readIncomingText(raw:string):Incoming {
 if(new TextEncoder().encode(raw).length>max)throw new Error('文件超过 8 MB，请拆分后导入。');
 const stripped=raw.replace(/^\uFEFF/,'');
 const trimmed=stripped.trim();
 if(trimmed.startsWith('{')){
  let parsedJson:unknown;
  try{parsedJson=JSON.parse(trimmed);}catch{throw new Error('JSON 文件格式有误，无法解析。');}
  let doc;
  try{doc=parseBackup(parsedJson);}catch(e){throw new Error(e instanceof Error?e.message:'不是有效的词库 JSON 备份文件。');}
  if(!doc.profiles.length)throw new Error('JSON 备份中没有可导入的词库。');
  return profileToIncoming(doc.profiles[0],doc.profiles);
 }
 const lines=stripped.split(/\r\n|\n|\r/),first=lines.find(l=>l.trim())||'';
 if(first.startsWith('# Gboard Dictionary version:')){const r=parseGboardText(lines.slice(lines.indexOf(first)).join('\n'));return {label:'Gboard 个人字典',target:'gboard',entries:r.entries,duplicates:r.duplicates};}
 if(!first)throw new Error('文件中没有词条。');
 const body=lines.map((line,i)=>({line,i})).filter(({line})=>line.trim()&&(line.includes('\t')||!/^(?:[;#]|\[.*\]$)/.test(line.trim())));
 const row=body[0]?.line||'',fmt=row.includes('\t')?'tsv':/^.+?,\d+=/.test(row)?'sogou':/^.+?=\d+,/.test(row)?'qq':/[;\uFF1B]/.test(row)?'semi':null;
 if(!fmt)throw new Error('未认出词库格式。可选 JSON 备份、Gboard 个人字典、电脑搜狗 TXT、QQ 自定义短语 INI，或用 Tab / 分号分隔输入码和词条。');
 const seen=new Set<string>(),entries:Entry[]=[];let duplicates=0;
 for(const {line,i} of body){
  let code='',phrase='',rank='1';
  if(fmt==='tsv'||fmt==='semi'){const cols=fmt==='tsv'?line.split('\t'):line.split(/[;\uFF1B]/);if(i===body[0].i&&['输入码','快捷码','code','shortcut'].includes(cols[0].trim().toLowerCase())&&['词条','词语','短语','phrase','word'].includes((cols[1]||'').trim().toLowerCase()))continue;
   if(cols.length<2||cols.length>3)throw new Error('第 '+(i+1)+' 行：用 '+(fmt==='tsv'?'Tab':'分号')+' 分隔「输入码、词条、优先级」，优先级可省略。');
   [code,phrase]=[cols[0].trim(),cols[1]];rank=cols[2]?.trim()||'1';
  }else{const result=(fmt==='sogou'?/^([^,=]+),(\d+)=(.+)$/:/^([^=]+)=(\d+),(.+)$/).exec(line);if(!result)throw new Error('第 '+(i+1)+' 行与文件开头的短语格式不一致。');[,code,rank,phrase]=result;}
  phrase=phrase.trim();if(!/^\d+$/.test(rank)||+rank<1||+rank>99)throw new Error('第 '+(i+1)+' 行：优先级需为 1–99 的整数。');
  const item=entrySchema.safeParse({id:crypto.randomUUID(),code,phrase,priority:Number(rank),enabled:true});
  if(!item.success)throw new Error('第 '+(i+1)+' 行：请检查词条是否为空、过长或含控制字符。');
  const k=JSON.stringify([code,phrase]);if(seen.has(k)){duplicates++;continue;}seen.add(k);entries.push(item.data);
  if(entries.length>10000)throw new Error('本次文件超过 10,000 条输入记录，请拆分后导入。');
 }
 if(!entries.length)throw new Error('文件中没有可导入的词条。');
 return {entries,duplicates,label:fmt==='tsv'?'Tab 分隔文本':fmt==='semi'?'分号分隔文本':fmt==='qq'?'QQ 自定义短语':'搜狗自定义短语',target:fmt==='qq'?'qq':'sogou'};
}
export async function readIncoming(file:File):Promise<Incoming>{
 if(file.size>max)throw new Error('文件超过 8 MB，请拆分后导入。');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.zip$/i.test(file.name)||bytes[0]===0x50&&bytes[1]===0x4b){
  try{const r=readGboardBytes(bytes,file.name);return {entries:r.entries,duplicates:r.duplicates,label:'Gboard 个人字典',target:'gboard'};}
  catch(e){if(e instanceof Error&&e.message.includes('未找到 dictionary.txt'))throw new Error('这个 ZIP 不是 Gboard 个人字典。搜狗或 QQ 的导出包请先解压，再选择短语 TXT 或 INI。');throw e;}
 }
 let value:string;try{const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':'utf-8';value=new TextDecoder(encoding,{fatal:true}).decode(bytes);}catch{throw new Error('无法读取文本编码，请将词库另存为 UTF-8 后再试。');}
 return readIncomingText(value);
}
