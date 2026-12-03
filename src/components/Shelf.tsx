import {Check} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from './ui/dialog';
import {inputSchemes,type InputScheme} from '@/lib/input-schemes';
import {category} from '@/lib/grid-edit';
import type {Profile} from '@/lib/lexicon';
import {builtIns} from '@/lib/builtin-restore';
export {builtIns};
const typeOptions:[('all'|InputScheme),string][]=[['all','全部'],...(Object.entries(inputSchemes).map(([k,v])=>[k as InputScheme,v.label]) as [InputScheme,string][])];
export function Shelf({profiles,active,filter,setFilter,choose,close}:{profiles:Profile[];active:string;filter:'all'|InputScheme;setFilter:(v:'all'|InputScheme)=>void;choose:(p:Profile)=>void;close:()=>void}){
 const shown=profiles.filter(p=>filter==='all'||category(p)===filter);
 return <Dialog open onOpenChange={v=>{if(!v)close();}}><DialogContent className="flow-dialog flow-shelf flow-shelf-minimal"><DialogHeader><DialogTitle>切换词库</DialogTitle><DialogDescription>按词库类型快速筛选并切换。</DialogDescription></DialogHeader>
 <div className="shelf-type-pills" role="tablist" aria-label="词库类型">{typeOptions.map(([k,label])=><button key={k} type="button" role="tab" aria-selected={filter===k} className={filter===k?'is-active':undefined} onClick={()=>setFilter(k)}>{label}</button>)}</div>
 <div className="flow-shelf-list">{[false,true].map(isBuilt=>{const group=shown.filter(p=>builtIns.has(p.id)===isBuilt);return group.length>0&&<section key={String(isBuilt)}><h3>{isBuilt?'内置词库':'我的词库'} <small>{group.length}</small></h3><div className="shelf-rows">{group.map(p=><button key={p.id} type="button" className="shelf-row" onClick={()=>choose(p)} aria-current={p.id===active?'true':undefined}><span className="shelf-row-main"><b>{p.name}</b><i className="shelf-type-tag">{inputSchemes[category(p)].label}</i></span><span className="shelf-row-right"><em>{new Set(p.entries.map(e=>e.phrase)).size} 词</em><span className="shelf-row-check">{p.id===active?<Check size={14}/>:null}</span></span></button>)}</div></section>;})}{!shown.length&&<p className="shelf-empty">这个类型下还没有词库。</p>}</div></DialogContent></Dialog>;
}
