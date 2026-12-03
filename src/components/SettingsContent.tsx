import {AboutLexicon} from './HelpContent';
import {useEffect,useState,type Ref} from 'react';
import { Database, Download, FileUp, Info, Monitor, Moon, Palette, SlidersHorizontal, Sun, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DisplayMode } from '@/lib/display-mode';
import {formats,type Format} from '@/lib/lexicon';
import {inputSchemes,type InputScheme} from '@/lib/input-schemes';
import {exportTargets,exportCategoryNotes,type ExportDefaults} from '@/lib/export-policy';
import {Select,SelectTrigger,SelectContent,SelectItem,SelectValue} from '@/components/ui/select';

const choices = [
 { value: 'light', label: '白天', Icon: Sun },
 { value: 'dark', label: '夜晚', Icon: Moon },
 { value: 'system', label: '跟随系统', Icon: Monitor },
] as const;

export type SettingsTab = 'export' | 'display' | 'data' | 'about';
const tabs: readonly { id: SettingsTab; label: string; Icon: typeof SlidersHorizontal }[] = [
 { id: 'export', label: '导出偏好', Icon: SlidersHorizontal },
 { id: 'display', label: '显示外观', Icon: Palette },
 { id: 'data', label: '数据管理', Icon: Database },
 { id: 'about', label: '关于', Icon: Info },
];

export function SettingsContent({displayMode,onDisplayMode,saveFailed,exportDefaults,onExportDefault,exportSaveFailed,currentScheme,onBackup,onRestore,profileCount,onClear,clearButtonRef,busy,storageMode,initialTab}:{
 displayMode:DisplayMode;onDisplayMode:(mode:DisplayMode)=>void;saveFailed:boolean;
 exportDefaults:ExportDefaults;onExportDefault:(scheme:InputScheme,format:Format)=>void;exportSaveFailed:boolean;currentScheme:InputScheme;
 onBackup:()=>void;onRestore:()=>void;profileCount:number;onClear:()=>void;clearButtonRef:Ref<HTMLButtonElement>;busy:boolean;storageMode:'local'|'memory';initialTab?:SettingsTab;
}) {
 const [tab,setTab]=useState<SettingsTab>(initialTab||'export');
 useEffect(()=>{if(initialTab)setTab(initialTab);},[initialTab]);
 const [scheme,setScheme]=useState(currentScheme);
 return <div className="settings-shell">
  <nav className="settings-nav" aria-label="设置分类">
   {tabs.map(({id,label,Icon})=><button key={id} type="button" aria-current={tab===id?'page':undefined} className={tab===id?'is-active':undefined} onClick={()=>setTab(id)}><Icon size={15} aria-hidden="true"/><span>{label}</span></button>)}
  </nav>
  <div className="settings-pane">
   {tab==='export'&&<section className="settings-section" aria-labelledby="settings-export-title">
    <div className="settings-section-head"><h3 id="settings-export-title">默认导出格式</h3><p className="settings-note">按编码类别统一设置，同类词库共用；导出时仍可临时更换。</p></div>
    <fieldset className="seg-control"><legend className="sr-only">选择编码类别</legend>{Object.entries(inputSchemes).map(([id,item])=><label key={id}><input type="radio" name="export-category" value={id} checked={scheme===id} onChange={()=>setScheme(id as InputScheme)}/><span>{item.label}</span></label>)}</fieldset>
    <div className="settings-field-row">
     <label className="export-default-label" htmlFor="default-export-format">{inputSchemes[scheme].label}词库默认导出到</label>
     <Select value={exportDefaults[scheme]} onValueChange={value=>onExportDefault(scheme,value as Format)}><SelectTrigger id="default-export-format" className="w-full"><SelectValue/></SelectTrigger><SelectContent>{exportTargets[scheme].map(id=><SelectItem key={id} value={id}>{formats[id]}{scheme==='wubi'?' · 快捷码':''}</SelectItem>)}</SelectContent></Select>
    </div>
    <p className="settings-note export-scope-note">{exportCategoryNotes[scheme]}</p>
    {exportSaveFailed&&<p role="status" className="settings-note">浏览器未允许保存导出偏好，本次设置仍然有效。</p>}
   </section>}
   {tab==='display'&&<section className="settings-section" aria-labelledby="settings-display-title">
    <div className="settings-section-head"><h3 id="settings-display-title">显示外观</h3><p className="settings-note">切换界面明暗主题，选择「跟随系统」时随设备外观自动切换。</p></div>
    <div className="settings-row">
     <div className="settings-row-text"><strong>显示模式</strong><span>立即生效并自动保存</span></div>
     <fieldset className="seg-control seg-control-3"><legend className="sr-only">显示模式</legend>
      {choices.map(({value,label,Icon})=><label key={value}>
       <input type="radio" name="display-mode" value={value} checked={displayMode===value} onChange={()=>onDisplayMode(value)}/>
       <span><Icon size={14} aria-hidden="true"/>{label}</span>
      </label>)}
     </fieldset>
    </div>
    {saveFailed&&<p className="settings-note" role="status">浏览器未允许保存显示偏好，本次切换仍然有效。</p>}
   </section>}
   {tab==='data'&&<div className="settings-data-stack">
    <section className="settings-section" aria-labelledby="settings-backup-title">
     <div className="settings-section-head"><h3 id="settings-backup-title">备份与恢复</h3><p className="settings-note">适用于全部 {profileCount} 个词库，包含输入码、状态、排序与关联标记。恢复前会核对范围。</p></div>
     <div className="backup-options"><Button variant="outline" disabled={busy} onClick={onBackup}><Download size={15}/>下载完整 JSON 备份</Button><Button variant="outline" disabled={busy} onClick={onRestore}><FileUp size={15}/>从 JSON 备份恢复</Button></div>
    </section>
    <section className="settings-danger-box" aria-labelledby="clear-data-title">
     <div className="settings-section-head"><h3 id="clear-data-title"><Trash2 size={15} aria-hidden="true"/>危险操作 · 清除数据</h3>
      <p className="settings-note">{storageMode==='memory'?'清除当前临时会话中的全部方案、词条和排序。':'清除当前工具保存的全部方案、词条和排序；已下载的备份文件与显示/导出偏好保留。'}</p>
     </div>
     <div className="clear-actions"><Button variant="outline" disabled={busy} onClick={onBackup}>先下载完整备份</Button><Button ref={clearButtonRef} variant="destructive" disabled={busy} onClick={onClear}>清除全部数据…</Button></div>
    </section>
   </div>}
   {tab==='about'&&<section className="settings-section settings-about-pane" aria-labelledby="settings-about-title">
    <div className="settings-section-head"><h3 id="settings-about-title">关于词库编辑器</h3><p className="settings-note">原始词库由「天妅」整理与分享，程序代码采用 MIT 许可证。</p></div>
    <AboutLexicon embedded/>
   </section>}
  </div>
 </div>;
}
