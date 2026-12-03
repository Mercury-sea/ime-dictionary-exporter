import {useEffect,useRef,useState} from 'react';
import {FileUp} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from './ui/dialog';
import {Button} from './ui/button';
import {profileToIncoming,readIncoming,readIncomingText,type Incoming} from '@/lib/incoming';
type Props={current:string;names:string[];busy:boolean;canNew:boolean;close:()=>void;save:(data:Incoming,name:string,merge:boolean)=>Promise<void>;initialMode?:'file'|'text'};
export function IncomingLexicon(p:Props){
 const [mode,setMode]=useState<'file'|'text'>(p.initialMode||'file'),[text,setText]=useState(''),[data,setData]=useState<Incoming|null>(null),[selectedIdx,setSelectedIdx]=useState(0),[filename,setFilename]=useState(''),[name,setName]=useState(''),[merge,setMerge]=useState(false),[error,setError]=useState(''),[reading,setReading]=useState(false);const token=useRef(0);
 useEffect(()=>{if(p.initialMode)setMode(p.initialMode);},[p.initialMode]);
 const pending=p.busy||reading;
 function uniqueName(title:string){
  const base=title.slice(0,36)||'导入的词库';
  let next=base;
  for(let i=2;p.names.includes(next);i++)next=base+' '+i;
  return next;
 }
 function reset(){token.current++;setData(null);setSelectedIdx(0);setError('');setReading(false);setName('');setFilename('');}
 function prepare(d:Incoming,title:string){
  if(!d.entries.length&&!(d.backupProfiles&&d.backupProfiles.some(pr=>pr.entries.length>0)))throw new Error('文件中没有可导入的词条。');
  if(d.backupProfiles&&d.backupProfiles.length>0){
   const firstNonEmpty=d.backupProfiles.findIndex(pr=>pr.entries.length>0);
   const idx=firstNonEmpty>=0?firstNonEmpty:0;
   const chosen=profileToIncoming(d.backupProfiles[idx],d.backupProfiles);
   setSelectedIdx(idx);
   setData(chosen);
   setName(uniqueName(d.backupProfiles[idx].name||title));
   return;
  }
  setSelectedIdx(0);
  setData(d);
  setName(uniqueName(title));
 }
 function pickBackupProfile(idx:number){
  if(!data?.backupProfiles?.[idx])return;
  const target=data.backupProfiles[idx];
  setSelectedIdx(idx);
  setError('');
  setData(profileToIncoming(target,data.backupProfiles));
  setName(uniqueName(target.name));
 }
 async function file(f:File){reset();const t=token.current;setReading(true);setFilename(f.name);try{const d=await readIncoming(f);if(t===token.current)prepare(d,f.name.replace(/\.[^.]+$/,''));}catch(e){if(t===token.current)setError((e as Error).message);}finally{if(t===token.current)setReading(false);}}
 async function submit(){setError('');if(!data)return;if(!data.entries.length){setError('所选词库没有可导入的词条。');return;}if(!merge&&(!name.trim()||p.names.includes(name.trim()))){setError('请填写尚未使用的词库名称。');return;}try{await p.save(data,name.trim(),merge);}catch(e){setError((e as Error).message);}}
 const shieldCount=data?.shields?Object.values(data.shields).reduce((sum,list)=>sum+list.length,0):0;
 const relationCount=data?.relations?.length||0;
 const disabledCount=data?.disabledWords?.length||0;
 const extraMeta=[relationCount?`${relationCount} 组关联标记`:'',shieldCount?`${shieldCount} 项屏蔽词`:'',disabledCount?`${disabledCount} 条停用状态`:''].filter(Boolean);
 return <Dialog open onOpenChange={v=>{if(!v&&!p.busy)p.close();}}><DialogContent className="flow-dialog flow-import"><DialogHeader><DialogTitle>导入外部词库</DialogTitle><DialogDescription>先核对词条，再决定单独打开为新词库还是并入当前词库。</DialogDescription></DialogHeader>
 <div className="flow-tabs" aria-label="词库来源">{(['file','text'] as const).map(m=><button type="button" disabled={p.busy} aria-pressed={m===mode} key={m} onClick={()=>{if(m!==mode){reset();setMode(m);}}}>{m==='file'?'选择文件':'粘贴文本'}</button>)}</div>
 {mode==='file'?<div className="flow-file"><label><FileUp size={19}/><b>{filename||'选择词库文件'}</b><input type="file" aria-label="选择词库文件" accept=".json,.zip,.txt,.tsv,.ini" disabled={pending} onChange={e=>{const f=e.target.files?.[0];if(f)void file(f);e.target.value='';}}/></label><small>支持本工具导出的 JSON 备份、Gboard 个人字典 ZIP / TXT、电脑搜狗 TXT、QQ 短语 INI、Tab 或分号分隔文本。</small></div>:<div className="flow-paste"><label>词库文本<textarea autoFocus value={text} onChange={e=>{setText(e.target.value);reset();}} placeholder={'输入码;词条;优先级（支持 Tab 或中英文分号，优先级可不填），也可粘贴 JSON 备份'}/></label><button className="flow-outline" disabled={!text.trim()||pending} onClick={()=>{try{reset();prepare(readIncomingText(text),'导入的词库');}catch(e){setError((e as Error).message);}}}>预览词条</button></div>}
 {reading&&<p role="status">正在读取文件…</p>}{data&&<>
 {data.backupProfiles&&data.backupProfiles.length>1&&<label className="flow-field">选择备份中的词库（共 {data.backupProfiles.length} 本）<select aria-label="选择备份中的词库" value={selectedIdx} disabled={pending} onChange={e=>pickBackupProfile(Number(e.target.value))}>{data.backupProfiles.map((pr,i)=><option key={pr.id+'-'+i} value={i}>{pr.name}（{new Set(pr.entries.map(e=>e.phrase)).size} 个词条 · {pr.entries.length} 条编码）</option>)}</select></label>}
 <section className="flow-preview" aria-label="导入预览"><b>{data.label} · {new Set(data.entries.map(e=>e.phrase)).size} 个词条</b><small>{data.entries.length} 条输入记录{data.duplicates?' · 已合并 '+data.duplicates+' 条重复记录':''}</small>{extraMeta.length>0&&<small>含 {extraMeta.join(' · ')}（导入将一并保留）</small>}<ul>{data.entries.slice(0,3).map(e=><li key={e.id}><span>{e.phrase}</span><code>{e.code||'无输入码'}</code></li>)}</ul></section>
 <fieldset className="flow-dest"><legend>导入到哪里</legend><label><input type="radio" name="destination" checked={!merge} onChange={()=>setMerge(false)}/>单独打开为新词库</label><label><input type="radio" name="destination" checked={merge} onChange={()=>setMerge(true)}/>并入「{p.current}」</label></fieldset>
 {!merge&&<label className="flow-field">词库名称<input maxLength={40} value={name} onChange={e=>setName(e.target.value)}/></label>}{(!p.canNew&&!merge)&&<p role="status">已达到 20 本上限，可以并入当前词库。</p>}</>}
 {error&&<p role="alert" className="gi-error">{error}</p>}<DialogFooter><Button variant="outline" disabled={p.busy} onClick={p.close}>取消</Button><Button disabled={!data||!data.entries.length||pending||(!merge&&!p.canNew)} onClick={()=>void submit()}>{merge?'确认并入':'导入并打开'}</Button></DialogFooter></DialogContent></Dialog>;
}
