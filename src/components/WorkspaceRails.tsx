import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,Check,Filter,Plus,Search,Settings,Settings2,Upload,X} from 'lucide-react';
import {ordered,type Entry,type Profile} from '@/lib/lexicon';
import {category} from '@/lib/grid-edit';
import {inputSchemes,type InputScheme} from '@/lib/input-schemes';
import {pausedWords} from '@/lib/word-status';
import {containsFemaleComponent} from '@/lib/female-component';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';
import {builtIns} from './Shelf';

const dirTypeOptions:[('all'|InputScheme),string][]=[['all','全部类型'],...(Object.entries(inputSchemes).map(([k,v])=>[k as InputScheme,v.label]) as [InputScheme,string][])];

type DirectoryProps={
 profiles:Profile[];active:string;locked:boolean;canCreate:boolean;
 filter:'all'|InputScheme;setFilter:(v:'all'|InputScheme)=>void;
 choose:(p:Profile)=>void;manage:()=>void;onImport:()=>void;onCreate:()=>void;
};
export function BookDirectory({profiles,active,locked,canCreate,filter,setFilter,choose,manage,onImport,onCreate}:DirectoryProps){
 const [popOpen,setPopOpen]=useState(false);
 const popWrapRef=useRef<HTMLDivElement>(null);
 const totals=useMemo(()=>new Map(profiles.map(p=>[p.id,new Set(p.entries.map(e=>e.phrase)).size])),[profiles]);
 const shown=useMemo(()=>profiles.filter(p=>filter==='all'||category(p)===filter),[profiles,filter]);
 useEffect(()=>{
  if(!popOpen)return;
  const onDocClick=(e:MouseEvent)=>{if(popWrapRef.current&&!popWrapRef.current.contains(e.target as Node))setPopOpen(false);};
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setPopOpen(false);};
  document.addEventListener('click',onDocClick);
  document.addEventListener('keydown',onKey);
  return ()=>{document.removeEventListener('click',onDocClick);document.removeEventListener('keydown',onKey);};
 },[popOpen]);
 return <aside className="work-rail directory-rail" aria-label="词库目录">
 <div className="rail-title">
  <h2><BookOpen size={16}/>词库目录</h2>
  <div className="dir-filter-wrap" ref={popWrapRef}>
   {filter!=='all'&&<span className="dir-filter-chip">{inputSchemes[filter].label}</span>}
   <span className="rail-gear-wrap">
    <button type="button" className={'rail-icon rail-gear-btn'+(popOpen||filter!=='all'?' is-active':'')} disabled={locked} aria-haspopup="menu" aria-expanded={popOpen} aria-label="按类型筛选" onClick={e=>{e.stopPropagation();setPopOpen(v=>!v);}}>
     <Filter size={15}/>
     {filter!=='all'&&<i className="dir-filter-dot" aria-hidden="true"/>}
    </button>
    {!popOpen&&<span className="rail-tooltip" role="tooltip">按类型筛选</span>}
   </span>
   {popOpen&&<div className="dir-filter-popover" role="menu" aria-label="按词库类型筛选">
    <div className="dir-filter-pop-title">按类型筛选</div>
    {dirTypeOptions.map(([k,label])=><button key={k} type="button" role="menuitemradio" aria-checked={filter===k} className={'dir-filter-pop-item'+(filter===k?' is-active':'')} onClick={()=>{setFilter(k);setPopOpen(false);}}>
     <span>{label}</span>{filter===k?<Check size={13}/>:null}
    </button>)}
   </div>}
  </div>
 </div>
 <nav aria-label="选择词库" className="directory-list">
  {shown.length?[false,true].map(b=>{const books=shown.filter(p=>builtIns.has(p.id)===b);return books.length>0&&<section key={String(b)}><h3>{b?'内置词库':'我的词库'}</h3>{books.map(p=><button type="button" className="directory-book" key={p.id} aria-current={p.id===active?'true':undefined} disabled={locked} onClick={()=>choose(p)}><span>{p.name}</span><small title="词条数" aria-label={totals.get(p.id)+' 个词条'}>{totals.get(p.id)}</small></button>)}</section>;}):<p className="dir-empty-state">暂无词库</p>}
 </nav>
 <div className="directory-tools">
  <div className="dir-alt-links">
   <button type="button" disabled={locked} onClick={onImport}><Upload size={13}/>导入词库</button>
   <span aria-hidden="true"/>
   <button type="button" disabled={locked||!canCreate} onClick={onCreate}><Plus size={14}/>新建词库</button>
  </div>
  <button type="button" className="dir-manage-btn" disabled={locked} onClick={manage}><Settings2 size={14}/>词库管理</button>
 </div></aside>;
}

