import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Hash,Link2,Plus,ShieldBan,Trash2} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '@/components/ui/dialog';
import {type Profile,type Relation} from '@/lib/lexicon';
import {type CodeDraft} from '@/lib/word-groups';
import {savePhraseSheet} from '@/lib/phrase-sheet';
import {pausedWords} from '@/lib/word-status';
import {normalizeShieldCodeList,parseShieldCodeInput,parseShieldInput,sameCodePhrases,wordShieldItems,type ShieldSpec} from '@/lib/shields';
import {schemeFor,normalizeCode} from '@/lib/input-schemes';
import {WordRelationsEditor} from './WordRelationsEditor';
import {PriorityField} from './PriorityField';
type Props={profile:Profile;original?:string;expandShield?:boolean;busy:boolean;close:()=>void;save:(p:Profile,word:string)=>Promise<void>;remove:(original:string,el:HTMLElement)=>void;openExisting:(w:string)=>void};
type SheetTab='codes'|'shields'|'relations';
const emptyCode=():CodeDraft=>({id:crypto.randomUUID(),code:'',priority:1,enabled:true});
export function PhraseSheet(p:Props){
 const fresh=p.original===undefined,[name,setName]=useState(p.original||''),[on,setOn]=useState(fresh||!pausedWords(p.profile).has(p.original!));
 const [codes,setCodes]=useState<CodeDraft[]>(()=>fresh?[emptyCode()]:p.profile.entries.filter(e=>e.phrase===p.original).map(({id,code,priority,enabled})=>({id,code,priority,enabled})));
 const [relations,setRelations]=useState<Relation[]>(p.profile.relations||[]),[anchor]=useState(()=>p.original||crypto.randomUUID());
 const [shields,setShields]=useState<ShieldSpec[]>(()=>fresh?[]:wordShieldItems(p.profile,p.original!));
 const [tab,setTab]=useState<SheetTab>(p.expandShield?'shields':'codes');
 const [shieldGuideOpen,setShieldGuideOpen]=useState(false);
 const [shieldDraft,setShieldDraft]=useState('');
 const [expandedShield,setExpandedShield]=useState<string|null>(null);
 const [customCodeDraft,setCustomCodeDraft]=useState<Record<string,string>>({});
 const [error,report]=useState(''),[checked,setChecked]=useState(false),[pending,setPending]=useState<null|string>(null),[dirty,setDirty]=useState(false);
 const submitLock=useRef(false),leaving=useRef<()=>void>(()=>{}),first=useRef<HTMLInputElement>(null);
 const exists=!!name.trim()&&name.trim()!==p.original&&p.profile.entries.some(e=>e.phrase===name.trim());
 const duplicate=codes.some((e,i)=>codes.slice(0,i).some(o=>normalizeCode(o.code,p.profile.inputScheme)===normalizeCode(e.code,p.profile.inputScheme)));
 const entryCodes=normalizeShieldCodeList(codes.map(c=>normalizeCode(c.code,p.profile.inputScheme)).filter(Boolean));
 const entryCodeSet=new Set(entryCodes);
 const peerWords=sameCodePhrases(p.profile,p.original??name.trim(),entryCodes);
 const relationCount=relations.filter(r=>r.phrases.includes(anchor)).length;
 function mark(){setDirty(true);report('');}
 function patch(id:string,val:Partial<CodeDraft>){mark();setCodes(s=>s.map(c=>c.id===id?{...c,...val}:c));}
 function addShieldItems(){
  const added=parseShieldInput(shieldDraft);
  if(!added.length)return;
  mark();
  let firstAdded:string|null=null;
  setShields(prev=>{
   const existing=new Set(prev.map(x=>x.word));
   const next=[...prev];
   for(const word of added){
    if(!existing.has(word)&&next.length<50){
     if(firstAdded===null)firstAdded=word;
     existing.add(word);
     next.push({word});
    }
   }
   return next;
  });
  setExpandedShield(firstAdded||added[0]);
  setShieldDraft('');
 }
 function patchShield(word:string,updater:(spec:ShieldSpec)=>ShieldSpec){
  mark();
  setShields(prev=>prev.map(s=>s.word===word?updater(s):s));
 }
 function addCustomShieldCodes(word:string){
  const raw=customCodeDraft[word]||'';
  const parsed=parseShieldCodeInput(raw).map(c=>normalizeCode(c,p.profile.inputScheme)).filter(Boolean);
  if(!parsed.length)return;
  patchShield(word,spec=>({word:spec.word,codes:normalizeShieldCodeList([...(spec.codes||[]),...parsed])}));
  setCustomCodeDraft(prev=>({...prev,[word]:''}));
 }
 function leave(action:()=>void){if(p.busy||submitLock.current)return;if(!dirty){action();return;}leaving.current=action;setPending('leave');}
 useEffect(()=>{if(!dirty)return;const fn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
 async function submit(){
  if(submitLock.current||p.busy)return;
  submitLock.current=true;
  try{
   let mergedShields:ShieldSpec[]=shields.map(spec=>{
    const raw=customCodeDraft[spec.word];
    if(!raw||!raw.trim())return spec;
    const extra=parseShieldCodeInput(raw).map(c=>normalizeCode(c,p.profile.inputScheme)).filter(Boolean);
    if(!extra.length)return spec;
    return {word:spec.word,codes:normalizeShieldCodeList([...(spec.codes||[]),...extra])};
   });
   if(shieldDraft.trim()){
    const existing=new Set(mergedShields.map(x=>x.word));
    for(const word of parseShieldInput(shieldDraft)){
     if(!existing.has(word)&&mergedShields.length<50){
      existing.add(word);
      mergedShields=[...mergedShields,{word}];
     }
    }
   }
   const next=savePhraseSheet({...p.profile,relations:relations.map(r=>({...r,phrases:r.phrases.map(w=>w===anchor?name.trim():w)}))},p.original,name,codes,on,mergedShields);
   await p.save(next,name.trim());
  }catch(e){report(e instanceof Error&&e.name!=='ZodError'?e.message:'请检查词条、输入码和关联标记。');}finally{submitLock.current=false;}
 }
 return <Dialog open onOpenChange={open=>{if(!open){if(pending)setPending(null);else leave(p.close);}}}><DialogContent className="pw-sheet pw-sheet-wide pw-sheet-tabs" onOpenAutoFocus={e=>{e.preventDefault();first.current?.focus();}}><DialogHeader><DialogTitle>{fresh?'新增词条':'编辑词条'}</DialogTitle><DialogDescription>{p.profile.name}</DialogDescription></DialogHeader>
 <form className="pw-sheet-form" onSubmit={e=>{e.preventDefault();void submit();}} onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229))e.preventDefault();}}>
  <div className="pw-top-strip">
   <div className="pw-name-line">
    <label className="pw-field-inline"><span>词条</span><input ref={first} aria-label="词条文字" maxLength={500} placeholder="输入词语或短语" value={name} onChange={e=>{mark();setName(e.target.value);setChecked(false);}} disabled={p.busy}/></label>
    {fresh&&<button type="button" className="pw-check-dup" disabled={!name.trim()||p.busy} onClick={()=>setChecked(true)}>查重</button>}
   </div>
   <div className="pw-top-status" title="停用后保留记录但不参与导出">
    <span>{on?'已启用':'已停用'}</span>
    <button type="button" role="switch" aria-checked={on} aria-label="启用词条" className="pw-switch" disabled={p.busy} onClick={()=>{mark();setOn(!on);}}><i aria-hidden="true"/></button>
   </div>
  </div>
  {exists?<p className="pw-message" role="status">当前词库已有「{name.trim()}」。 <button type="button" onClick={()=>{const open=()=>p.openExisting(name.trim());if(codes.length>1||codes.some(c=>c.code||c.priority!==1||!c.enabled)||!on||shields.length>0||relations.some(r=>r.phrases.includes(anchor)))leave(open);else open();}}>打开已有词条</button></p>:checked&&name.trim()?<p role="status" className="pw-message">当前词库没有同名词条。</p>:null}

  <div className="pw-sheet-shell">
   <nav className="pw-sheet-nav" aria-label="编辑分区">
    <button type="button" className={tab==='codes'?'is-active':undefined} aria-current={tab==='codes'?'page':undefined} onClick={()=>setTab('codes')}>
     <Hash size={14} aria-hidden="true"/><span>输入码</span><em>{codes.length}</em>
    </button>
    <button type="button" className={tab==='shields'?'is-active':undefined} aria-current={tab==='shields'?'page':undefined} onClick={()=>setTab('shields')}>
     <ShieldBan size={14} aria-hidden="true"/><span>屏蔽项</span><em>{shields.length}</em>
    </button>
    <button type="button" className={tab==='relations'?'is-active':undefined} aria-current={tab==='relations'?'page':undefined} onClick={()=>setTab('relations')}>
     <Link2 size={14} aria-hidden="true"/><span>关联标记</span><em>{relationCount}</em>
    </button>
   </nav>

   <div className="pw-sheet-stage">
    {tab==='codes'&&<div className="pw-stage-pane">
     <div className="pw-pane-head"><span className="pw-pane-label">输入码与优先级</span><button type="button" className="pw-add-code" disabled={p.busy} onClick={()=>{mark();setCodes(s=>[...s,emptyCode()]);}}><Plus size={14}/>添加输入码</button></div>
     <div className="pw-code-list"><div className="pw-code-head"><span>输入码</span><span>优先级</span><span>启用</span><span/></div>{codes.map((c,i)=><div key={c.id} className="pw-code-row"><input aria-label={'输入码 '+(i+1)} value={c.code} maxLength={100} autoCapitalize="none" spellCheck={false} placeholder="如 jiemei" onChange={e=>patch(c.id,{code:e.target.value})}/><PriorityField label={'优先级 '+(i+1)} value={String(c.priority||'')} disabled={p.busy} change={s=>patch(c.id,{priority:Number(s)})}/><button type="button" role="switch" aria-label={'启用输入码 '+(i+1)} aria-checked={c.enabled} className="pw-switch pw-switch-sm" disabled={p.busy} onClick={()=>patch(c.id,{enabled:!c.enabled})}><i aria-hidden="true"/></button><button type="button" className="pw-remove" aria-label={'移除输入码 '+(i+1)} disabled={codes.length===1||p.busy} onClick={()=>setPending(c.id)}><Trash2 size={15}/></button></div>)}</div>
     <p className="pw-note">{schemeFor(p.profile).hint} 优先级 1 最高。</p>
     {on&&!codes.some(c=>c.enabled)&&<p className="pw-message">词条已启用；至少启用一个输入码才会导出。</p>}
     {duplicate&&<p role="status" className="pw-error">这个词条有重复的输入码。</p>}
    </div>}

    {tab==='shields'&&<div className="pw-stage-pane">
     <div className="pw-pane-head"><span className="pw-pane-label">屏蔽项与屏蔽词输入码</span><span className="pw-stage-count">{shields.length ? `已设 ${shields.length} 项` : '暂未设置'}</span></div>
     <div className="shield-input-row">
      <input type="text" aria-label="添加屏蔽项" placeholder="输入需后置的屏蔽项，多个屏蔽项用逗号隔开，确认后回车添加" maxLength={200} value={shieldDraft} disabled={p.busy} onChange={e=>{mark();setShieldDraft(e.target.value);}} onKeyDown={e=>{if(e.key==='Enter'&&!(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)){e.preventDefault();addShieldItems();}}}/>
      <button type="button" className="pw-check-dup shield-add-btn" disabled={p.busy||!shieldDraft.trim()} onClick={addShieldItems}>添加</button>
     </div>
     <div className={'shield-guide-box'+(shieldGuideOpen?' is-open':'')}>
      <button type="button" className="shield-guide-btn" aria-expanded={shieldGuideOpen} onClick={()=>setShieldGuideOpen(v=>!v)}>
       <span>屏蔽词输入码怎么设？（3 种常见情况）</span>
       <span className="shield-guide-toggle">{shieldGuideOpen?'收起':'展开'}<ChevronDown size={13} className="shield-guide-chevron" aria-hidden="true"/></span>
      </button>
      {shieldGuideOpen&&<div className="shield-guide-body">
       <div>1、<b>同音屏蔽</b>：屏蔽项默认继承母词条全部输入码，无需二次设置。</div>
       <div>2、<b>只与部分码重音</b>：点击「屏蔽词输入码设置」，勾选母词条对应输入码即可。</div>
       <div>3、<b>不同音屏蔽</b>：以「母父」、「父母」为例，在「独立屏蔽词输入码」处输入 <code>fumu</code>，添加输入码。</div>
       <div className="shield-guide-tip">注意：屏蔽词输入码仅存于屏蔽列表，不干扰词库词条。</div>
      </div>}
     </div>
     {shields.length?<div className="shield-item-list">{shields.map(spec=>{
      const isExp=expandedShield===spec.word;
      const bound=spec.codes||[];
      const isAll=bound.length===0;
      const customCodes=bound.filter(c=>!entryCodeSet.has(c));
      const scopeLabel=isAll?'屏蔽词输入码状态：继承母词条（默认设置）':customCodes.length>0?`屏蔽词输入码状态：含独立输入码 · ${bound.join(' / ')}`:`屏蔽词输入码状态：指定 · ${bound.join(' / ')}`;
      const scopeCls=isAll?'':customCodes.length>0?' is-custom':' is-subset';
      return <div key={spec.word} className={'shield-item-card'+(isExp?' is-expanded':'')}>
       <div className="shield-item-top">
        <div className="shield-item-main">
         <span className="shield-item-word">{spec.word}</span>
         <span className={'shield-scope-badge'+scopeCls} title={scopeLabel}>{scopeLabel}</span>
        </div>
        <div className="shield-item-ops">
         <button type="button" className="shield-cfg-btn" aria-expanded={isExp} disabled={p.busy} onClick={()=>setExpandedShield(isExp?null:spec.word)}>{isExp?'收起':'屏蔽词输入码设置'}</button>
         <button type="button" className="shield-del-btn" aria-label={'移除屏蔽项 '+spec.word} disabled={p.busy} onClick={()=>{mark();setShields(s=>s.filter(x=>x.word!==spec.word));if(expandedShield===spec.word)setExpandedShield(null);}}>×</button>
        </div>
       </div>
       {isExp&&<div className="shield-code-picker">
        <div className="shield-mode-row">
         <span>屏蔽词输入码生效方式</span>
         <div className="shield-mode-pills">
          <button type="button" className={isAll?'is-active':undefined} disabled={p.busy} onClick={()=>patchShield(spec.word,s=>({word:s.word}))}>继承母词条（默认）</button>
          <button type="button" className={!isAll?'is-active':undefined} disabled={p.busy} onClick={()=>patchShield(spec.word,s=>s.codes&&s.codes.length?s:{word:s.word,codes:entryCodes.length?[...entryCodes]:undefined})}>指定 / 独立输入码</button>
         </div>
        </div>
        {entryCodes.length>0&&<div className="shield-picker-group">
         <span className="shield-picker-sub">从母词条对应输入码勾选：</span>
         <div className="shield-choice-chips">{entryCodes.map(code=>{
          const picked=!isAll&&bound.includes(code);
          return <button key={code} type="button" className={'shield-choice-chip'+(picked?' is-picked':'')} disabled={p.busy} onClick={()=>patchShield(spec.word,s=>{
           const cur=s.codes||[];
           const next=cur.includes(code)?cur.filter(c=>c!==code):[...cur,code];
           return next.length?{word:s.word,codes:normalizeShieldCodeList(next)}:{word:s.word};
          })}><span>{picked?'✓':'+'}</span><span>{code}</span></button>;
         })}</div>
        </div>}
        <div className="shield-picker-group">
         <span className="shield-picker-sub">独立屏蔽词输入码：<small className="shield-picker-note">屏蔽词输入码仅存于屏蔽列表，不干扰词库词条</small></span>
         {customCodes.length>0&&<div className="shield-custom-chips">{customCodes.map(code=><span key={code} className="shield-custom-chip"><code>{code}</code><button type="button" aria-label={'移除独立码 '+code} disabled={p.busy} onClick={()=>patchShield(spec.word,s=>{
          const next=(s.codes||[]).filter(c=>c!==code);
          return next.length?{word:s.word,codes:next}:{word:s.word};
         })}>×</button></span>)}</div>}
         <div className="shield-custom-row">
          <input type="text" aria-label={'为 '+spec.word+' 添加独立屏蔽词输入码'} placeholder="如 fumu，多个输入码用逗号隔开，确认后回车添加" maxLength={200} autoCapitalize="none" spellCheck={false} disabled={p.busy} value={customCodeDraft[spec.word]||''} onChange={e=>{mark();setCustomCodeDraft(prev=>({...prev,[spec.word]:e.target.value}));}} onKeyDown={e=>{if(e.key==='Enter'&&!(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)){e.preventDefault();addCustomShieldCodes(spec.word);}}}/>
          <button type="button" className="pw-check-dup shield-custom-add" disabled={p.busy||!(customCodeDraft[spec.word]||'').trim()} onClick={()=>addCustomShieldCodes(spec.word)}>添加</button>
         </div>
        </div>
       </div>}
      </div>;
     })}</div>:<p className="editor-empty">暂未设置屏蔽项。</p>}
     {peerWords.length>0&&<p className="pw-note">保存后将同步至同码词条：{peerWords.slice(0,4).join('、')}{peerWords.length>4?` 等 ${peerWords.length} 个`:''}。</p>}
    </div>}

    {tab==='relations'&&<div className="pw-stage-pane">
     <WordRelationsEditor profile={p.profile} anchor={anchor} phrase={name} relations={relations} busy={p.busy} onChange={rs=>{mark();setRelations(rs);}}/>
    </div>}
   </div>
  </div>

  {error&&<p role="alert" className="pw-error">{error}</p>}
  {pending?<div className="pw-confirm" role="alert"><strong>{pending==='leave'?'放弃未保存的修改？':'移除这个输入码？'}</strong><button type="button" onClick={()=>setPending(null)}>取消</button><button type="button" className="pw-danger" onClick={()=>{if(pending==='leave')leaving.current();else{mark();setCodes(s=>s.filter(c=>c.id!==pending));}setPending(null);}}>{pending==='leave'?'放弃修改':'确认移除'}</button></div>:
  <div className="pw-dialog-actions">{!fresh&&<button type="button" className="pw-danger" disabled={p.busy} onClick={e=>p.remove(p.original!,e.currentTarget)}>删除词条</button>}<span/><button type="button" disabled={p.busy} onClick={()=>leave(p.close)}>取消</button><button type="submit" className="pw-primary" disabled={p.busy||exists||duplicate||!name.trim()}>{fresh?'添加词条':'保存修改'}</button></div>}
 </form></DialogContent></Dialog>;
}
