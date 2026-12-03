import {useEffect,useState} from 'react';
import {RotateCcw,Undo2} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from './ui/dialog';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {type Profile} from '@/lib/lexicon';
import {category} from '@/lib/grid-edit';
import {inputSchemes,type InputScheme} from '@/lib/input-schemes';
import {ProfileList} from './ProfileList';

type P={profiles:Profile[];p:Profile;busy:boolean;close:()=>void;select:(p:Profile)=>void;rename:(id:string,name:string)=>Promise<void>;saveDescription:(id:string,description:string)=>Promise<void>;remove:(id:string)=>void;move:(id:string,target:string,after:boolean)=>void;template:(profileId:string,s:InputScheme)=>Promise<void>;restore:(scope:string)=>void;canUndoRestore:boolean;undoRestore:()=>Promise<void>;initialTab?:'list'|'template'};

const schemeAdvice:Record<InputScheme,{title:string;samples:[string,string][];text:string}>={
 pinyin:{title:'全拼：留一条全码，再给常用词配短码',samples:[['全拼','kaixin'],['首字母','kx'],['混合码','kxin']],text:'例如「开心」：把 kaixin 和 kx 分别登记为两条输入码；撞码时可改用 kxin。'},
 double:{title:'双拼：按自己的键位方案设码',samples:[['小鹤 · 开心','kdxb'],['小鹤 · 你好','nihc']],text:'换双拼方案时请按对应键位核对，常用词可另加好记的快捷码。'},
 wubi:{title:'五笔：先确定版本，再查全码和简码',samples:[['五笔 86 · 好','vbg']],text:'此类型接受 1–4 个 a–y 字母；若需扩展编码可切换为「自定义」。'},
 custom:{title:'自定义：给常用短语约定好记的缩写',samples:[['会议记录','mtg'],['收到，谢谢！','sdxx']],text:'支持大小写、空格与符号，具体能否带到键盘取决于目标输入法格式。'}
};

