import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {GripVertical} from 'lucide-react';
import {pausedWords} from '@/lib/word-status';
import {ordered,type Entry,type Profile} from '@/lib/lexicon';
import {containsFemaleComponent} from '@/lib/female-component';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';

type Drop={id:string;after:boolean};
type Drag={id:string;pointer:number;x:number;y:number;moved:boolean;drop:Drop|null};

function sortSameCode(entries:Entry[]):Entry[]{
 return ordered(entries).sort((a,b)=>{
  if(a.priority!==b.priority)return a.priority-b.priority;
  return Number(containsFemaleComponent(b.phrase))-Number(containsFemaleComponent(a.phrase));
 });
}

function ranksAfterMove(items:Entry[],fromId:string,targetId:string,after:boolean):Record<string,number>|null{
 const from=items.findIndex(e=>e.id===fromId);
 const target=items.findIndex(e=>e.id===targetId);
 if(from<0||target<0||from===target)return null;
 const next=[...items];
 const [moved]=next.splice(from,1);
 const insertAt=next.findIndex(e=>e.id===targetId)+(after?1:0);
 next.splice(insertAt,0,moved);
 return Object.fromEntries(next.map((e,i)=>[e.id,i+1]));
}

export function RankDialog({p,busy,save}:{p:Profile;busy:boolean;save:(rank:Record<string,number>)=>Promise<void>}){
 const groups=useMemo(()=>{
  const g=new Map<string,Entry[]>();
  for(const e of p.entries){if(e.code){if(!g.has(e.code))g.set(e.code,[]);g.get(e.code)!.push(e);}}
  return [...g].filter(([,v])=>v.length>1);
 },[p]);
 const codesByPhrase=useMemo(()=>{
  const map=new Map<string,Entry[]>();
  for(const e of p.entries){const list=map.get(e.phrase)||[];list.push(e);map.set(e.phrase,list);}
  return map;
 },[p.entries]);

 const [code,choose]=useState(groups[0]?.[0]||'');
 const activeCode=groups.some(([k])=>k===code)?code:(groups[0]?.[0]||'');
 const items=useMemo(()=>sortSameCode(groups.find(([k])=>k===activeCode)?.[1]||[]),[groups,activeCode]);
 const paused=useMemo(()=>pausedWords(p),[p]);
 const [error,report]=useState('');
 const [editing,setEditing]=useState<{id:string;val:string}|null>(null);
 const listRef=useRef<HTMLDivElement>(null);
 const drag=useRef<Drag|null>(null);
 const [preview,setPreview]=useState<{id:string;drop:Drop|null}|null>(null);

 function cancel(){drag.current=null;setPreview(null);}
 useEffect(()=>{
  const onEsc=(e:KeyboardEvent)=>{if(e.key==='Escape')cancel();};
  window.addEventListener('keydown',onEsc);
  return ()=>window.removeEventListener('keydown',onEsc);
 },[]);
 useEffect(()=>{if(busy)cancel();},[busy]);

 function applyRanks(ranks:Record<string,number>|null){
  if(!ranks)return;
  report('');
  void save(ranks).catch(e=>report(e instanceof Error?e.message:'保存顺序失败。'));
 }

 function commitPriority(entry:Entry,raw:string){
  setEditing(null);
  const trimmed=raw.trim();
  if(!trimmed)return;
  const num=Number(trimmed);
  if(!Number.isInteger(num)||num<1||num>99){
   report('优先级需为 1–99 的整数。');
   return;
  }
  if(num===entry.priority)return;
  applyRanks({[entry.id]:num});
 }

 function start(event:PointerEvent<HTMLButtonElement>,id:string){
  if(busy||items.length>99||!event.isPrimary||event.button!==0)return;
  event.currentTarget.setPointerCapture(event.pointerId);
  drag.current={id,pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false,drop:null};
 }
 function move(event:PointerEvent<HTMLButtonElement>){
  const cur=drag.current;
  if(!cur||cur.pointer!==event.pointerId||busy)return;
  if(!cur.moved&&Math.hypot(event.clientX-cur.x,event.clientY-cur.y)<5)return;
  cur.moved=true;
  const box=listRef.current;
  if(box){
   const b=box.getBoundingClientRect();
   if(event.clientY<b.top+24)box.scrollTop-=16;
   if(event.clientY>b.bottom-24)box.scrollTop+=16;
  }
  const row=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-rank-id]');
  let drop:Drop|null=null;
  if(row&&box?.contains(row)&&row.dataset.rankId!==cur.id){
   const rect=row.getBoundingClientRect();
   drop={id:row.dataset.rankId!,after:event.clientY>rect.top+rect.height/2};
  }
  cur.drop=drop;
  setPreview({id:cur.id,drop});
 }
 function end(event:PointerEvent<HTMLButtonElement>){
  const cur=drag.current;
  if(!cur||cur.pointer!==event.pointerId)return;
  cancel();
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  if(!busy&&cur.moved&&cur.drop)applyRanks(ranksAfterMove(items,cur.id,cur.drop.id,cur.drop.after));
 }

 return <div className="gi-ranks pw-rank-pane">
  <p className="pw-note">按住左侧六点拖动排序，或点击右侧输入码后的数字直接修改优先级（1–99，越小越优先）。</p>
  {groups.length?<>
   <div className="rank-select-row">
    <span id="rank-code-label">选择输入码</span>
    <Select value={activeCode} onValueChange={v=>{choose(v);setEditing(null);report('');}} disabled={busy}>
     <SelectTrigger aria-labelledby="rank-code-label" className="rank-select-trigger"><SelectValue/></SelectTrigger>
     <SelectContent position="popper" side="bottom" align="start" sideOffset={4} className="rank-select-content">
      {groups.map(([k,v])=><SelectItem key={k} value={k}>{k}（{v.length} 项）</SelectItem>)}
     </SelectContent>
    </Select>
   </div>
   <div ref={listRef} className="rank-drag-list" aria-label="同码词条排序列表">
    {items.map((e,i)=>{
     const allCodes=codesByPhrase.get(e.phrase)||[e];
     const off=paused.has(e.phrase)?'词条停用':e.enabled?'':'输入码停用';
     const cls='rank-drag-row'+(preview?.id===e.id?' is-dragging':'')+(preview?.drop?.id===e.id?(preview.drop.after?' drop-after':' drop-before'):'');
     return <div key={e.id} data-rank-id={e.id} className={cls}>
      <button type="button" className="rank-grip" disabled={busy||items.length>99} aria-label={'拖动排序 '+e.phrase} title="按住拖动排序；聚焦后可用方向键移动"
       onPointerDown={ev=>start(ev,e.id)} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel}
       onKeyDown={ev=>{
        const dir=ev.key==='ArrowUp'?-1:ev.key==='ArrowDown'?1:0;
        if(!dir||busy||items.length>99)return;
        ev.preventDefault();
        const target=items[i+dir];
        if(target)applyRanks(ranksAfterMove(items,e.id,target.id,dir>0));
       }}><GripVertical size={14}/></button>
      <span className="rank-num">{e.priority}</span>
      <span className="rank-word"><b>{e.phrase}</b>{off&&<small>{off}</small>}</span>
      <div className="rank-tokens">{allCodes.map(c=>{
       const isEditing=editing?.id===c.id;
       return <span key={c.id} className={'gi-token rank-token'+(c.code===activeCode?' is-current':'')+(c.enabled?'':' gi-off')+(isEditing?' is-editing':'')}>
        <span className="gi-code">{c.code||'无输入码'}</span>
        {isEditing?<input type="text" inputMode="numeric" autoFocus maxLength={2} className="rank-prio-input" aria-label={'修改 '+e.phrase+' 输入码 '+c.code+' 的优先级'} value={editing.val}
         onFocus={ev=>ev.currentTarget.select()}
         onChange={ev=>{if(/^\d{0,2}$/.test(ev.target.value))setEditing({id:c.id,val:ev.target.value});}}
         onBlur={()=>commitPriority(c,editing.val)}
         onKeyDown={ev=>{
          if(ev.key==='Enter'){ev.preventDefault();commitPriority(c,editing.val);}
          else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();setEditing(null);}
          else if(ev.key==='ArrowUp'||ev.key==='ArrowDown'){
           ev.preventDefault();
           const cur=Number(editing.val)||c.priority;
           const next=Math.max(1,Math.min(99,cur+(ev.key==='ArrowUp'?-1:1)));
           setEditing({id:c.id,val:String(next)});
          }
         }}/>
        :<button type="button" className="rank-prio-btn" disabled={busy} title="点击直接修改优先级（1–99）" aria-label={'修改 '+e.phrase+' 输入码 '+c.code+' 优先级，当前 '+c.priority} onClick={()=>{report('');setEditing({id:c.id,val:String(c.priority)});}}>{c.priority}</button>}
       </span>;
      })}</div>
     </div>;
    })}
   </div>
   {items.length>99&&<p className="pw-note">这一组超过 99 项，请分别编辑各码的优先级。</p>}
  </>:<p className="pw-note">当前词库没有使用相同输入码的词条。</p>}
  {error&&<p className="pw-error" role="alert">{error}</p>}
 </div>;
}
