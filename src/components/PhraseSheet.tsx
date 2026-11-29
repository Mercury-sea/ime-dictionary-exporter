import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Plus,Trash2} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '@/components/ui/dialog';
import {type Profile,type Relation} from '@/lib/lexicon';
import {type CodeDraft} from '@/lib/word-groups';
import {savePhraseSheet} from '@/lib/phrase-sheet';
import {pausedWords} from '@/lib/word-status';
import {normalizeShieldList,parseShieldInput,sameCodePhrases,wordShields} from '@/lib/shields';
import {schemeFor,normalizeCode} from '@/lib/input-schemes';
import {WordRelationsEditor} from './WordRelationsEditor';
import {PriorityField} from './PriorityField';
type Props={profile:Profile;original?:string;expandShield?:boolean;busy:boolean;close:()=>void;save:(p:Profile,word:string)=>Promise<void>;remove:(original:string,el:HTMLElement)=>void;openExisting:(w:string)=>void};
const emptyCode=():CodeDraft=>({id:crypto.randomUUID(),code:'',priority:1,enabled:true});
export function PhraseSheet(p:Props){
 const fresh=p.original===undefined,[name,setName]=useState(p.original||''),[on,setOn]=useState(fresh||!pausedWords(p.profile).has(p.original!));
 const [codes,setCodes]=useState<CodeDraft[]>(()=>fresh?[emptyCode()]:p.profile.entries.filter(e=>e.phrase===p.original).map(({id,code,priority,enabled})=>({id,code,priority,enabled})));
 const [relations,setRelations]=useState<Relation[]>(p.profile.relations||[]),[anchor]=useState(()=>p.original||crypto.randomUUID());
 const [shields,setShields]=useState<string[]>(()=>fresh?[]:wordShields(p.profile,p.original!));
 const [shieldDraft,setShieldDraft]=useState(''),[shieldOpen,setShieldOpen]=useState(!!p.expandShield);
 const [error,report]=useState(''),[checked,setChecked]=useState(false),[pending,setPending]=useState<null|string>(null),[dirty,setDirty]=useState(false);
 const submitLock=useRef(false),leaving=useRef<()=>void>(()=>{}),first=useRef<HTMLInputElement>(null);
 const exists=!!name.trim()&&name.trim()!==p.original&&p.profile.entries.some(e=>e.phrase===name.trim());
 const duplicate=codes.some((e,i)=>codes.slice(0,i).some(o=>normalizeCode(o.code,p.profile.inputScheme)===normalizeCode(e.code,p.profile.inputScheme)));
 const peerWords=sameCodePhrases(p.profile,p.original??name.trim(),codes.map(c=>normalizeCode(c.code,p.profile.inputScheme)).filter(Boolean));
 function mark(){setDirty(true);report('');}
 function patch(id:string,val:Partial<CodeDraft>){mark();setCodes(s=>s.map(c=>c.id===id?{...c,...val}:c));}
 function addShieldItems(){
  const added=parseShieldInput(shieldDraft);
  if(!added.length)return;
  mark();
  setShields(prev=>normalizeShieldList([...prev,...added]));
  setShieldDraft('');
 }
 function leave(action:()=>void){if(p.busy||submitLock.current)return;if(!dirty){action();return;}leaving.current=action;setPending('leave');}
 useEffect(()=>{if(!dirty)return;const fn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
 async function submit(){
  if(submitLock.current||p.busy)return;
  submitLock.current=true;
  try{
   const finalShields=shieldDraft.trim()?normalizeShieldList([...shields,...parseShieldInput(shieldDraft)]):shields;
   const next=savePhraseSheet({...p.profile,relations:relations.map(r=>({...r,phrases:r.phrases.map(w=>w===anchor?name.trim():w)}))},p.original,name,codes,on,finalShields);
   await p.save(next,name.trim());
  }catch(e){report(e instanceof Error&&e.name!=='ZodError'?e.message:'请检查词条、输入码和关联标记。');}finally{submitLock.current=false;}
 }
 return <Dialog open onOpenChange={open=>{if(!open){if(pending)setPending(null);else leave(p.close);}}}><DialogContent className="pw-sheet pw-sheet-wide" onOpenAutoFocus={e=>{e.preventDefault();first.current?.focus();}}><DialogHeader><DialogTitle>{fresh?'新增词条':'编辑词条'}</DialogTitle><DialogDescription>{p.profile.name}</DialogDescription></DialogHeader>
 <form className="pw-sheet-form" onSubmit={e=>{e.preventDefault();void submit();}} onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229))e.preventDefault();}}>
  <div className="pw-sheet-split">
   <div className="pw-sheet-left">
    <div className="pw-pane-label">词条与属性</div>
    <div className="pw-name-line">
     <label className="pw-field-stack"><span>词条</span><input ref={first} aria-label="词条文字" maxLength={500} placeholder="输入词语或短语" value={name} onChange={e=>{mark();setName(e.target.value);setChecked(false);}} disabled={p.busy}/></label>
     {fresh&&<button type="button" className="pw-check-dup" disabled={!name.trim()||p.busy} onClick={()=>setChecked(true)}>查重</button>}
    </div>
    {exists?<p className="pw-message" role="status">当前词库已有「{name.trim()}」。 <button type="button" onClick={()=>{const open=()=>p.openExisting(name.trim());if(codes.length>1||codes.some(c=>c.code||c.priority!==1||!c.enabled)||!on||shields.length>0||relations.some(r=>r.phrases.includes(anchor)))leave(open);else open();}}>打开已有词条</button></p>:checked&&name.trim()?<p role="status" className="pw-message">当前词库没有同名词条。</p>:null}
    <div className="pw-toggle-row">
     <div><strong>启用词条</strong><span>停用后保留记录但不参与导出</span></div>
     <button type="button" role="switch" aria-checked={on} aria-label="启用词条" className="pw-switch" disabled={p.busy} onClick={()=>{mark();setOn(!on);}}><i aria-hidden="true"/></button>
    </div>
    <div className={'shield-collapse'+(shieldOpen?' is-open':'')}>
     <button type="button" className="shield-collapse-btn" aria-expanded={shieldOpen} disabled={p.busy} onClick={()=>setShieldOpen(v=>!v)}>
      <span>{shieldOpen?(shields.length?`屏蔽项（已展开 · ${shields.length} 项）`:'屏蔽项（已展开）'):(shields.length?`屏蔽项（已收起 · ${shields.length} 项）`:'屏蔽项（已收起）')}</span>
      <ChevronDown size={14} className="shield-collapse-chevron" aria-hidden="true"/>
     </button>
     {shieldOpen&&<div className="shield-collapse-body">
      <div className="shield-input-row">
       <input type="text" aria-label="添加屏蔽项" placeholder="输入需压低的屏蔽项，逗号分隔" maxLength={200} value={shieldDraft} disabled={p.busy} onChange={e=>{mark();setShieldDraft(e.target.value);}} onKeyDown={e=>{if(e.key==='Enter'&&!(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)){e.preventDefault();addShieldItems();}}}/>
       <button type="button" className="pw-check-dup shield-add-btn" disabled={p.busy||!shieldDraft.trim()} onClick={addShieldItems}>添加</button>
      </div>
      <div className="shield-edit-tags">{shields.length?shields.map(item=><span key={item} className="shield-edit-tag"><span>{item}</span><button type="button" aria-label={'移除屏蔽项 '+item} disabled={p.busy} onClick={()=>{mark();setShields(s=>s.filter(x=>x!==item));}}>×</button></span>):<span className="pw-note">暂未设置屏蔽项</span>}</div>
      <p className="pw-note">默认收起隐藏；导出时自动将本词条顶至前排压低屏蔽项。{peerWords.length>0&&` 保存后将同步至同码词条：${peerWords.slice(0,4).join('、')}${peerWords.length>4?` 等 ${peerWords.length} 个`:''}。`}</p>
     </div>}
    </div>
    <div className="pw-relations-pane">
     <div className="pw-pane-label">关联标记</div>
     <WordRelationsEditor profile={p.profile} anchor={anchor} phrase={name} relations={relations} busy={p.busy} onChange={rs=>{mark();setRelations(rs);}}/>
    </div>
   </div>
   <div className="pw-sheet-right">
    <div className="pw-pane-head"><span className="pw-pane-label">输入码与优先级</span><button type="button" className="pw-add-code" disabled={p.busy} onClick={()=>{mark();setCodes(s=>[...s,emptyCode()]);}}><Plus size={14}/>添加输入码</button></div>
    <div className="pw-code-list"><div className="pw-code-head"><span>输入码</span><span>优先级</span><span>启用</span><span/></div>{codes.map((c,i)=><div key={c.id} className="pw-code-row"><input aria-label={'输入码 '+(i+1)} value={c.code} maxLength={100} autoCapitalize="none" spellCheck={false} placeholder="如 jiemei" onChange={e=>patch(c.id,{code:e.target.value})}/><PriorityField label={'优先级 '+(i+1)} value={String(c.priority||'')} disabled={p.busy} change={s=>patch(c.id,{priority:Number(s)})}/><button type="button" role="switch" aria-label={'启用输入码 '+(i+1)} aria-checked={c.enabled} className="pw-switch pw-switch-sm" disabled={p.busy} onClick={()=>patch(c.id,{enabled:!c.enabled})}><i aria-hidden="true"/></button><button type="button" className="pw-remove" aria-label={'移除输入码 '+(i+1)} disabled={codes.length===1||p.busy} onClick={()=>setPending(c.id)}><Trash2 size={15}/></button></div>)}</div>
    <p className="pw-note">{schemeFor(p.profile).hint} 优先级 1 最高。</p>
    {on&&!codes.some(c=>c.enabled)&&<p className="pw-message">词条已启用；至少启用一个输入码才会导出。</p>}
    {duplicate&&<p role="status" className="pw-error">这个词条有重复的输入码。</p>}
   </div>
  </div>
  {error&&<p role="alert" className="pw-error">{error}</p>}
  {pending?<div className="pw-confirm" role="alert"><strong>{pending==='leave'?'放弃未保存的修改？':'移除这个输入码？'}</strong><button type="button" onClick={()=>setPending(null)}>取消</button><button type="button" className="pw-danger" onClick={()=>{if(pending==='leave')leaving.current();else{mark();setCodes(s=>s.filter(c=>c.id!==pending));}setPending(null);}}>{pending==='leave'?'放弃修改':'确认移除'}</button></div>:
  <div className="pw-dialog-actions">{!fresh&&<button type="button" className="pw-danger" disabled={p.busy} onClick={e=>p.remove(p.original!,e.currentTarget)}>删除词条</button>}<span/><button type="button" disabled={p.busy} onClick={()=>leave(p.close)}>取消</button><button type="submit" className="pw-primary" disabled={p.busy||exists||duplicate||!name.trim()}>{fresh?'添加词条':'保存修改'}</button></div>}
 </form></DialogContent></Dialog>;
}
