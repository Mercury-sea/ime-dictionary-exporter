import {useMemo} from 'react';
import {CornerUpLeft,Link2,Pencil,Settings} from 'lucide-react';
import {relatedMarks,type RelationSummary} from '@/lib/relations';
import type {Relation} from '@/lib/lexicon';
import type {WordGroup} from '@/lib/word-groups';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';

export type MarkFocus={word:string;kind:Relation['kind'];label:string};
type Props={wordIndex:Map<string,Relation[]>;wordMap:Map<string,WordGroup>;focus:MarkFocus|null;located?:string;busy:boolean;choose:(v:MarkFocus)=>void;jump:(w:string)=>void;edit:(w:string,el:HTMLElement)=>void;manageAll?:(el:HTMLElement)=>void};
function RelatedBody(p:Props){
 const source=p.focus&&p.wordMap.has(p.focus.word)?p.focus.word:null;
 const groups=useMemo(()=>source?relatedMarks(source,p.wordIndex.get(source)||[]):[],[p.wordIndex,source]);
 const current=groups.find(g=>g.kind===p.focus?.kind&&g.label===p.focus?.label)||groups[0];
 function choose(w:string,g:RelationSummary){p.choose({word:w,kind:g.kind,label:g.label});}
 if(!source)return <div className="rel-body rel-empty">{p.wordIndex.size?<><p>点词表中的关联标记，查看与它同组的词条。</p><div className="rel-suggestions" aria-label="有标记的词条">{[...p.wordIndex.keys()].slice(0,3).map(w=><button type="button" disabled={p.busy} key={w} onClick={()=>choose(w,relatedMarks(w,p.wordIndex.get(w)!)[0])}>{w}</button>)}</div></>:<p>这本词库还没有关联标记。勾选词条后，可在「批量操作」中标记关联。</p>}</div>;
 return <div className="rel-body"><div className="rel-source"><strong title={source}>{source}</strong><button type="button" disabled={p.busy} aria-label={'编辑 '+source+' 的关联标记'} title="编辑关联标记" onClick={e=>p.edit(source,e.currentTarget)}><Pencil size={13}/><span>编辑</span></button></div>
 {current?<><div className="rel-types" aria-label="此词条的标记">{groups.map(g=><button key={JSON.stringify([g.kind,g.label])} type="button" aria-pressed={g===current} disabled={p.busy} onClick={()=>choose(source,g)}>{g.label}<small>{g.targets.length}</small></button>)}</div>
 {current.targets.length?<><ul className="rel-words" aria-label={current.label+'关联词条'}>{current.targets.map(w=>{const first=p.wordMap.get(w)?.entries.find(e=>e.enabled&&e.code)||p.wordMap.get(w)?.entries.find(e=>e.code);return <li key={w}><button type="button" disabled={p.busy} aria-label={'在词表中定位 '+w} aria-current={p.located===w?'location':undefined} onClick={()=>p.jump(w)}><span><b>{w}</b>{first?.code&&<code>{first.code}</code>}</span><CornerUpLeft size={14} aria-hidden="true"/></button></li>;})}</ul><small className="rel-foot">点词条可在中间词表中定位。</small></>:<p className="rel-foot">这个标记只标了当前词条。</p>}</>:<p className="rel-foot">这个词条还没有关联标记。</p>}
 </div>;
}
export function RelatedPanel(p:Props){
 return <section className="work-rail rel-panel" aria-label="关联词条"><div className="rail-title"><h2><Link2 size={16}/>关联词条</h2>{p.manageAll&&<span className="rail-gear-wrap"><button type="button" className="rail-icon rail-gear-btn" aria-label="管理同码标记" disabled={p.busy} onClick={e=>p.manageAll!(e.currentTarget)}><Settings size={15}/></button><span className="rail-tooltip" role="tooltip">管理同码标记</span></span>}</div><RelatedBody {...p}/></section>;
}
export function CompactRelations(p:Props&{close:()=>void;returned:()=>void}){
 return <Dialog open onOpenChange={v=>{if(!v)p.close();}}><DialogContent className="flow-dialog rel-dialog" onCloseAutoFocus={e=>{e.preventDefault();p.returned();}}><DialogHeader><DialogTitle>关联词条</DialogTitle><DialogDescription className="sr-only">查看标记并定位到词表</DialogDescription></DialogHeader><RelatedBody {...p}/>{p.manageAll&&<div className="compact-rail-action"><button type="button" className="flow-outline" disabled={p.busy} onClick={e=>{p.close();p.manageAll!(e.currentTarget);}}>管理同码标记</button></div>}</DialogContent></Dialog>;
}
