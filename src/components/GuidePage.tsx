import {useEffect,useRef,useState} from 'react';
import {formats,type Format,type Profile} from '@/lib/lexicon';
import {category} from '@/lib/grid-edit';
import {inputSchemes,type InputScheme} from '@/lib/input-schemes';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from './ui/dialog';
import {Button} from './ui/button';
const advice={
 pinyin:{title:'全拼：留一条全码，再给常用词配短码',samples:[['全拼','kaixin'],['首字母','kx'],['自设混合码','kxin']],text:'例如「开心」：把 kaixin 和 kx 分别登记为两条输入码。如果 kx 也用于「开学」「可惜」，可以改用 kxin（k＋xin）。这些短码需要主动添加。'},
 double:{title:'双拼：按自己的键位方案设码',samples:[['小鹤 · 开心','kdxb'],['小鹤 · 你好','nihc']],text:'小鹤的「开心」是 kd＋xb，换方案时请按对应键位核对。常用词可以另加好记的快捷码。'},
 wubi:{title:'五笔：先确定版本，再查全码和简码',samples:[['五笔 86 · 好','vbg']],text:'86、98、新世纪的码表有差别。按所用版本核对后，可以将简码和原码分别登记。此模板接受一至四个 a–y 字母，扩展码可选自定义。'},
 custom:{title:'自定义：给常用短语约定好记的缩写',samples:[['会议记录','mtg'],['收到，谢谢！','sdxx']],text:'把最短的缩写留给高频短语。容易和日常输入撞码时，增加一两个有含义的字母。大小写、空格或符号能否带到键盘，取决于目标格式。'}
};
const targets:Record<Format,[string,string]>={
 sogou:['电脑搜狗：缩写和候选位一起设','同一个码下，把最常用的词设为 1，其余设为 2、3……。本工具写入 1–9 的目标位置，同位顺延，超过 9 的项不导出。'],
 qq:['电脑 QQ 拼音：比较同一个码下的词','不同输入码都可以有自己的第 1 位。同码时，常用词设 1、备选词设 2 或 3。本工具写入 1–9，同位顺延，超过 9 的项不导出。'],
 microsoft:['微软拼音：怎样设候选位','同码时把常用词设为 1，次常用的设为 2 或 3。想让出首位可以从 2 开始。本工具写入 1–9 的目标位置；同位顺延，超过 9 不导出。'],
 apple:['苹果文本替换：每个快捷码选一个结果','同一个快捷码只导出优先级数值最小的一条。若数值相同，取词库原序靠前的一条。'],
 gboard:['Gboard：用快捷码区分常用词','例如开心用 kxin、开学用 kxue。个人字典不写入本工具的优先级，无法指定实际候选名次；留空快捷码可以保存为普通个人词条。'],
 mobile:['手机搜狗：常用语文件不指定候选位','本工具按优先级排列 CSV 的行，文件没有候选位置字段。要稳定区分常用语，可以分配不同的快捷码。'],
 iflytek:['手机讯飞：用户词文件只带词语','同一词语只导出一次，文件不保存输入码或优先级。其它目标所需的快捷码仍可保留在词库里。']
};
export function GuidePage({create,initial,target,profiles=[],activeId,busy,back,save,hidden=false}:{hidden?:boolean;create:boolean;initial:InputScheme;target:Format;profiles?:Profile[];activeId?:string;busy:boolean;back:()=>void;save:(name:string,s:InputScheme,cloneSourceId?:string)=>Promise<void>}){
 const [s,setS]=useState(initial),[f,setF]=useState(target),[mode,setMode]=useState<'blank'|'clone'>('blank');
 const defaultSrc=profiles.find(p=>p.id===activeId)?.id||profiles[0]?.id||'';
 const [cloneId,setCloneId]=useState(defaultSrc);
 const [name,setName]=useState(''),[error,setError]=useState('');
 const first=useRef<HTMLInputElement>(null),title=useRef<HTMLHeadingElement>(null),trigger=useRef(document.activeElement instanceof HTMLElement?document.activeElement:null);
 useEffect(()=>{if(!create)title.current?.focus();},[create]);
 function suggestCloneName(srcId:string){
  const src=profiles.find(p=>p.id===srcId);
  if(!src)return '';
  const base=(src.name+'（副本）').slice(0,40);
  const existing=new Set(profiles.map(p=>p.name));
  if(!existing.has(base))return base;
  for(let i=2;i<50;i++){const cand=(src.name+`（副本 ${i}）`).slice(0,40);if(!existing.has(cand))return cand;}
  return base;
 }
 function switchMode(next:'blank'|'clone'){
  setMode(next);setError('');
  if(next==='clone'){
   const id=cloneId||defaultSrc;
   setCloneId(id);
   if(!name.trim())setName(suggestCloneName(id));
  }
 }
 const a=advice[s];
 const targetField=<label>查看输入法技巧<select value={f} disabled={busy} onChange={e=>setF(e.target.value as Format)}>{Object.entries(formats).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>;
 const tips=<div className="flow-template-tips" aria-live="polite"><section><h2>{a.title}</h2><div className="gi-examples">{a.samples.map(([label,code])=><span key={code}>{label} <code>{code}</code></span>)}</div><p>{a.text}</p></section></div>;
 const form=<form className={create?'library-create-form':undefined} onSubmit={e=>{e.preventDefault();if(create&&!busy){if(!name.trim()){setError('请填写词库名称。');return;}void save(name.trim(),s,mode==='clone'?cloneId:undefined).catch(e=>setError(e.message));}}} onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229))e.preventDefault();}}>
 {create&&profiles.length>0&&<div className="create-mode-grid" role="tablist" aria-label="新建方式">
  <button type="button" role="tab" aria-selected={mode==='blank'} className={'create-mode-card'+(mode==='blank'?' is-active':'')} disabled={busy} onClick={()=>switchMode('blank')}><b>空白词库</b><span>从零开始录入词条</span></button>
  <button type="button" role="tab" aria-selected={mode==='clone'} className={'create-mode-card'+(mode==='clone'?' is-active':'')} disabled={busy} onClick={()=>switchMode('clone')}><b>克隆已有词库</b><span>完整复制为独立新库</span></button>
 </div>}
 {create&&mode==='clone'?<>
  <div className="gi-guide-fields"><label>克隆来源词库<select aria-label="克隆来源词库" value={cloneId} disabled={busy} onChange={e=>{const nextId=e.target.value;setCloneId(nextId);setName(suggestCloneName(nextId));setError('');}}>{profiles.map(pr=><option key={pr.id} value={pr.id}>{pr.name}（{inputSchemes[category(pr)].label} · {new Set(pr.entries.map(e=>e.phrase)).size} 词）</option>)}</select></label></div>
  <p className="flow-template-summary">完整复制词条、编码、关联标记与屏蔽项为独立新词库，与原库互不影响。</p>
 </>:<>
  <fieldset disabled={busy}><legend>编码类型</legend><div className="gi-choices">{Object.entries(inputSchemes).map(([k,v])=><label key={k}><input type="radio" name="scheme" value={k} checked={k===s} onChange={()=>setS(k as InputScheme)}/>{v.label}</label>)}</div><p className="flow-template-summary">{inputSchemes[s].summary}。</p></fieldset>
  {create?<details className="flow-guide-details"><summary>查看{inputSchemes[s].label}编码技巧</summary>{tips}</details>:tips}
 </>}
 {create&&<div className="gi-guide-fields"><label>新词库名称<input ref={first} required disabled={busy} value={name} maxLength={40} placeholder="如：我的常用短语" onChange={e=>{setName(e.target.value);setError('');}}/></label></div>}
 {!create&&<section><div className="gi-guide-fields">{targetField}</div><h2>{targets[f][0]}</h2><p>{targets[f][1]}</p><p className="gi-dim">导出采用词库里已有的编码，不会自动转换成另一种编码方案。</p></section>}
 {error&&<p role="alert" className="gi-error">{error}</p>}{create&&<DialogFooter className="library-create-footer"><Button type="button" variant="outline" disabled={busy} onClick={back}>取消</Button><Button type="submit" disabled={busy}>{busy?'正在创建…':mode==='clone'?'克隆并打开':'创建词库'}</Button></DialogFooter>}</form>;
 if(create)return <Dialog open onOpenChange={open=>{if(!open&&!busy)back();}}><DialogContent className="flow-dialog flow-create" onOpenAutoFocus={e=>{e.preventDefault();first.current?.focus();}} onCloseAutoFocus={e=>{e.preventDefault();if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});}}><DialogHeader><DialogTitle>新建词库</DialogTitle><DialogDescription>新建空白词库，或基于已有词库克隆独立副本。</DialogDescription></DialogHeader>{form}</DialogContent></Dialog>;
 return <main className="gi-guide flow-guide" hidden={hidden}><div className="gi-guide-title"><h1 tabIndex={-1} ref={title}>输入码与优先级技巧</h1><button className="gi-quiet" disabled={busy} onClick={back}>返回词表</button></div>{form}</main>;
}
