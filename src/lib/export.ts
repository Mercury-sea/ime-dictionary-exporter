import { zipSync, strToU8 } from 'fflate';
import { Entry, Profile, Format, formats, ordered, backupDocument } from './lexicon';
import ms from './ms-header.json';
import {pausedWords} from './word-status';
import { withEntries } from './relations';
import {gboardArchive,type GboardOptions} from './gboard';
import {category} from './grid-edit';
import {exportRestriction} from './export-policy';
import {buildShieldListText,wordShieldItems,wordShields} from './shields';
export type Excluded={entry:Entry;reason:string};
export type ShieldPromotion={phrase:string;code:string;fromPriority:number;toPriority:number;shieldCount:number};
export type ExportPlan={entries:Entry[];excluded:Excluded[];notes:string[];promotions:ShieldPromotion[];demotions:Entry[];shieldListText:string};
export const guides:Record<Format,string>={
 sogou:'电脑搜狗：属性设置 → 高级 → 自定义短语设置 → 直接编辑配置文件。将导出的 TXT 内容复制进去，保存后退出设置。',
 qq:'电脑 QQ 拼音：属性设置 → 词库 → 自定义短语 → 设置 → 导入，选择 INI 文件，再点应用。',
 microsoft:'Windows 10 / 11 微软拼音：设置 → 词库和自学习 → 添加或编辑自定义短语 → 导入，选择 DAT 文件。已收到微软拼音导入成功的使用反馈。',
 apple:'macOS：系统设置 → 键盘 → 文字输入 → 文本替换（或自定义短语），将 PLIST 拖入列表。可使用同一 Apple ID 的 iCloud 同步到手机；请先在 Mac 完成导入。',
 mobile:'手机搜狗：键盘菜单 → 常用语 → 批量导入 → 专业导入 → 选择文件导入 → 本地上传 CSV。每份最多 500 条，较大的词库会自动分包。原包注明部分生僻字不能批量导入，已另列为手动添加清单。',
 iflytek:'手机讯飞：设置 → 词库 → 用户词 → 导入，选择 user_dict.txt。原格式只保存词条与类型，不保存自定义输入码或候选排名。',
 gboard:'Android Gboard：设置 → 字典（或词典）→ 个人字典 → 选择语言 → 右上角 ⋮ → 导入。选择本工具下载的 PersonalDictionary.zip，无需解压。菜单名称可能随版本变化。此入口不适用于 iOS。'
};
export const exportSteps:Record<Format,string[]>={
 microsoft:[
  '解压下载的 ZIP 压缩包。',
  '打开 Windows 设置 → 时间和语言 → 微软拼音 → 词库和自学习 → 添加或编辑自定义短语 → 导入 .dat 文件。'
 ],
 sogou:[
  '解压下载的 ZIP 压缩包。',
  '电脑搜狗：属性设置 → 高级 → 自定义短语设置 → 直接编辑配置文件，复制粘贴 .txt 内容并保存。',
  '（可选）打字时鼠标悬停在旧候选词上点「删除该词」可手动压低或移除。'
 ],
 qq:[
  '解压下载的 ZIP 压缩包。',
  '电脑 QQ 拼音：属性设置 → 词库 → 自定义短语 → 设置 → 导入，选择 .ini 文件并点应用。'
 ],
 apple:[
  '解压下载的 ZIP 压缩包。',
  'macOS 系统设置 → 键盘 → 文字输入 → 文本替换（或自定义短语），将 .plist 拖入列表。',
  '登录同一 Apple ID 并开启 iCloud 后，可自动同步到 iPhone / iPad。'
 ],
 gboard:[
  '直接下载 PersonalDictionary.zip，无需解压。',
  '手机 Gboard 设置 → 字典 → 个人字典 → 选择语言 → 右上角 ⋮ → 导入（不适用于 iOS）。',
  '打字遇到屏蔽词时，可长按该候选词拖到垃圾桶移除建议。'
 ],
 mobile:[
  '解压下载的 ZIP 压缩包。',
  '手机搜狗：键盘菜单 → 常用语 → 批量导入 → 专业导入 → 选择文件导入 → 上传 .csv。'
 ],
 iflytek:[
  '解压下载的 ZIP 压缩包。',
  '手机讯飞：设置 → 词库 → 用户词 → 导入，选择 user_dict.txt。',
  '打字遇到旧词时，可长按候选词选择「删除该词」或「不再推荐」。'
 ]
};
export function defaultDemotePriority(format:Format):number|null{
 return format==='microsoft'?9:null;
}
export function planExport(profile:Profile,format:Format,demotePriority?:number|null):ExportPlan {
 const entries:Entry[]=[],excluded:Excluded[]=[],notes:string[]=[],promotions:ShieldPromotion[]=[]; const used=new Map<string,number>(); const phrases=new Set<string>();
 const paused=pausedWords(profile),enabledEntries=profile.entries.filter(e=>e.enabled&&!paused.has(e.phrase));
 const hasAnyShield=!!profile.shields&&Object.keys(profile.shields).length>0;
 const supportsDemotion=['sogou','qq','microsoft'].includes(format);
 const source=hasAnyShield&&!supportsDemotion?[...enabledEntries].sort((a,b)=>{
  const sa=wordShields(profile,a.phrase).length>0?0:1;
  const sb=wordShields(profile,b.phrase).length>0?0:1;
  if(sa!==sb)return sa-sb;
  return a.priority-b.priority;
 }):ordered(enabledEntries);
 const restriction=exportRestriction(category(profile),format);
 if(restriction)return {entries:[],excluded:source.map(entry=>({entry,reason:restriction})),notes:[restriction],promotions:[],demotions:[],shieldListText:''};
 for(const e of source){
  let reason='';
  if(format==='iflytek') {
   if(!(/^[\p{Script=Han}]{1,16}$/u.test(e.phrase)||/^[a-zA-Z]{1,32}$/.test(e.phrase))) reason='讯飞原格式要求纯中文（最多 16 字）或纯英文（最多 32 字）';
   else if(phrases.has(e.phrase))reason='相同词条已导出（讯飞不区分输入码）';
  } else if(format==='gboard'){
   // Gboard 支持无快捷码词条；优先级不能写入词性字段。
  } else if(!e.code)reason='缺少输入码';
  else if(format!=='apple'&&!/^[a-z]+$/.test(e.code))reason='此导出格式仅支持小写字母输入码；含分号等符号可选择 Gboard 或苹果文本替换';
  else if(format==='microsoft'&&(e.code.length>32||e.phrase.length>64))reason='超出微软短语兼容范围（输入码 32、词条 64 个 UTF-16 单元）';
  else if(format==='mobile'&&/[\u3400-\u4dbf]|[\u{20000}-\u{323af}]/u.test(e.phrase))reason='原词库注明的生僻字批量导入限制，建议手动添加';
  if(reason){excluded.push({entry:e,reason});continue;}
  if(format==='apple'&&used.has(e.code)){excluded.push({entry:e,reason:'同码只保留优先级最高的一条'});continue;}
  const shieldCount=wordShields(profile,e.phrase).length;
  let priority=e.priority;
  if(supportsDemotion) {
   priority=Math.max(priority,(used.get(e.code)||0)+1);
   if(priority>9){excluded.push({entry:e,reason:'同码候选位置超出 1–9，请调整优先级'});continue;}
  }
  if(shieldCount>0&&e.code&&!supportsDemotion){
   promotions.push({phrase:e.phrase,code:e.code,fromPriority:e.priority,toPriority:format==='gboard'?1:priority,shieldCount});
  }
  used.set(e.code,priority);phrases.add(e.phrase);entries.push({...e,priority});
 }
 if(format==='apple')notes.push('同一输入码只导出第一候选；相同优先级按词库中的先后顺序决定。');
 if(format==='mobile')notes.push('CSV 不含排名字段；按优先级排列文件中的词条，输入法可能自行调整候选顺序。');
 if(format==='iflytek')notes.push('仅导出词条，不带输入码和优先级；同词条只导出一次。');
 if(['sogou','qq','microsoft'].includes(format))notes.push('候选位置为 1–9；同码位置冲突时，后一条顺延。超过第 9 位的词条会列入未导出清单。');
 if(format==='gboard')notes.push('输入码作为快捷码，词条作为候选文字；空输入码作为普通个人词条。','Gboard 不保存候选优先级、启禁状态及关联标记；这里的排序无法保证在 Gboard 中保持一致。','下载的是可直接导入的 PersonalDictionary.zip；完整编辑数据请另在「设置 → 备份与恢复」下载 JSON。');
 if(profile.inputScheme==='double'||profile.inputScheme==='wubi')notes.push('使用当前已填写的编码，不自动转换全拼、双拼或五笔；导入后仍需使用匹配的键盘／快捷码。');
 const demotions:Entry[]=[];
 const activeDemote=supportsDemotion?(demotePriority===undefined?defaultDemotePriority(format):demotePriority):null;
 if(activeDemote!==null&&Number.isInteger(activeDemote)&&activeDemote>=1&&activeDemote<=9&&profile.shields&&Object.keys(profile.shields).length>0){
  const exportedPair=new Set(entries.map(e=>JSON.stringify([e.code,e.phrase])));
  const seenDemotion=new Set<string>();
  const codesByPhrase=new Map<string,string[]>();
  const phraseOrder:string[]=[];
  for(const e of entries){
   if(!codesByPhrase.has(e.phrase)){codesByPhrase.set(e.phrase,[]);phraseOrder.push(e.phrase);}
   if(e.code){const list=codesByPhrase.get(e.phrase)!;if(!list.includes(e.code))list.push(e.code);}
  }
  for(const phrase of phraseOrder){
   const specs=wordShieldItems(profile,phrase);
   if(!specs.length)continue;
   const entryCodes=codesByPhrase.get(phrase)||[];
   for(const spec of specs){
    const targetCodes=spec.codes&&spec.codes.length>0?spec.codes:entryCodes;
    for(const code of targetCodes){
     if(!code||!/^[a-z]+$/.test(code))continue;
     const slot=Math.max(activeDemote,(used.get(code)||0)+1);
     if(slot>9)continue;
     if(format==='microsoft'&&(code.length>32||spec.word.length>64))continue;
     const pairKey=JSON.stringify([code,spec.word]);
     if(exportedPair.has(pairKey)||seenDemotion.has(pairKey))continue;
     seenDemotion.add(pairKey);
     demotions.push({id:`shield:${code}:${spec.word}`,code,phrase:spec.word,priority:slot,enabled:true});
    }
   }
  }
 }
 const shieldListText=buildShieldListText(profile,entries);
 return {entries,excluded,notes,promotions,demotions,shieldListText};
}
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const csv=(s:string)=>'"'+s.replaceAll('"','""')+'"';
function utf16(s:string){const a=new Uint8Array(s.length*2);const v=new DataView(a.buffer);for(let i=0;i<s.length;i++)v.setUint16(i*2,s.charCodeAt(i),true);return a;}
export function windowsDat(entries:Entry[]):Uint8Array {
 const records=entries.map(e=>{const code=utf16(e.code+'\0'),phrase=utf16(e.phrase+'\0');const b=new Uint8Array(16+code.length+phrase.length);b.set(ms.entryHeader);if(e.msMetadata)b.set(e.msMetadata,12);const v=new DataView(b.buffer);v.setUint16(4,16+code.length,true);v.setUint8(6,e.priority);b.set(code,16);b.set(phrase,16+code.length);return b;});
 const start=64+entries.length*4,total=start+records.reduce((n,b)=>n+b.length,0);const b=new Uint8Array(total);b.set(ms.header);const v=new DataView(b.buffer);v.setUint32(20,start,true);v.setUint32(24,total,true);v.setUint32(28,entries.length,true);
 let offset=0;records.forEach((r,i)=>{v.setUint32(64+i*4,offset,true);b.set(r,start+offset);offset+=r.length;});return b;
}
export function nativeFiles(entries:Entry[],format:Format,gboardOptions:GboardOptions={}):Record<string,Uint8Array> {
 const line=(lines:string[])=>strToU8(lines.join('\r\n')+'\r\n');
 if(format==='gboard')return {'PersonalDictionary.zip':gboardArchive(entries,gboardOptions)};
 if(format==='microsoft')return {'微软拼音自定义短语.dat':windowsDat(entries)};
 if(format==='sogou')return {'搜狗自定义短语.txt':line(entries.map(e=>`${e.code},${e.priority}=${e.phrase}`))};
 if(format==='qq')return {'QQ自定义短语.ini':line(entries.map(e=>`${e.code}=${e.priority},${e.phrase}`))};
 if(format==='apple')return {'text_replacement.plist':strToU8('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><array>\n'+entries.map(e=>`<dict><key>phrase</key><string>${xml(e.phrase)}</string><key>shortcut</key><string>${xml(e.code)}</string></dict>`).join('\n')+'\n</array></plist>\n')};
 if(format==='mobile'){const files:Record<string,Uint8Array>={};for(let i=0;i<entries.length;i+=500)files[`搜狗常用语-${Math.floor(i/500)+1}.csv`]=line(['\ufeff输入码,替换文本',...entries.slice(i,i+500).map(e=>`${csv(e.code)},${csv(e.phrase)}`)]);return files;}
 return {'user_dict.txt':strToU8(`###注释部分，请勿修改###\n#此文本文件为讯飞输入法用户词库导出所生成\n#版本信息:30001004\n#词库容量:16384\n#词条个数:${entries.length}\n#文本编码方式:UTF-8\n###以下为正文内容###\n`+entries.map(e=>e.phrase+' 0').join('\n')+'\n')};
}
export function exportPackage(profile:Profile,format:Format,gboardOptions:GboardOptions={},demotePriority?:number|null) {
 const restriction=exportRestriction(category(profile),format);if(restriction)throw new Error(restriction);
 const plan=planExport(profile,format,demotePriority);if(!plan.entries.length)throw new Error('没有符合此格式要求的启用词条，请检查导出说明。');
 const fileEntries=['sogou','qq','microsoft'].includes(format)&&plan.demotions.length?[...plan.entries,...plan.demotions]:plan.entries;
 const files=nativeFiles(fileEntries,format,gboardOptions);
 if(format==='gboard')return files['PersonalDictionary.zip'];
 const demotionNote=plan.demotions.length?`\n已将 ${plan.demotions.length} 组屏蔽项优先级设为 ${plan.demotions[0].priority}，自定义词保留原优先级。`:'';
 files['导入说明.txt']=strToU8(`她的词库 · ${profile.name}\n目标：${formats[format]}\n生成时间：${new Date().toISOString()}\n已导出 ${plan.entries.length} 条，未导出 ${plan.excluded.length} 条。${demotionNote}\n\n${guides[format]}\n\n${plan.notes.join('\n')}\n\n建议先备份输入法中的原词库，再用少量词条试导入。不同版本的菜单和限制可能不同。\n本包不包含输入法软件，也不会自动安装。\n`);
 files['词库备份.json']=strToU8(JSON.stringify(backupDocument({profiles:[withEntries(profile,profile.entries)]}),null,2));
 if(plan.shieldListText)files['屏蔽清单.txt']=strToU8(plan.shieldListText);
 if(plan.excluded.length)files['未导出词条.csv']=strToU8('\ufeff输入码,词条,原因\r\n'+plan.excluded.map(x=>[x.entry.code,x.entry.phrase,x.reason].map(csv).join(',')).join('\r\n'));
 return zipSync(files,{level:6});
}
