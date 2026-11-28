import {Download} from 'lucide-react';
import {initialDocument,type Profile} from '@/lib/lexicon';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogAction,AlertDialogCancel} from './ui/alert-dialog';

export function RestoreBuiltins({scope,profiles,busy,error,close,confirm,backup}:{scope:string;profiles:Profile[];busy:boolean;error:string;close:()=>void;confirm:()=>void;backup:()=>void}){
 const defaults=initialDocument().profiles.filter(p=>scope==='all'||p.id===scope);
 const existing=new Set(profiles.map(p=>p.id)),added=defaults.filter(p=>!existing.has(p.id)).length;
 const current=profiles.find(p=>p.id===scope);
 return <AlertDialog open onOpenChange={v=>{if(!v&&!busy)close();}}><AlertDialogContent className="builtin-confirm"><AlertDialogHeader><AlertDialogTitle>{scope==='all'?'恢复全部内置词库？':'恢复「'+(current?.name||defaults[0]?.name)+'」？'}</AlertDialogTitle><AlertDialogDescription>将恢复为本版本随附的默认内容，覆盖这些内置词库中的修改。</AlertDialogDescription></AlertDialogHeader>
 <div className="builtin-confirm-info"><ul><li>{scope==='all'?`共 ${defaults.length} 本：还原 ${defaults.length-added} 本，补回 ${added} 本。`:'恢复「'+defaults[0]?.name+'」的名称、输入模板及内容。'}</li><li>词条、输入码、优先级、启停状态和关联标记一并还原。</li><li>{scope==='all'?'自己新建、导入的词库会保留。':'其它词库不受影响。'}</li></ul></div>
 <button type="button" className="text-action" disabled={busy} onClick={backup}><Download size={15}/>先下载完整备份</button><p className="builtin-confirm-note">恢复后可撤销一次；继续修改或刷新后，需用备份找回修改。</p>{error&&<p className="pw-error" role="alert">{error}</p>}
 <AlertDialogFooter><AlertDialogCancel disabled={busy}>取消</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();confirm();}}>{busy?'正在恢复…':'确认恢复'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