export function LibraryPanel(p:P){
 const [tab,selectTab]=useState<'list'|'template'>(p.initialTab||'list');
 useEffect(()=>{if(p.initialTab)selectTab(p.initialTab);},[p.initialTab]);
 const [name,setName]=useState(p.p.name);
 const [desc,setDesc]=useState(p.p.description);
 const [targetId,setTargetId]=useState(p.p.id);
 const targetProfile=p.profiles.find(item=>item.id===targetId)||p.p;
 const currentScheme=category(targetProfile);
 const [template,setTemplate]=useState<InputScheme>(currentScheme);
 const [error,report]=useState('');

 useEffect(()=>{
  if(!p.profiles.some(item=>item.id===targetId)){
   setTargetId(p.p.id);
   setTemplate(category(p.p));
  }
 },[p.profiles,p.p,targetId]);

 useEffect(()=>{
  setTemplate(category(targetProfile));
  report('');
 },[targetProfile.id,targetProfile.inputScheme]);

 const tip=schemeAdvice[template];
 const dirty=template!==currentScheme;

 async function run(fn:()=>Promise<void>){report('');try{await fn();}catch(e){report(e instanceof Error?e.message:'未能保存修改。');}}

 return <Dialog open onOpenChange={v=>{if(!v&&!p.busy)p.close();}}><DialogContent className="pw-management pw-mgmt-shell-dlg"><DialogHeader><DialogTitle>词库管理</DialogTitle><DialogDescription>当前词库：{p.p.name}</DialogDescription></DialogHeader>
 <div className="pw-mgmt-shell">
  <nav className="pw-mgmt-nav" aria-label="词库管理分区">
   <button type="button" className={tab==='list'?'is-active':undefined} aria-current={tab==='list'?'page':undefined} onClick={()=>{selectTab('list');report('');}}>词库列表</button>
   <button type="button" className={tab==='template'?'is-active':undefined} aria-current={tab==='template'?'page':undefined} onClick={()=>{selectTab('template');report('');}}>编码类型</button>
   <div className="pw-mgmt-nav-spacer"/>
   {p.canUndoRestore&&<button type="button" className="pw-mgmt-undo-btn" disabled={p.busy} onClick={()=>void run(p.undoRestore)}><Undo2 size={13}/><span>撤销上次恢复</span></button>}
   <button type="button" className="pw-mgmt-restore-btn" disabled={p.busy} onClick={()=>p.restore('all')}><RotateCcw size={14}/><span>恢复内置词库</span></button>
  </nav>
  <div className="pw-mgmt-stage">
   {tab==='list'?<div className="pw-mgmt-pane">
    <form className="pw-mgmt-rename" onSubmit={e=>{e.preventDefault();void run(()=>p.rename(p.p.id,name));}}>
     <label htmlFor="mgmt-cur-name">当前名称</label>
     <input id="mgmt-cur-name" aria-label="当前词库名称" maxLength={40} value={name} disabled={p.busy} onChange={e=>setName(e.target.value)}/>
     <button type="submit" disabled={p.busy||!name.trim()||name.trim()===p.p.name}>保存</button>
    </form>
    <form className="pw-mgmt-rename pw-mgmt-desc" onSubmit={e=>{e.preventDefault();void run(()=>p.saveDescription(p.p.id,desc));}}>
     <label htmlFor="mgmt-cur-desc">词库简介</label>
     <input id="mgmt-cur-desc" aria-label="当前词库简介" maxLength={120} placeholder="可选，备注用途或来源" value={desc} disabled={p.busy} onChange={e=>setDesc(e.target.value)}/>
     <button type="submit" disabled={p.busy||desc.trim()===p.p.description.trim()}>保存</button>
    </form>
    <div className="pw-mgmt-subhead"><span>按住左侧六点拖动排序</span><span>共 {p.profiles.length} / 20 本</span></div>
    <ProfileList profiles={p.profiles} active={p.p.id} disabled={p.busy} onSelect={p.select} onMove={p.move} onDelete={p.remove} onRename={async(id,n)=>{await p.rename(id,n);if(id===p.p.id)setName(n);}}/>
   </div>:<div className="pw-mgmt-pane pw-mgmt-tpl-pane">
    <div className="pw-tpl-target-row">
     <span className="pw-tpl-target-label">目标词库</span>
     <Select value={targetProfile.id} disabled={p.busy} onValueChange={id=>{setTargetId(id);const next=p.profiles.find(item=>item.id===id);if(next)setTemplate(category(next));report('');}}>
      <SelectTrigger className="pw-tpl-select-trigger" aria-label="选择要调整编码类型的词库"><SelectValue/></SelectTrigger>
      <SelectContent position="popper" side="bottom" align="start" sideOffset={4} className="pw-tpl-select-content">
       {p.profiles.map(item=><SelectItem key={item.id} value={item.id}>{item.name}（{inputSchemes[category(item)].label}{item.id===p.p.id?' · 当前':''}）</SelectItem>)}
      </SelectContent>
     </Select>
    </div>
    <div className="pw-tpl-grid" role="radiogroup" aria-label="编码类型">{(Object.entries(inputSchemes) as [InputScheme,(typeof inputSchemes)[InputScheme]][]).map(([k,v])=><button key={k} type="button" role="radio" aria-checked={template===k} className={'pw-tpl-card'+(template===k?' is-active':'')} disabled={p.busy} onClick={()=>setTemplate(k)}><b>{v.label}</b><span>{v.summary}</span></button>)}</div>
    <div className="pw-tpl-guide" aria-live="polite">
     <div className="pw-tpl-guide-head"><strong>{tip.title}</strong><div className="pw-tpl-samples">{tip.samples.map(([lbl,code])=><span key={code}>{lbl} <code>{code}</code></span>)}</div></div>
     <p>{tip.text}</p>
    </div>
    <div className="pw-mgmt-tpl-foot"><span className="pw-tpl-foot-note">{dirty?`将把「${targetProfile.name}」改为「${inputSchemes[template].label}」`:'可直接在上方切换任意词库'}</span><button type="button" className="pw-primary" disabled={p.busy||!dirty} onClick={()=>void run(()=>p.template(targetProfile.id,template))}>保存编码类型</button></div>
   </div>}
   {error&&<p className="pw-error" role="alert">{error}</p>}
  </div>
 </div></DialogContent></Dialog>;
}
