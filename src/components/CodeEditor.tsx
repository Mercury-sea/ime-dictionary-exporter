import {useId,useRef,type KeyboardEvent} from 'react';
import {Popover} from 'radix-ui';
import {ChevronUp,ChevronDown} from 'lucide-react';
import type {Entry} from '@/lib/lexicon';
import type {Draft} from '@/lib/grid-edit';

type Props={entry:Entry;draft:Draft;error:string;busy:boolean;patch:(d:Partial<Draft>)=>void;save:()=>void;cancel:()=>void};
export function CodeEditor({entry,draft:d,error,busy,patch,save,cancel}:Props){
 const code=useRef<HTMLInputElement>(null),composing=useRef(false),title=useId(),errorId=useId();
 const n=Number(d.priority);
 function step(delta:number){patch({priority:String(Math.max(1,Math.min(99,(d.priority?n:1)+delta)))});}
 function keys(e:KeyboardEvent){
  if(composing.current||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;
  if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();if(!busy)save();}
 }
 return <Popover.Root open><Popover.Anchor asChild><span className={'gi-token token-anchor'+(entry.enabled?'':' gi-off')}><span className="gi-code">{entry.code||'无输入码'}</span><small>{entry.priority}</small></span></Popover.Anchor>
 <Popover.Portal><Popover.Content className="code-pop" aria-labelledby={title} side="bottom" align="start" sideOffset={5} collisionPadding={10} arrowPadding={12} onOpenAutoFocus={e=>{e.preventDefault();code.current?.focus({preventScroll:true});code.current?.select();}} onCloseAutoFocus={e=>e.preventDefault()} onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>{e.preventDefault();if(!busy&&!composing.current&&!e.isComposing&&e.keyCode!==229)cancel();}} onKeyDown={keys} onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}}><div className="code-pop-body">
 <h2 id={title} className="sr-only">编辑输入码</h2>
 <div className="code-pop-fields"><label className="code-pop-code">输入码<input ref={code} aria-label="输入码内容" aria-describedby={error?errorId:undefined} autoCapitalize="none" spellCheck={false} autoComplete="off" maxLength={100} disabled={busy} value={d.code} onChange={e=>patch({code:e.currentTarget.value})}/></label>
 <div className="code-pop-rank"><label htmlFor={title+'-rank'} title="1 为最高优先级">优先级</label><div className="code-step"><input id={title+'-rank'} role="spinbutton" aria-label="输入码优先级" inputMode="numeric" maxLength={2} aria-valuemin={1} aria-valuemax={99} aria-valuenow={d.priority?n:undefined} value={d.priority} disabled={busy} onChange={e=>{if(/^\d{0,2}$/.test(e.target.value))patch({priority:e.target.value});}} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?-1:1);}}}/><span><button type="button" disabled={busy||n===1} aria-label="提高优先级" title="提高优先级（数字减一）" onClick={()=>step(-1)}><ChevronUp size={15}/></button><button type="button" disabled={busy||n===99} aria-label="降低优先级" title="降低优先级（数字加一）" onClick={()=>step(1)}><ChevronDown size={15}/></button></span></div></div></div>
 {error&&<p id={errorId} role="alert" className="code-pop-error">{error}</p>}
 <div className="code-pop-actions"><button type="button" className="code-switch" role="switch" aria-label="启用此输入码" aria-checked={d.enabled} disabled={busy} onClick={()=>patch({enabled:!d.enabled})}><i aria-hidden="true"/>{d.enabled?'已启用':'已停用'}</button><button type="button" className="code-cancel" disabled={busy} onClick={cancel}>取消</button><button type="button" className="code-save" disabled={busy} onClick={save}>保存</button></div>
 </div><Popover.Arrow asChild><svg className="code-pop-arrow" width="16" height="8" viewBox="0 0 16 8" aria-hidden="true"><path className="code-arrow-fill" d="M-1,-1 L8,7 L17,-1 Z"/><path className="code-arrow-edge" d="M0,0 L8,7 L16,0"/></svg></Popover.Arrow></Popover.Content></Popover.Portal></Popover.Root>;
}