type LookupProps={profile:Profile;code:string;setCode:(v:string)=>void;locked:boolean;located?:string;jump:(word:string)=>void;openRank?:()=>void};
function LookupBody({profile,code,setCode,locked,located,jump}:LookupProps){
 const groups=useMemo(()=>{const map=new Map<string,Entry[]>();for(const e of profile.entries){if(!e.code)continue;const group=map.get(e.code);if(group)group.push(e);else map.set(e.code,[e]);}return map;},[profile.entries]);
 const examples=useMemo(()=>[...groups].filter(([,items])=>items.length>1).sort(([a],[b])=>Number(b==='jiemei')-Number(a==='jiemei')).slice(0,3).map(([k])=>k),[groups]);
 const match=groups.has(code)?code:category(profile)==='custom'?code:code.toLowerCase();
 const rows=useMemo(()=>ordered(groups.get(match)||[]).sort((a,b)=>a.priority!==b.priority?a.priority-b.priority:Number(containsFemaleComponent(b.phrase))-Number(containsFemaleComponent(a.phrase))),[groups,match]);
 const paused=useMemo(()=>pausedWords(profile),[profile]);
 return <div className="lookup-body"><label className="lookup-label">输入码<span className="lookup-input"><Search size={15} aria-hidden="true"/><input type="text" aria-label="查询同码的输入码" placeholder="输入完整的码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} value={code} onChange={e=>setCode(e.target.value)}/>{code&&<button type="button" aria-label="清空同码查询" title="清空" onClick={()=>setCode('')}><X size={13}/></button>}</span></label>
 {!code?<><p className="lookup-empty">也可以点词表里的输入码，在这里查看使用它的词。</p>{examples.length>0&&<div className="lookup-examples"><small>试试这些同码组</small><div>{examples.map(k=><button type="button" key={k} onClick={()=>setCode(k)}>{k}</button>)}</div></div>}</>:
 !rows.length?<p className="lookup-empty" role="status">这本词库里没有使用这个输入码的词条。</p>:
 <><div className="lookup-count-head" aria-live="polite"><b>{rows.length} 个同码词条</b><span>点击跳转</span></div>
 <div className="lookup-tag-flow" role="list" aria-label="本词库的同码词条">{rows.map(e=>{const off=paused.has(e.phrase)?'词条停用':e.enabled?'':'输入码停用';return <button key={e.id} type="button" role="listitem" className={'lookup-word-pill'+(off?' is-off':'')} disabled={locked} aria-label={'在词表中定位 '+e.phrase} aria-current={located===e.phrase?'location':undefined} title={off?`${e.phrase}（${off}）`:`点击定位「${e.phrase}」`} onClick={()=>jump(e.phrase)}>{e.phrase}</button>;})}</div></>}
 <small className="lookup-scope">{rows.length?'点击标签定位，调序点右上角 ⚙；仅查当前库，实际排名以输入法为准。':'仅查当前词库，实际排名以输入法为准。'}</small></div>;
}
export function CodeLookup(p:LookupProps){return <aside className="work-rail lookup-rail" aria-label="同码查询"><div className="rail-title"><h2><Search size={16}/>同码查询</h2>{p.openRank&&<span className="rail-gear-wrap"><button className="rail-icon rail-gear-btn" type="button" aria-label="管理同码词条" disabled={p.locked} onClick={p.openRank}><Settings size={15}/></button><span className="rail-tooltip" role="tooltip">管理同码词条</span></span>}</div><LookupBody {...p}/></aside>;}
export function CompactLookup(p:LookupProps&{close:()=>void}){return <Dialog open onOpenChange={v=>{if(!v)p.close();}}><DialogContent className="flow-dialog lookup-dialog"><DialogHeader><DialogTitle>同码查询</DialogTitle><DialogDescription>当前词库：{p.profile.name}</DialogDescription></DialogHeader><LookupBody {...p} jump={w=>{p.close();p.jump(w);}}/>{p.openRank&&<div className="compact-rail-action"><button type="button" className="flow-outline" disabled={p.locked} onClick={()=>{p.close();p.openRank!();}}>管理同码词条</button></div>}</DialogContent></Dialog>;}
