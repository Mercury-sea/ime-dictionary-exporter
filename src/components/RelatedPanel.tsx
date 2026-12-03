import {useMemo} from 'react';
import {ArrowLeft,Link2,Pencil,Settings} from 'lucide-react';
import {relatedMarks,type RelationSummary} from '@/lib/relations';
import {relationLabel,type Relation} from '@/lib/lexicon';
import type {WordGroup} from '@/lib/word-groups';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';

export type MarkFocus={word:string;kind:Relation['kind'];label:string};
type Props={relations:Relation[];wordIndex:Map<string,Relation[]>;wordMap:Map<string,WordGroup>;focus:MarkFocus|null;located?:string;busy:boolean;choose:(v:MarkFocus|null)=>void;jump:(w:string)=>void;edit:(w:string,el:HTMLElement)=>void;manageAll?:(el:HTMLElement)=>void};
function RelatedBody(p:Props){
 const source=p.focus&&p.wordMap.has(p.focus.word)?p.focus.word:null;
 const groups=useMemo(()=>source?relatedMarks(source,p.wordIndex.get(source)||[]):[],[p.wordIndex,source]);
 const current=groups.find(g=>g.kind===p.focus?.kind&&g.label===p.focus?.label)||groups[0];
 const relationGroups=useMemo(()=>p.relations.map(r=>({id:r.id,label:relationLabel(r),words:r.phrases.filter(w=>p.wordMap.has(w))})).filter(g=>g.words.length>0),[p.relations,p.wordMap]);
 function choose(w:string,g:RelationSummary){p.choose({word:w,kind:g.kind,label:g.label});}
 if(!source)return <div className="rel-body rel-empty">{relationGroups.length?<><div className="rel-group-list" aria-label="本词库的关联词条分组">{relationGroups.map(g=><div key={g.id} className="rel-group-row"><span className="rel-row-kind">{g.label}：</span>{g.words.map(w=><button key={w} type="button" className="rel-word-tag" disabled={p.busy} aria-label={'在词表中定位 '+w} aria-current={p.located===w?'location':undefined} title={'点击定位「'+w+'」'} onClick={()=>p.jump(w)}>{w}</button>)}</div>)}</div><small className="rel-foot">点击标签定位；管理分组点右上角 ⚙。</small></>:<p>这本词库还没有关联标记。勾选词条后，可在「批量操作」中标记关联。</p>}</div>;
 return <div className="rel-body">
  <div className="rel-detail-nav">
   <button type="button" className="rel-back-btn" disabled={p.busy} onClick={()=>p.choose(null)}><ArrowLeft size={12}/><span>返回</span></button>
   <button type="button" className="rel-edit-inline" disabled={p.busy} aria-label={'编辑 '+source+' 的关联标记'} title="编辑关联标记" onClick={e=>p.edit(source,e.currentTarget)}><Pencil size={12}/><span>编辑</span></button>
  </div>
  <div className="rel-source-only"><strong title={source}>{source}</strong></div>
  {current?<><div className="rel-types" aria-label="此词条的标记">{groups.map(g=><button key={JSON.stringify([g.kind,g.label])} type="button" aria-pressed={g===current} disabled={p.busy} onClick={()=>choose(source,g)}>{g.label}</button>)}</div>
  {current.targets.length?<><div className="rel-tag-flow" role="list" aria-label={current.label+'关联词条'}>{current.targets.map(w=><button key={w} type="button" role="listitem" className="rel-word-tag" disabled={p.busy} aria-label={'在词表中定位 '+w} aria-current={p.located===w?'location':undefined} title={'点击定位「'+w+'」'} onClick={()=>p.jump(w)}>{w}</button>)}</div><small className="rel-foot">点击标签可在主编辑区定位。</small></>:<p className="rel-foot">这个标记只标了当前词条。</p>}</>:<p className="rel-foot">这个词条还没有关联标记。</p>}
 </div>;
}
export function RelatedPanel(p:Props){
 return <section className="work-rail rel-panel" aria-label="关联词条"><div className="rail-title"><h2><Link2 size={16}/>关联词条</h2>{p.manageAll&&<span className="rail-gear-wrap"><button type="button" className="rail-icon rail-gear-btn" aria-label="管理同码标记" disabled={p.busy} onClick={e=>p.manageAll!(e.currentTarget)}><Settings size={15}/></button><span className="rail-tooltip" role="tooltip">管理同码标记</span></span>}</div><RelatedBody {...p}/></section>;
}
export function CompactRelations(p:Props&{close:()=>void;returned:()=>void}){
 return <Dialog open onOpenChange={v=>{if(!v)p.close();}}><DialogContent className="flow-dialog rel-dialog" onCloseAutoFocus={e=>{e.preventDefault();p.returned();}}><DialogHeader><DialogTitle>关联词条</DialogTitle><DialogDescription className="sr-only">查看标记并定位到词表</DialogDescription></DialogHeader><RelatedBody {...p} jump={w=>{p.close();p.jump(w);}}/>{p.manageAll&&<div className="compact-rail-action"><button type="button" className="flow-outline" disabled={p.busy} onClick={e=>{p.close();p.manageAll!(e.currentTarget);}}>管理同码标记</button></div>}</DialogContent></Dialog>;
}
