'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { DropdownMenu, Popover } from 'radix-ui';
import {ArrowUp,BookOpen,Check,ChevronDown,LibraryBig,Link2,CornerUpLeft,MapPin,Search,Settings2,Upload,CircleHelp,Download,Flower2,Loader2,Plus,Save,ShieldCheck,Settings,X} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Toaster, toast } from 'sonner';
import { backupDocument, parseBackup, relationKinds, type Relation, documentSchema, entrySchema, Entry, Format, formats, Lexicon, Profile } from '@/lib/lexicon';
import { defaultDemotePriority, exportPackage, exportSteps, planExport } from '@/lib/export';
import { repository, databaseName, DataClearedError } from '@/lib/storage';
import {PhraseSheet} from '@/components/PhraseSheet';
import {GUIDE_CHAPTERS,GUIDE_GROUPS,Walkthrough,type GuideGroup,type PlayMode,type TourFontSize,type TourScene} from '@/components/Walkthrough';
import {LibraryPanel} from '@/components/LibraryPanel';
import {RestoreBuiltins} from '@/components/RestoreBuiltins';
import {restoreBuiltins} from '@/lib/builtin-restore';
import {pausedWords,setWordStatus} from '@/lib/word-status';
import { SettingsContent, type SettingsTab } from '@/components/SettingsContent';
import { useDisplayMode } from '@/lib/display-mode';
import {useExportPreferences} from '@/lib/export-preferences';
import {exportTargets,exportCategoryNotes} from '@/lib/export-policy';
import { RelationsDialog } from '@/components/RelationsDialog';
import { RankDialog } from '@/components/RankDialog';
import { relationIndex, restoreClearedRelations, withEntries } from '@/lib/relations';
import { containsFemaleComponent } from '@/lib/female-component';
import { buildShieldRows, hasShields, normalizeShieldItems } from '@/lib/shields';
import {GridFooter} from '@/components/GridFooter';
import {GridCells} from '@/components/GridCells';
import {GuidePage} from '@/components/GuidePage';
import {applyDraft,draftFor,category,type Draft,type Kind} from '@/lib/grid-edit';
import {groupEntries} from '@/lib/word-groups';
import {usePageSize} from '@/lib/page-size';
import {useTableLayout} from '@/lib/table-layout';
import {inputSchemes,normalizeCode,codeError,schemeFor,type InputScheme} from '@/lib/input-schemes';
import {IncomingLexicon} from '@/components/IncomingLexicon';
import {builtIns,Shelf} from '@/components/Shelf';
import {BookDirectory,CodeLookup,CompactLookup} from '@/components/WorkspaceRails';
import {RelatedPanel,CompactRelations,type MarkFocus} from '@/components/RelatedPanel';
import {sortWordRows,revealWord} from '@/lib/table-navigation';
import {isRelationDemo} from '@/lib/relation-example';
import {mergeIncomingProfile,type Incoming} from '@/lib/incoming';

type BuiltinUndo={document:Lexicon;revision:number;active:string};
type WordDeletion={profileId:string;phrases:string[];ids:string[];batch:boolean;code?:string};
function selectedPhrases(profile:Profile,ids:string[]){const words=new Map(profile.entries.map(entry=>[entry.id,entry.phrase]));return [...new Set(ids.map(id=>words.get(id)).filter((phrase):phrase is string=>phrase!==undefined))];}
function download(data:Uint8Array|string,name:string,type='application/octet-stream') {const b=typeof data==='string'?data:Uint8Array.from(data);const url=URL.createObjectURL(new Blob([b],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const err=(e:unknown)=>e instanceof Error?e.message:'操作失败，请重试。';
export default function Home() {
 const display = useDisplayMode();
 const exportPreferences=useExportPreferences();
 const [shelf,setShelf]=useState(false),[incoming,setIncoming]=useState(false);
 const [lookupOpen,setLookupOpen]=useState(false),[inspected,setInspected]=useState<{book:string;code:string}|null>(null);
 const [markFocus,setMarkFocus]=useState<MarkFocus|null>(null),[compactMarks,setCompactMarks]=useState(false),[rankOpen,setRankOpen]=useState(false);
 const inspectTrigger=useRef<HTMLElement|null>(null),rightTools=useRef<HTMLDivElement>(null),padStickyRef=useRef<HTMLDivElement>(null);
 const [jump,setJump]=useState<{scope:string;word:string;origin:string;back:number;top:number}|null>(null);
 const lastKey=databaseName()+':last-library';
 const [sheet,setSheet]=useState<{original?:string;revision:number;profileId:string;expandShield?:boolean}|null>(null);
 const [tourSession,setTourSession]=useState<{mode:PlayMode;chapterId?:string;group?:GuideGroup}|null>(null);
 const [seenChapters,setSeenChapters]=useState<string[]>(()=>{try{const raw=localStorage.getItem(databaseName()+':tour-seen');return raw?JSON.parse(raw):[];}catch{return [];}});
 const [tourFontSize,setTourFontSize]=useState<TourFontSize>(()=>{try{const v=localStorage.getItem(databaseName()+':tour-font');return v==='md'||v==='lg'||v==='xl'?v:'lg';}catch{return 'md';}});
 const changeTourFont=useCallback((sz:TourFontSize)=>{setTourFontSize(sz);try{localStorage.setItem(databaseName()+':tour-font',sz);}catch{}},[]);
 const [welcomeGuide,setWelcomeGuide]=useState(false);
 const tourInitChecked=useRef(false);
 const [settingsTab,setSettingsTab]=useState<SettingsTab>('export');
 const [manageTab,setManageTab]=useState<'list'|'template'>('list');
 const [incomingMode,setIncomingMode]=useState<'file'|'text'>('file');
 const tour=Boolean(tourSession);
 const batchRef=useRef<HTMLButtonElement>(null);
 const pagination=usePageSize(),layout=useTableLayout(),helpButton=useRef<HTMLButtonElement>(null);
 const [guide,setGuide]=useState<'read'|'new'|null>(null),[cat,setCat]=useState<'all'|InputScheme>('all');
 const [manage,setManage]=useState(false),[extra,setExtra]=useState('all');
 const [builtinRestore,setBuiltinRestore]=useState<{scope:string;revision:number}|null>(null),[builtinError,setBuiltinError]=useState(''),[builtinUndo,setBuiltinUndo]=useState<BuiltinUndo|null>(null);
 const [gboardLanguage,setGboardLanguage]=useState('preserve');
 const [demoteByIme,setDemoteByIme]=useState<Partial<Record<Format,'9'|'8'|'7'|'off'>>>({microsoft:'9',sogou:'off',qq:'off'});
 const [exportRightTab,setExportRightTab]=useState<'steps'|'preview'>('steps');
 const [exportShieldOpen,setExportShieldOpen]=useState(true);
 const [exportPreviewQuery,setExportPreviewQuery]=useState('');
 const [scrolled,setScrolled]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [cell,setCell]=useState<Draft|null>(null),[cellError,setCellError]=useState('');
 const editorTrigger=useRef<HTMLElement|null>(null);
 const settingsButton=useRef<HTMLButtonElement>(null),clearButton=useRef<HTMLButtonElement>(null);
 const [doc,setDoc]=useState<Lexicon|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[updated,setUpdated]=useState(''),[storageMode,setStorageMode]=useState<'local'|'memory'>('local');
 const [active,setActive]=useState(()=>{try{return localStorage.getItem(lastKey)||(isRelationDemo()?'relation-demo':'full');}catch{return isRelationDemo()?'relation-demo':'full';}}),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[page,setPage]=useState(0),[selected,setSelected]=useState<string[]>([]);
 const [keyword,setKeyword]=useState(''),[markFilter,setMarkFilter]=useState('all');
 const [femaleOnly,setFemaleOnly]=useState(false),[shieldOnly,setShieldOnly]=useState(false);
 const [quietSaving,setQuietSaving]=useState(false),[quietSaveVisible,setQuietSaveVisible]=useState(false);
 const quietLock=useRef(false);
 const [relationUndo,setRelationUndo]=useState<Record<string,Relation[]>>({});
 const [sortOrder,setSortOrder]=useState('original');
 const [formError,setFormError]=useState(''),[deletion,setDeletion]=useState<WordDeletion|null>(null),[exportOpen,setExportOpen]=useState(false),[target,setTarget]=useState<Format>('sogou'),[exportScope,setExportScope]=useState('all');
 const [help,setHelp]=useState(false),[importOpen,setImportOpen]=useState(false),[bulk,setBulk]=useState(''),[restoring,setRestoring]=useState<Lexicon|null>(null);
 const deletionTrigger=useRef<HTMLElement|null>(null);
 const [relationPhrases,setRelationPhrases]=useState<string[]|null>(null);
 const relationTrigger=useRef<HTMLElement|null>(null);
 const [deletingProfile,setDeletingProfile]=useState<string|null>(null);
 const [cleared,setCleared]=useState(false),[clearOpen,setClearOpen]=useState(false),[clearConfirmed,setClearConfirmed]=useState(false);const clearChannel=useRef<BroadcastChannel|null>(null);
 const backupInput=useRef<HTMLInputElement>(null);const state=useRef({doc,revision,active,busy});state.current={doc,revision,active,busy};const lock=useRef(false);
 const profile=doc?.profiles.find(p=>p.id===active)||doc?.profiles[0];
 const applyTourScene=useCallback((scene:TourScene)=>{
  setGuide(scene==='guide-new'?'new':null);
  setIncoming(scene==='import-file'||scene==='import-text');
  if(scene==='import-file')setIncomingMode('file');
  if(scene==='import-text')setIncomingMode('text');
  setManage(scene==='manage-list'||scene==='manage-tpl');
  if(scene==='manage-list')setManageTab('list');
  if(scene==='manage-tpl')setManageTab('template');
  setExportOpen(scene==='export');
  setRankOpen(scene==='rank');
  setRelationPhrases(scene==='relations'?[]:null);
  const isSettings=scene==='settings-export'||scene==='settings-display'||scene==='settings-data'||scene==='settings-about';
  setSettingsOpen(isSettings);
  if(scene==='settings-export')setSettingsTab('export');
  else if(scene==='settings-display')setSettingsTab('display');
  else if(scene==='settings-data')setSettingsTab('data');
  else if(scene==='settings-about')setSettingsTab('about');
  if(scene==='sheet-new'){
   const cur=state.current;
   const prof=cur.doc?.profiles.find(x=>x.id===cur.active)||cur.doc?.profiles[0];
   if(prof)setSheet({revision:cur.revision,profileId:prof.id,expandShield:false});
  }else if(scene==='sheet-shield'){
   const cur=state.current;
   const prof=cur.doc?.profiles.find(x=>x.id===cur.active)||cur.doc?.profiles[0];
   if(prof){
    const firstWord=prof.entries[0]?.phrase;
    setSheet({original:firstWord,revision:cur.revision,profileId:prof.id,expandShield:true});
   }
  }else{
   setSheet(null);
  }
 },[]);
 const markTourV2Seen=useCallback(()=>{
  try{localStorage.setItem(databaseName()+':tour-v1','done');localStorage.setItem(databaseName()+':tour-v2','done');}catch{}
 },[]);
 const markChapterSeen=useCallback((id:string)=>{
  setSeenChapters(prev=>{
   if(prev.includes(id))return prev;
   const next=[...prev,id];
   try{localStorage.setItem(databaseName()+':tour-seen',JSON.stringify(next));}catch{}
   return next;
  });
 },[]);
 const endTour=useCallback(()=>{
  setTourSession(null);
  applyTourScene('main');
  markTourV2Seen();
 },[applyTourScene,markTourV2Seen]);
 useEffect(()=>{
  if(!doc||cleared||tourInitChecked.current)return;
  tourInitChecked.current=true;
  try{
   const v2=localStorage.getItem(databaseName()+':tour-v2');
   if(v2==='done')return;
   const v1=localStorage.getItem(databaseName()+':tour-v1');
   if(v1==='done'){setWelcomeGuide(true);}
   else{setTourSession({mode:'onboarding'});}
  }catch{}
 },[doc,cleared]);
 const returnTourFocus=useCallback(()=>{helpButton.current?.focus({preventScroll:true});},[]);
 async function load(){setError('');try{const data=await repository.load();setDoc(data.document);setActive(current=>data.document.profiles.some(p=>p.id===current)?current:data.document.profiles[0].id);setRevision(data.revision);setUpdated(data.updatedAt);setStorageMode(repository.mode);setCleared(false);}catch(e){if(e instanceof DataClearedError)finishClear();else setError(err(e));}}
 function finishClear(){setBuiltinRestore(null);setBuiltinError('');setBuiltinUndo(null);try{localStorage.removeItem(lastKey);}catch{}setActive('full');setInspected(null);setLookupOpen(false);setMarkFocus(null);setCompactMarks(false);setJump(null);setIncoming(false);setShelf(false);setSheet(null);setTourSession(null);setRelationUndo({});setDoc(null);setCleared(true);setRelationPhrases(null);setRankOpen(false);setSettingsOpen(false);setClearOpen(false);setHelp(false);setCell(null);setGuide(null);setManage(false);setRankOpen(false);setCat('all');setExtra('all');setBulk('');setRestoring(null);setSelected([]);setQuery('');setKeyword('');setMarkFilter('all');setFilter('all');setFemaleOnly(false);setShieldOnly(false);setUpdated('');setDeletion(null);setDeletingProfile(null);setImportOpen(false);setExportOpen(false);setFormError('');setError('');}
 useEffect(()=>{void load();if(typeof BroadcastChannel==='undefined')return;const channel=new BroadcastChannel(databaseName());clearChannel.current=channel;channel.onmessage=event=>{if(event.data==='cleared')finishClear();};return()=>{channel.close();clearChannel.current=null;};},[]);
 async function clearData(){if(lock.current)return;lock.current=true;setBusy(true);try{await repository.clear(state.current.revision);finishClear();clearChannel.current?.postMessage('cleared');}catch(e){if(e instanceof DataClearedError)finishClear();else toast.error(err(e));}finally{lock.current=false;setBusy(false);}}

 useEffect(()=>{if((storageMode!=='memory'&&!cell)||cleared)return;const handler=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[storageMode,cleared,!!cell]);
 // 小操作也使用同一保存锁，但不把全页按钮设成半透明；失败时保留原数据。
 useEffect(()=>{
  if(!quietSaving){setQuietSaveVisible(false);return;}
  const timer=setTimeout(()=>setQuietSaveVisible(true),200);
  return()=>clearTimeout(timer);
 },[quietSaving]);
 async function commit(next:Lexicon,quiet=false){
  if(lock.current)throw new Error('正在保存，请稍后再试。');
  const valid=documentSchema.parse(next);lock.current=true;quietLock.current=quiet;
  if(quiet)setQuietSaving(true);else setBusy(true);
  try{
   const result=await repository.save(valid,state.current.revision);
   flushSync(()=>{setDoc(valid);setRevision(result.revision);setUpdated(result.updatedAt);setBuiltinUndo(null);});
   return valid;
  }finally{
   lock.current=false;quietLock.current=false;
   if(quiet)setQuietSaving(false);else setBusy(false);
  }
 }
 async function undoBuiltins(saved:BuiltinUndo){
  if(state.current.revision!==saved.revision)throw new Error('词库已有新的修改，请使用之前的备份恢复。');
  await commit(saved.document);
  switchProfile(saved.document.profiles.find(p=>p.id===saved.active)||saved.document.profiles[0]);
  setRelationUndo({});setManage(false);toast.success('已撤销恢复，找回原来的修改');
 }
 async function confirmBuiltinRestore(){
  if(!builtinRestore||!state.current.doc||lock.current)return;
  setBuiltinError('');
  try{
   if(builtinRestore.revision!==state.current.revision)throw new Error('词库已变化，请取消后重新打开恢复窗口。');
   const before=state.current.doc,oldActive=state.current.active,next=restoreBuiltins(before,builtinRestore.scope);
   await commit(next);
   const saved:BuiltinUndo={document:before,revision:state.current.revision,active:oldActive};
   setBuiltinUndo(saved);
   const restored=new Set(next.profiles.filter(p=>builtIns.has(p.id)&&(builtinRestore.scope==='all'||p.id===builtinRestore.scope)).map(p=>p.id));
   setRelationUndo(prev=>Object.fromEntries(Object.entries(prev).filter(([id])=>!restored.has(id))));
   if(restored.has(oldActive)){const current=next.profiles.find(p=>p.id===oldActive);if(current)switchProfile(current);}
   setBuiltinRestore(null);setManage(false);
   toast.success(builtinRestore.scope==='all'?'全部内置词库已恢复':'当前内置词库已恢复',{duration:8000,action:{label:'撤销',onClick:()=>void safe(()=>undoBuiltins(saved))}});
  }catch(e){if(e instanceof DataClearedError)finishClear();else setBuiltinError(err(e));}
 }
 async function changeEntries(entries:Entry[],rename?:{from:string;to:string}){const current=state.current.doc;if(!current||!profile)return;await commit({...current,profiles:current.profiles.map(p=>p.id===profile.id?withEntries(p,entries,rename):p)});}
 async function safe(action:()=>Promise<unknown>){try{await action();}catch(e){if(e instanceof DataClearedError)finishClear();else toast.error(err(e));}}
 function switchProfile(p:Profile){setInspected(null);setLookupOpen(false);setMarkFocus(null);setCompactMarks(false);setJump(null);try{localStorage.setItem(lastKey,p.id);}catch{}setSheet(null);setRelationPhrases(null);setActive(p.id);setQuery('');setKeyword('');setMarkFilter('all');setFilter('all');setFemaleOnly(false);setShieldOnly(false);setPage(0);setSelected([]);setTarget(p.format);setCell(null);setCellError('');setExtra('all');setCat(v=>v==='all'||v===category(p)?v:'all');}
 async function moveProfile(id:string,target:string,after:boolean){const current=state.current.doc;if(!current)return;const item=current.profiles.find(p=>p.id===id);if(!item||id===target)return;const profiles=current.profiles.filter(p=>p.id!==id);const index=profiles.findIndex(p=>p.id===target);if(index<0)return;profiles.splice(index+(after?1:0),0,item);if(profiles.every((p,i)=>p.id===current.profiles[i].id))return;await commit({...current,profiles});toast.success('词库顺序已保存');}
 async function renameProfile(id:string,rawName:string){
  const name=rawName.trim(),current=state.current.doc;
  if(!name||name.length>40||/[\u0000-\u001f\u007f]/.test(name))throw new Error('名称需为 1–40 个字符，不能包含换行。');
  const found=current?.profiles.find(p=>p.id===id);
  if(!current||!found)throw new Error('这个词库方案已不存在，请刷新后查看。');
  if(found.name===name)return;
  await commit({...current,profiles:current.profiles.map(p=>p.id===id?{...p,name}:p)});
  toast.success('词库名称已保存');
 }
 async function removeProfile(){const current=state.current.doc;if(!current||!deletingProfile)return;if(current.profiles.length<2)throw new Error('至少保留一个词库方案。');const index=current.profiles.findIndex(p=>p.id===deletingProfile);if(index<0)return;const shown=current.profiles.find(p=>p.id===state.current.active)||current.profiles[0];const profiles=current.profiles.filter(p=>p.id!==deletingProfile);await commit({...current,profiles});if(shown.id===deletingProfile)switchProfile(profiles[Math.min(index,profiles.length-1)]);setDeletingProfile(null);toast.success('词库方案已删除');}
 const counts=useMemo(()=>{const m=new Map<string,number>();profile?.entries.forEach(e=>{if(e.code)m.set(e.code,(m.get(e.code)||0)+1);});return m;},[profile]);
 const wordRelations=useMemo(()=>relationIndex(profile?.relations),[profile?.relations]);
 function openRelations(words:string[],el:HTMLElement){if(!cell&&!lock.current){relationTrigger.current=el;setRelationPhrases([...new Set(words)]);}}
 async function saveRelations(relations:Relation[]){const current=state.current.doc;if(!current||!profile)return;await commit({...current,profiles:current.profiles.map(p=>p.id===profile.id?{...p,relations}:p)});toast.success('关联标记已保存');}
 async function clearRelations(){
  const current=state.current.doc,source=current?.profiles.find(p=>p.id===profile?.id);
  if(!current||!source?.relations?.length)return;
  const removed=source.relations;
  await commit({...current,profiles:current.profiles.map(p=>p.id===source.id?{...p,relations:[]}:p)},true);
  setRelationUndo(previous=>({...previous,[source.id]:removed}));
 }
 async function undoClearRelations(){
  const current=state.current.doc,source=current?.profiles.find(p=>p.id===profile?.id);
  const removed=source&&relationUndo[source.id];
  if(!current||!source||!removed)return;
  const relations=restoreClearedRelations(source,removed);
  await commit({...current,profiles:current.profiles.map(p=>p.id===source.id?{...p,relations}:p)},true);
  setRelationUndo(previous=>{const next={...previous};delete next[source.id];return next;});
  toast.success('已撤销清除标记');
 }
 const hasLib=!!profile;
 const all=useMemo(()=>groupEntries(profile?.entries||[]),[profile?.entries]);
 const wordMap=useMemo(()=>new Map(all.map(g=>[g.phrase,g])),[all]);
 const paused=useMemo(()=>profile?pausedWords(profile):new Set<string>(),[profile]);
 async function changeStatus(words:string[],on:boolean){const cur=state.current.doc,src=cur?.profiles.find(p=>p.id===profile?.id);if(!cur||!src)return;const updated=setWordStatus(src,words,on);if(updated!==src)await commit({...cur,profiles:cur.profiles.map(p=>p===src?updated:p)},true);}
 function startSheet(original?:string,el?:HTMLElement,expandShield=false){if(!profile||lock.current)return;if(el)editorTrigger.current=el;setSheet({original,revision:state.current.revision,profileId:profile.id,expandShield});}
 async function saveSheet(next:Profile,word:string){const cur=state.current.doc;if(!cur||!sheet||sheet.revision!==state.current.revision||sheet.profileId!==next.id)throw new Error('词库已变化，请重新打开这个词条。');
 await commit({...cur,profiles:cur.profiles.map(p=>p.id===next.id?next:p)},true);
 if(!sheet.original){resetFilters();setSortOrder('original');}else if(picked.has(sheet.original)){const old=new Set(profile!.entries.filter(e=>e.phrase===sheet.original).map(e=>e.id));setSelected(prev=>[...prev.filter(id=>!old.has(id)),...next.entries.filter(e=>e.phrase===word).map(e=>e.id)]);}
 if(sheet.original&&sheet.original!==word)setMarkFocus(m=>m&&m.word===sheet.original?{...m,word}:m);
 setSheet(null);closeCell(word);toast.success(sheet.original?'词条已保存':'词条已添加');}
 const orderedRows=useMemo(()=>sortWordRows(all,sortOrder),[all,sortOrder]);
 const matches=useMemo(()=>{const q=query.toLowerCase();return orderedRows.filter(g=>(!q||g.phrase.toLowerCase().includes(q)||g.entries.some(e=>e.code.toLowerCase().includes(q)))&&(filter==='all'||(filter==='on'?!paused.has(g.phrase):paused.has(g.phrase)))&&(extra==='all'||g.entries.some(e=>e.code&&(counts.get(e.code)||0)>1))&&(markFilter==='all'||(markFilter==='marked'?wordRelations.has(g.phrase):markFilter==='none'?!wordRelations.has(g.phrase):wordRelations.get(g.phrase)?.some(r=>r.kind===markFilter)))&&(!femaleOnly||containsFemaleComponent(g.phrase))&&(!shieldOnly||hasShields(profile,g.phrase)));},[orderedRows,paused,query,filter,extra,markFilter,wordRelations,counts,femaleOnly,shieldOnly,profile]);
 const viewScope=JSON.stringify([profile?.id,query,filter,extra,markFilter,femaleOnly,shieldOnly,sortOrder,pagination.size]);
 const located=jump?.scope===viewScope&&wordMap.has(jump.word)?jump:null;
 const view=useMemo(()=>revealWord(orderedRows,matches,located?.word),[orderedRows,matches,located]);
 const visible=view.rows;
 useEffect(()=>{if(jump&&!located)setJump(null);},[jump,located]);
 const pageCount=Math.max(1,Math.ceil(visible.length/pagination.size)),currentPage=Math.min(page,pageCount-1),rows=visible.slice(currentPage*pagination.size,(currentPage+1)*pagination.size);
 function resetScroll(){const box=document.querySelector<HTMLElement>('.gi-scroll');if(box)box.scrollTop=0;}
 useEffect(()=>{resetScroll();},[currentPage,pagination.size,query,active,cat,filter,extra,markFilter,femaleOnly,shieldOnly,sortOrder]);
 useEffect(()=>{const el=padStickyRef.current;if(!el)return;const sync=()=>{el.parentElement?.style.setProperty('--pad-sticky-h',el.getBoundingClientRect().height+'px');};sync();if(typeof ResizeObserver==='undefined')return;const ro=new ResizeObserver(sync);ro.observe(el);return()=>ro.disconnect();},[profile?.id,query,filter,markFilter,sortOrder]);
 useEffect(()=>{const onScroll=()=>{setScrolled(window.scrollY>12);};onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 function rowElement(word:string){return Array.from(document.querySelectorAll<HTMLElement>('.gi-table tr[data-phrase]')).find(el=>el.dataset.phrase===word);}
 useEffect(()=>{
  if(!located)return;const frame=requestAnimationFrame(()=>{const row=rowElement(located.word);row?.querySelector<HTMLElement>('.pw-word-hit')?.focus({preventScroll:true});row?.scrollIntoView({block:'nearest',inline:'nearest'});});return()=>cancelAnimationFrame(frame);
 },[located]);
 useEffect(()=>{if(!markFocus||!layout.rails.lookup)return;const frame=requestAnimationFrame(()=>{const rail=rightTools.current,header=rail?.querySelector<HTMLElement>('.rel-panel .rail-title');if(rail&&header&&header.getBoundingClientRect().bottom>rail.getBoundingClientRect().bottom-30)rail.scrollTop+=header.getBoundingClientRect().top-rail.getBoundingClientRect().top;});return()=>cancelAnimationFrame(frame);},[markFocus,layout.rails.lookup]);
 function jumpToWord(word:string){
  if(!profile||cell||lock.current||!wordMap.has(word))return;
  const result=revealWord(orderedRows,matches,word);if(result.index<0)return;
  const scroll=document.querySelector<HTMLElement>('.gi-scroll');
  setJump({scope:viewScope,word,origin:located?.origin??markFocus?.word??'',back:located?.back??currentPage,top:located?.top??scroll?.scrollTop??0});
  setPage(Math.floor(result.index/pagination.size));inspectTrigger.current=null;setCompactMarks(false);
 }
 function returnFromJump(){
  if(!located)return;const {back,top,origin}=located;setJump(null);setPage(back);
  requestAnimationFrame(()=>{const scroll=document.querySelector<HTMLElement>('.gi-scroll');if(scroll)scroll.scrollTop=top;const focus=rowElement(origin)?.querySelector<HTMLElement>('.mark-chip')||document.querySelector<HTMLElement>('.gi-search input');focus?.focus({preventScroll:true});});
 }
 const picked=useMemo(()=>new Set(profile?selectedPhrases(profile,selected):[]),[profile,selected]);
 const exportedProfile=useMemo(()=>{if(!exportOpen||!profile)return null;const ids=new Set(selected);return exportScope==='selected'?withEntries(profile,profile.entries.filter(e=>ids.has(e.id))):profile;},[profile,exportScope,selected,exportOpen]);
 const activeDemoteChoice=demoteByIme[target]??(defaultDemotePriority(target)?String(defaultDemotePriority(target)) as '9'|'8'|'7':'off');
 const activeDemoteNum=activeDemoteChoice==='off'?null:Number(activeDemoteChoice);
 const plan=useMemo(()=>exportedProfile?planExport(exportedProfile,target,activeDemoteNum):null,[exportedProfile,target,activeDemoteNum]);
 const shieldRows=useMemo(()=>exportedProfile&&plan?buildShieldRows(exportedProfile,plan.entries):[],[exportedProfile,plan]);
 const [fileDownload,setFileDownload]=useState<{url:string;name:string}|null>(null);
 useEffect(()=>{if(!exportedProfile||!plan?.entries.length){setFileDownload(null);return;}try{const name=target==='gboard'?'PersonalDictionary.zip':'词库-'+exportedProfile.name+'-'+(exportScope==='all'?'整库':'已选词条')+'-'+target+'.zip';const bytes=Uint8Array.from(exportPackage(exportedProfile,target,gboardLanguage==='preserve'?{}:{language:gboardLanguage==='all'?'':gboardLanguage},activeDemoteNum));const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));setFileDownload({url,name});return ()=>URL.revokeObjectURL(url);}catch(e){setFileDownload(null);toast.error(err(e));}},[exportedProfile,plan,target,gboardLanguage,exportScope,activeDemoteNum]);
 const blocked=busy||quietSaving,locked=blocked||!!cell;
 function resetFilters(){setJump(null);setQuery('');setKeyword('');setMarkFilter('all');setFilter('all');setExtra('all');setFemaleOnly(false);setShieldOnly(false);setPage(0);}
 async function acceptExternal(data:Incoming,name:string,merge:boolean){
  const cur=state.current.doc,shown=cur?.profiles.find(p=>p.id===state.current.active);if(!cur||!shown)throw new Error('请重新打开词库。');
  let next:Profile;
  if(merge){
   const result=mergeIncomingProfile(shown,data);if(!result.added&&!result.updated&&!result.mergedShields&&!result.mergedRelations)throw new Error('这些词条、关联标记与屏蔽项都已存在，无需重复导入。');
   if(cur.profiles.reduce((sum,p)=>sum+p.entries.length,0)+result.added>10000)throw new Error('全部词库合计最多可保存 10,000 条输入记录。');next=result.profile;await commit({...cur,profiles:cur.profiles.map(p=>p.id===shown.id?next:p)});
   toast.success('已并入 '+result.added+' 条输入记录'+(result.updated?'，更新 '+result.updated+' 条语言标记':'')+(result.mergedShields?'，合并 '+result.mergedShields+' 项屏蔽词':'')+(result.mergedRelations?'，合并 '+result.mergedRelations+' 组关联标记':'')+(result.duplicates?'，跳过 '+result.duplicates+' 条重复记录':''));
  }else{
   if(cur.profiles.length>=20)throw new Error('最多可保存 20 本词库。');if(cur.profiles.some(p=>p.name===name))throw new Error('已有同名词库，请换个名称。');
   const freshProfile:Profile={id:crypto.randomUUID(),name,description:data.description||'导入自'+data.label,format:data.target,inputScheme:data.inputScheme||'custom',entries:data.entries,...(data.disabledWords?{disabledWords:data.disabledWords}:{}),...(data.relations?{relations:data.relations}:{}),...(data.shields?{shields:data.shields}:{})};
   next=withEntries(freshProfile,freshProfile.entries);
   if(cur.profiles.reduce((sum,p)=>sum+p.entries.length,0)+next.entries.length>10000)throw new Error('全部词库合计最多可保存 10,000 条输入记录。请拆分后导入。');
   await commit({...cur,profiles:[...cur.profiles,next]});toast.success('已打开「'+name+'」');
  }
  switchProfile(next);setIncoming(false);
 }
 function selectWords(words:string[],on:boolean){if(!profile||locked)return;const w=new Set(picked);for(const x of words){if(on)w.add(x);else w.delete(x);}setSelected(profile.entries.filter(e=>w.has(e.phrase)).map(e=>e.id));}
 function edit(kind:Kind,word:string,el:HTMLElement,entry?:Entry){if(!profile||locked||!hasLib)return;editorTrigger.current=el;setCellError('');setCell(draftFor(profile,revision,kind,word,entry));}
 function closeCell(word?:string){const editedId=cell?.kind==='code'?cell.id:null;setCell(null);setCellError('');requestAnimationFrame(()=>{const r=word?Array.from(document.querySelectorAll<HTMLElement>('tr[data-phrase]')).find(r=>r.dataset.phrase===word):null;const trigger=editorTrigger.current;const chip=editedId&&r?Array.from(r.querySelectorAll<HTMLElement>('[data-entry-id]')).find(b=>b.dataset.entryId===editedId):null;(chip||(trigger?.isConnected&&!trigger.matches(':disabled')?trigger:null)||r?.querySelector<HTMLElement>('.gi-word')||document.querySelector<HTMLElement>('.gi-search input'))?.focus({preventScroll:true});});}
 async function saveCell(){if(!cell||lock.current)return;try{const current=state.current.doc,src=current?.profiles.find(p=>p.id===cell.profileId);if(!current||!src||cell.revision!==state.current.revision)throw new Error('词库已变化，请取消后重新编辑。');const changed=applyDraft(src,cell);await commit({...current,profiles:current.profiles.map(p=>p.id===src.id?changed:p)},true);
  if(cell.kind==='word')setMarkFocus(m=>m?.word===cell.original?{...m,word:cell.phrase.trim()}:m);
  if(cell.kind==='add'&&picked.has(cell.original))setSelected(ids=>[...ids,cell.id]);if(cell.kind==='new'){resetFilters();setSortOrder('original');}closeCell(cell.kind==='new'||cell.kind==='word'?cell.phrase.trim():cell.original);toast.success(cell.kind==='new'?'词条已添加':'修改已保存');}catch(e){if(e instanceof DataClearedError)finishClear();else setCellError(err(e));}}
 function requestWordDeletion(words:string[],el:HTMLElement,batch=false){if(!profile||locked)return;const phrases=new Set(words),ids=profile.entries.filter(e=>phrases.has(e.phrase)).map(e=>e.id);if(ids.length){deletionTrigger.current=el;setDeletion({profileId:profile.id,phrases:[...phrases],ids,batch});}}

 async function confirmWordDeletion(){const current=state.current.doc,src=current?.profiles.find(p=>p.id===deletion?.profileId);if(!deletion||!current||!src)throw new Error('当前词库已不存在。');const ids=new Set(deletion.ids),changed=withEntries(src,src.entries.filter(e=>!ids.has(e.id)));await commit({...current,profiles:current.profiles.map(p=>p.id===src.id?changed:p)});setSelected(v=>v.filter(id=>!ids.has(id)));setDeletion(null);if(sheet?.original&&deletion.phrases.includes(sheet.original)&&deletion.code===undefined)setSheet(null);if(deletion.code!==undefined)closeCell(deletion.phrases[0]);toast.success(deletion.code!==undefined?'输入码已删除':'词条已删除');}
 async function create(name:string,inputScheme:InputScheme,cloneSourceId?:string){
 const cur=state.current.doc;if(!cur)return;
 if(cur.profiles.length>=20)throw new Error('最多可保存 20 个词库。');
 if(cur.profiles.some(p=>p.name===name))throw new Error('已有同名词库，请换个名称。');
 let p:Profile;
 if(cloneSourceId){
  const src=cur.profiles.find(x=>x.id===cloneSourceId);
  if(!src)throw new Error('未找到要克隆的源词库。');
  if(cur.profiles.reduce((sum,x)=>sum+x.entries.length,0)+src.entries.length>10000)throw new Error('全部词库合计最多可保存 10,000 条输入记录，无法完成克隆。');
  const clonedEntries=src.entries.map(e=>({...e,id:crypto.randomUUID(),...(e.msMetadata?{msMetadata:[...e.msMetadata]}:{}),...(e.gboardMetadata?{gboardMetadata:e.gboardMetadata.map(g=>({...g}))}:{})}));
  const clonedRelations=src.relations?.map(r=>({...r,id:crypto.randomUUID(),phrases:[...r.phrases]}));
  const clonedShields=src.shields?Object.fromEntries(Object.entries(src.shields).map(([k,v])=>[k,normalizeShieldItems(v)])):undefined;
  p=withEntries({id:crypto.randomUUID(),name,description:`克隆自「${src.name}」`,format:src.format,inputScheme:src.inputScheme,entries:clonedEntries,...(src.disabledWords?{disabledWords:[...src.disabledWords]}:{}),...(clonedRelations?{relations:clonedRelations}:{}),...(clonedShields?{shields:clonedShields}:{})},clonedEntries);
 }else{
  p={id:crypto.randomUUID(),name,description:inputSchemes[inputScheme].label+'词库',format:exportPreferences.defaults[inputScheme],inputScheme,entries:[]};
 }
 await commit({...cur,profiles:[...cur.profiles,p]});switchProfile(p);setGuide(null);toast.success(cloneSourceId?'已克隆并打开「'+name+'」':'已创建「'+name+'」');
}
 function backup(){if(doc)download(JSON.stringify(backupDocument(doc),null,2),'词库-完整备份.json','application/json');}
 async function importBackup(file:File){try{if(file.size>64*1024*1024)throw new Error('备份文件超过 64 MB，请检查是否选错文件。');const obj=JSON.parse(await file.text());const parsed=parseBackup(obj);setRestoring(parsed);}catch(e){toast.error(e instanceof Error&&e.name!=='ZodError'&&e.name!=='SyntaxError'?e.message:'备份格式无效，或关联词不完整。请选择本站导出的 JSON 备份文件。');}}
 async function importLines(){if(!profile)return;setFormError('');try{const lines=bulk.split(/\r?\n/).filter(l=>l.trim());if(!lines.length)throw new Error('请先粘贴词条。');const entries=lines.map((l,i)=>{const cols=l.includes('\t')?l.split('\t'):l.split(/[;；]/);if(cols.length<2||cols.length>3)throw new Error(`第 ${i+1} 行：输入码与词条之间请用分号（; / ；）或 Tab 分隔。`);const code=normalizeCode(profile.inputScheme&&profile.inputScheme!=='custom'?cols[0].trim():cols[0],profile.inputScheme),message=codeError(code,profile.inputScheme);if(message)throw new Error(`第 ${i+1} 行：${message}`);const phrase=cols[1].trim(),sameWord=profile.entries.filter(entry=>entry.phrase===phrase);return entrySchema.parse({id:crypto.randomUUID(),code,phrase,priority:cols[2]?.trim()?Number(cols[2].trim()):1,enabled:!sameWord.length||sameWord.some(entry=>entry.enabled)});});const existing=new Set(profile.entries.map(e=>JSON.stringify([e.code,e.phrase])));const added=entries.filter(e=>{const key=JSON.stringify([e.code,e.phrase]);if(existing.has(key))return false;existing.add(key);return true;});if(!added.length)throw new Error('所有词条已存在，无需重复导入。');await changeEntries([...added,...profile.entries]);setImportOpen(false);setBulk('');toast.success(`已添加 ${added.length} 条，跳过 ${entries.length-added.length} 条重复项`);}catch(e){setFormError(err(e));}}
 if(cleared)return <main className="loading-screen cleared-screen"><span className="brand-mark"><ShieldCheck size={28}/></span><h1>词库数据已清除</h1><p>{storageMode==='memory'?'当前临时会话已清空。':'此处保存的方案、词条及排序已清除。'}</p><p>可以关闭此页面，并删除本地使用包文件夹。</p><Button disabled={busy} onClick={()=>{setBusy(true);void repository.restart().then(load).catch(e=>setError(err(e))).finally(()=>setBusy(false));}}>重新打开默认词库</Button>{error&&<p role="alert">{error}</p>}</main>;
 if(!doc)return <main className="loading-screen"><span className="brand-mark"><Flower2 size={28}/></span><h1>多平台输入法自定义词库导出器</h1>{error?<><p role="alert">{error}</p><Button onClick={load}>重新载入</Button><Button variant="outline" onClick={()=>download(repository.recoveryText(),'词库恢复数据.json','application/json')}>下载原始保存数据</Button><Button variant="outline" onClick={()=>void repository.startTemporary().then(()=>load())}>在临时会话中打开默认词库</Button></>:<><Loader2 className="animate-spin"/><p>正在载入词库…</p></>}</main>;
 if(!profile)return null;
 const {directory,lookup,canDirectory,canLookup}=layout.rails;
 const setLookupCode=(code:string)=>setInspected({book:profile.id,code});
 const lookupProps={profile,code:inspected?.book===profile.id?inspected.code:'',setCode:setLookupCode,locked,located:located?.word,jump:jumpToWord,openRank:()=>setRankOpen(true)};
 const openDirectory=()=>{if(canDirectory&&layout.prefs.hideDirectory){layout.foldDirectory(false);}else{setCat('all');setShelf(true);}};
 const openLookup=()=>{if(canLookup&&layout.prefs.hideLookup){layout.foldLookup(false);}else{setLookupOpen(true);}};
 const openMarkView=(focus:MarkFocus|null,el:HTMLElement)=>{if(locked)return;inspectTrigger.current=el;if(focus)setMarkFocus(focus);if(lookup)return;if(canLookup&&layout.prefs.hideLookup)layout.foldLookup(false);else setCompactMarks(true);};
 const activeMark=markFocus&&wordMap.has(markFocus.word)?markFocus:null;
 const relationProps={relations:profile.relations||[],wordIndex:wordRelations,wordMap,focus:activeMark,located:located?.word,busy:locked,choose:setMarkFocus,jump:jumpToWord,edit:(word:string,el:HTMLElement)=>{const back=compactMarks?(inspectTrigger.current||el):el;inspectTrigger.current=null;setCompactMarks(false);openRelations([word],back);},manageAll:(el:HTMLElement)=>{inspectTrigger.current=null;setCompactMarks(false);openRelations([],el);}};
 const desktopFormats:Format[]=['microsoft','sogou','qq','apple'];
 const mobileFormats:Format[]=['gboard','mobile','iflytek'];
 const shortFormatNames:Record<Format,string>={microsoft:'微软拼音',sogou:'电脑搜狗',qq:'电脑 QQ',apple:'苹果文本替换',gboard:'Gboard',mobile:'手机搜狗',iflytek:'手机讯飞'};
 const allowedTargets=exportTargets[category(profile)];
 const allowedDesktop=desktopFormats.filter(id=>allowedTargets.includes(id));
 const allowedMobile=mobileFormats.filter(id=>allowedTargets.includes(id));
 const supportsDemote=['microsoft','sogou','qq'].includes(target);
 const exportStrategy=(()=>{
  if(!shieldRows.length)return null;
  const n=shieldRows.length;
  if(!supportsDemote){
   const text=target==='apple'?'苹果文本替换不含候选位字段，不写入屏蔽项；同码导出优先级最高的一条正选词，靠精确匹配抢占首候选。':target==='gboard'?'Gboard 不含候选位字段，不写入屏蔽项；导出后靠精确快捷码优先推荐正选词，遇到旧候选可顺手长按拖入移除。':target==='mobile'?'手机搜狗常用语固定排第 2 位且不支持写入屏蔽项；正选词按优先级排列导出，日常可长按删除自造或联想旧词。':'手机讯飞仅导入纯词语，不含输入码与候选位，不写入屏蔽项；遇到旧联想词可长按选择「不再推荐」。';
   return {title:'屏蔽项策略 · 仅导出清单',text,amber:true};
  }
  if(activeDemoteChoice==='off'){
   return {title:'屏蔽项策略 · 当前未写入',text:'已关闭屏蔽项后置写入，仅导出自定义词并随包附带 屏蔽清单.txt，自定义词保留原优先级。',amber:true};
  }
  if(target==='microsoft'){
   return {title:`屏蔽项策略 · 自动后置至第 ${activeDemoteChoice} 位`,text:`已将 ${n} 组屏蔽项优先级设为 ${activeDemoteChoice}（微软拼音已实测候选词数小于 ${activeDemoteChoice} 时可压至第二页），自定义词将保留原优先级。`,amber:false};
  }
  return {title:`屏蔽项策略 · 实验性后置至第 ${activeDemoteChoice} 位`,text:`已将 ${n} 组屏蔽项优先级设为 ${activeDemoteChoice}（实验性支持，如出现重复候选可切换为「不写入」），自定义词将保留原优先级。`,amber:true};
 })();
 const filteredExportPreview=(()=>{
  const list=plan?.entries||[];
  const q=exportPreviewQuery.trim().toLowerCase();
  return q?list.filter(e=>e.phrase.toLowerCase().includes(q)||e.code.toLowerCase().includes(q)):list;
 })();
 return <div style={{'--rg-width':layout.actual+'px','--work-outer':(guide==='read'&&!tour?layout.actual:layout.rails.outer)+'px'} as CSSProperties} className={'gi-app rg-app flow-app'+(guide==='read'&&!tour?' rg-reading':'')} data-scrolled={scrolled||undefined} aria-busy={blocked} onClickCapture={e=>{if(quietLock.current){e.preventDefault();e.stopPropagation();}}}>
 <Toaster position="top-center" richColors theme={display.resolved}/>
 <header className="gi-top"><div className="rg-top-inner"><div className="gi-brand"><BookOpen size={30} strokeWidth={1.65} aria-hidden="true"/>词库编辑器</div><div className="gi-actions"><span className="gi-local" role="status" title="词库自动保存在当前浏览器"><Save size={17}/>{cell&&!blocked?'尚未保存':busy||quietSaveVisible?'保存中…':storageMode==='memory'?'临时会话':'本地保存'}</span>
 <Popover.Root open={help} onOpenChange={setHelp}><Popover.Trigger asChild><button className="gi-quiet" disabled={locked} ref={helpButton}><CircleHelp size={17}/>使用指北</button></Popover.Trigger><Popover.Portal><Popover.Content className="help-popover help-dir-popover" align="end" sideOffset={8} collisionPadding={12} onCloseAutoFocus={event=>{event.preventDefault();if(!tour&&!guide)helpButton.current?.focus({preventScroll:true});}}><div className="help-pop-head"><strong>使用指北</strong><span>已看 {seenChapters.length} / {GUIDE_CHAPTERS.length} 节</span></div><div className="help-dir-scroll">{GUIDE_GROUPS.map(group=>{const list=GUIDE_CHAPTERS.filter(c=>c.group===group);const doneCnt=list.filter(c=>seenChapters.includes(c.id)).length;return <section key={group} className="help-dir-group"><div className="help-dir-group-head"><h4>{group}<em>{doneCnt}/{list.length}</em></h4><button type="button" className="help-dir-play-group" onClick={()=>{setHelp(false);setTourSession({mode:'group',group});}}>连播本章</button></div><div className="help-dir-items">{list.map(ch=>{const seen=seenChapters.includes(ch.id);return <button key={ch.id} type="button" className={'help-dir-item'+(seen?' is-seen':'')} onClick={()=>{setHelp(false);setTourSession({mode:'single',chapterId:ch.id});}}><span>{ch.title}</span><small>{seen?'✓ 已看':`${ch.steps.length} 步`}</small></button>;})}</div></section>;})}</div><div className="help-pop-actions"><button type="button" className="pw-primary" onClick={()=>{setHelp(false);setTourSession({mode:'immersion'});}}>沉浸连播全部</button><button type="button" className="flow-outline" onClick={()=>{setHelp(false);setGuide('read');}}>编码与优先级技巧</button></div></Popover.Content></Popover.Portal></Popover.Root><button className="gi-quiet pw-settings" ref={settingsButton} disabled={locked} onClick={()=>setSettingsOpen(true)}><Settings size={17}/>设置</button></div></div></header>
 {storageMode==='memory'&&<div className="storage-warning" role="alert">当前修改仅保留到本次会话结束，关闭前请在「设置 → 备份与恢复」下载完整备份。</div>}
 {guide&&<GuidePage hidden={tour} key={guide} create={guide==='new'} initial={guide==='new'?(cat==='all'?'pinyin':cat):category(profile)} target={exportPreferences.defaults[category(profile)]} profiles={doc.profiles} activeId={profile.id} back={()=>setGuide(null)} busy={blocked} save={create}/>}
 {(guide!=='read'||tour)&&<div className="work-spread" data-left={directory} data-right={lookup}>
 {directory&&<BookDirectory profiles={doc.profiles} active={profile.id} locked={locked} canCreate={doc.profiles.length<20} filter={cat} setFilter={setCat} choose={p=>{if(p.id!==profile.id)switchProfile(p);}} manage={()=>setManage(true)} onImport={()=>setIncoming(true)} onCreate={()=>{setGuide('new');}}/>}
 <main className="gi-pad" aria-label="词条管理">
 <section className="flow-current" aria-label="当前词库">
 <div className="flow-current-text"><div className="flow-eyebrow"><LibraryBig size={14}/><span>{builtIns.has(profile.id)?'内置词库':'我的词库'}</span></div>
 <div className="flow-title"><h1>{profile.name}</h1>{!directory&&<button className="flow-switch" disabled={locked} onClick={openDirectory}>切换词库<ChevronDown size={14}/></button>}</div>
 <p>{profile.description}</p></div><div className="flow-main-actions"><button className="flow-export" disabled={locked||!all.length} onClick={()=>{setTarget(exportPreferences.defaults[category(profile)]);setExportScope('all');setExportOpen(true);}}><Download size={17}/>导出这本词库</button>
 {!directory&&<div className="flow-alt"><button disabled={locked} onClick={()=>setIncoming(true)}><Upload size={14}/>导入词库</button><span aria-hidden="true"/><button disabled={locked||doc.profiles.length>=20} onClick={()=>{setGuide('new');}}><Plus size={15}/>新建词库</button></div>}</div></section>
 <section className="flow-table-head" aria-label="词表工具"><div className="flow-count"><h2>词表</h2><span>{all.length} 个词条<i>·</i>{profile.entries.filter(e=>e.code).length} 个输入码</span></div>
 <div className="gi-toolbar"><div className="gi-actions"><button disabled={locked} onClick={e=>startSheet(undefined,e.currentTarget)}><Plus size={15}/>新增词条</button>
 <button disabled={locked} onClick={()=>{setImportOpen(true);setFormError('');}}>批量添加</button>{!directory&&<button className="pw-library-button" disabled={locked} onClick={()=>setManage(true)}><Settings2 size={14}/>词库管理</button>}{!lookup&&<button className="pw-library-button" disabled={locked} onClick={openLookup}><Search size={14}/>同码查询</button>}{!lookup&&<button type="button" className="pw-library-button" disabled={locked} onClick={e=>openMarkView(null,e.currentTarget)}><Link2 size={14}/>关联词条</button>}</div></div></section>
 <div className="flow-pad-sticky" ref={padStickyRef}>
 <section className="gi-filters flow-filters" aria-label="搜索与筛选"><form className="flow-search-row" role="search" onSubmit={e=>{e.preventDefault();setQuery(keyword);setPage(0);}}>
 <label className="rg-search-field"><span className="sr-only">搜索词条</span><span className="gi-search"><Search size={16} aria-hidden="true"/><input type="search" aria-label="搜索词语或输入码" placeholder="搜索词语或输入码" autoComplete="off" disabled={locked||!hasLib} value={keyword} onChange={e=>{setKeyword(e.target.value);if(!(e.nativeEvent as InputEvent).isComposing){setQuery(e.target.value);setPage(0);}}} onCompositionEnd={e=>{setQuery(e.currentTarget.value);setPage(0);}} onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229))e.preventDefault();}}/>{keyword&&<button type="button" aria-label="清空搜索" onClick={()=>{setKeyword('');setQuery('');setPage(0);}}><X size={13}/></button>}</span></label> <div className="pw-filter-options" aria-label="筛选条件"><button type="button" disabled={locked||!hasLib} aria-pressed={extra==='shared'} aria-label="与其它词条同码" title="与其它词条同码" onClick={()=>{setExtra(extra==='shared'?'all':'shared');setPage(0);}}>同码词条</button><button type="button" disabled={locked||!hasLib} aria-pressed={femaleOnly} onClick={()=>{setFemaleOnly(!femaleOnly);setPage(0);}}>含女字部件</button><button type="button" disabled={locked||!hasLib} aria-pressed={shieldOnly} onClick={()=>{setShieldOnly(!shieldOnly);setPage(0);}}>含屏蔽项</button></div></form><div className="flow-filter-row"><label>词条状态<select aria-label="词条状态筛选" value={filter} disabled={locked||!hasLib} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="all">全部</option><option value="on">启用</option><option value="off">停用</option></select></label> <label>关联标记<select aria-label="关联标记筛选" value={markFilter} disabled={locked||!hasLib} onChange={e=>{setMarkFilter(e.target.value);setPage(0);}}><option value="all">全部</option><option value="marked">已标记</option><option value="none">未标记</option>{Object.entries(relationKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label> <label className="rg-sort">排序<select aria-label="排列顺序" value={sortOrder} disabled={locked||!hasLib} onChange={e=>{setSortOrder(e.target.value);setPage(0);}}><option value="original">原有顺序</option><option value="code">输入码 A → Z</option><option value="code-desc">输入码 Z → A</option></select></label>
 {(()=>{const dirty=Boolean(query||extra!=='all'||femaleOnly||shieldOnly||filter!=='all'||markFilter!=='all'||sortOrder!=='original');return <button type="button" className={'flow-reset'+(dirty?' is-active':'')} disabled={locked||!hasLib||!dirty} title={dirty?'重置全部搜索、筛选与排序':'当前未启用筛选'} onClick={()=>{resetFilters();setSortOrder('original');}}>重置</button>;})()}</div></section>
 </div>
 {hasLib?<>{picked.size>0&&<div className="gi-selection"><span className="rg-picked" aria-hidden="true"><Check size={14}/></span><strong>已选 {picked.size} 个词条</strong>
 <DropdownMenu.Root><DropdownMenu.Trigger asChild><button ref={batchRef} disabled={locked}>批量操作<ChevronDown size={13}/></button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content className="app-menu" align="start" sideOffset={4}>
 <DropdownMenu.Item onSelect={()=>{if(batchRef.current)openRelations([...picked],batchRef.current);}}>标记关联</DropdownMenu.Item><DropdownMenu.Item onSelect={()=>void safe(()=>changeStatus([...picked],true))}>启用词条</DropdownMenu.Item><DropdownMenu.Item onSelect={()=>void safe(()=>changeStatus([...picked],false))}>停用词条</DropdownMenu.Item><DropdownMenu.Item onSelect={()=>{setTarget(exportPreferences.defaults[category(profile)]);setExportScope('selected');setExportOpen(true);}}>导出已选词条</DropdownMenu.Item><DropdownMenu.Separator/><DropdownMenu.Item className="danger-menu-item" onSelect={()=>{if(batchRef.current)requestWordDeletion([...picked],batchRef.current,true);}}>批量删除</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
 <button disabled={locked} onClick={()=>setSelected([])}>取消选择</button><small className="rg-selection-tip">单击词条选择 · 双击改名</small></div>}
 {located&&<div className="locate-bar"><span role="status"><MapPin size={14}/>{view.outside?'临时显示筛选外的词条：':'已定位：'}<b>{located.word}</b></span><button type="button" disabled={locked} onClick={returnFromJump}><CornerUpLeft size={13}/>返回原位置</button></div>}
 <GridCells located={located?.word} markFocus={activeMark} inspectMark={openMarkView} compactMarks={!lookup} inspect={setLookupCode} layout={layout} remove={(w,el)=>requestWordDeletion([w],el)} key={profile.id} rows={rows} selected={picked} marks={wordRelations} paused={paused} busy={blocked} draft={cell} error={cellError} select={selectWords} open={edit} patch={v=>{setCell(d=>d?{...d,...v}:d);setCellError('');}} save={()=>void saveCell()} cancel={()=>{if(!lock.current)closeCell(cell?.original);}} shields={profile.shields} editShield={(w,el)=>startSheet(w,el,true)} status={(w,on)=>void safe(()=>changeStatus([w],on))} full={startSheet} relations={(w,el)=>openRelations([w],el)}/>
 {!rows.length&&cell?.kind!=='new'&&<div className="gi-empty">{all.length?<><p>没有符合条件的词条。</p><button className="gi-quiet" onClick={resetFilters}>清除筛选</button></>:<><p>这本词库还没有词条。</p><button className="flow-outline" disabled={locked} onClick={e=>startSheet(undefined,e.currentTarget)}>添加第一个词条</button></>}</div>}
 <GridFooter layout={layout} editing={!!cell} total={all.length} match={matches.length} size={pagination.size} failed={pagination.saveFailed} page={currentPage} pages={pageCount} locked={locked} onPage={n=>{setJump(null);setPage(n);resetScroll();}} onSize={n=>{setPage(Math.floor(currentPage*pagination.size/n));pagination.choose(n);}}/>
 </>:<div className="gi-empty"><p>还没有这个类型的词库。</p><button className="gi-quiet" disabled={doc.profiles.length>=20} onClick={()=>setGuide('new')}>在此类型新建词库</button></div>}</main>
 {lookup&&<div className="right-tools" ref={rightTools}>{!lookupOpen&&<CodeLookup {...lookupProps}/>}
 {!compactMarks&&<RelatedPanel {...relationProps}/>}</div>}</div>}
 {compactMarks&&<CompactRelations {...relationProps} close={()=>setCompactMarks(false)} returned={()=>{if(inspectTrigger.current?.isConnected)inspectTrigger.current.focus({preventScroll:true});}}/>}
 {lookupOpen&&<CompactLookup {...lookupProps} close={()=>setLookupOpen(false)}/>}
 {shelf&&<Shelf profiles={doc.profiles} active={profile.id} filter={cat} setFilter={setCat} close={()=>setShelf(false)} choose={p=>{if(p.id!==profile.id)switchProfile(p);setShelf(false);}}/>}
 {incoming&&<IncomingLexicon initialMode={incomingMode} current={profile.name} names={doc.profiles.map(p=>p.name)} busy={blocked} canNew={doc.profiles.length<20} close={()=>setIncoming(false)} save={acceptExternal}/>}
 {manage&&<LibraryPanel key={profile.id} initialTab={manageTab} profiles={doc.profiles} p={profile} busy={blocked} close={()=>setManage(false)} select={p=>{if(p.id!==profile.id||!hasLib)switchProfile(p);}} move={(id,t,after)=>void safe(()=>moveProfile(id,t,after))} remove={setDeletingProfile} rename={renameProfile} saveDescription={async(id,description)=>{await commit({...doc,profiles:doc.profiles.map(p=>p.id===id?{...p,description:description.trim()}:p)});toast.success('词库简介已保存');}} restore={scope=>{setBuiltinError('');setBuiltinRestore({scope,revision:state.current.revision});}} canUndoRestore={!!builtinUndo&&builtinUndo.revision===revision} undoRestore={async()=>{if(builtinUndo)await undoBuiltins(builtinUndo);}}
 template={async(profileId,scheme)=>{const targetProf=doc.profiles.find(x=>x.id===profileId);if(!targetProf)return;const invalid=targetProf.entries.find(e=>codeError(e.code,scheme));if(invalid)throw new Error('「'+invalid.phrase+'」的输入码不符合此编码类型，请先修改或选择自定义。');await commit({...doc,profiles:doc.profiles.map(p=>p.id===targetProf.id?{...p,inputScheme:scheme}:p)});if(targetProf.id===profile.id)setCat(v=>v==='all'?'all':scheme);toast.success(`「${targetProf.name}」的编码类型已保存`);}}/>}
 <Dialog open={rankOpen} onOpenChange={v=>{if(!blocked)setRankOpen(v);}}><DialogContent className="flow-dialog rank-modal"><DialogHeader><DialogTitle>管理同码词条</DialogTitle><DialogDescription>当前词库：{profile.name}</DialogDescription></DialogHeader><RankDialog p={profile} busy={blocked} save={async rank=>{await changeEntries(profile.entries.map(e=>rank[e.id]!==undefined?{...e,priority:rank[e.id]}:e));}}/></DialogContent></Dialog>
 {sheet&&<PhraseSheet key={sheet.profileId+'|'+(sheet.original===undefined?'new':'w:'+sheet.original)+'|'+(sheet.expandShield?'1':'0')} profile={profile} original={sheet.original} expandShield={sheet.expandShield} busy={blocked} close={()=>{setSheet(null);closeCell(sheet.original);}} save={saveSheet} remove={(w,el)=>requestWordDeletion([w],el)} openExisting={w=>startSheet(w)}/>}
 {relationPhrases&&<RelationsDialog profile={profile} initialPhrases={relationPhrases} busy={busy} onSave={saveRelations} onClear={clearRelations} onUndoClear={undoClearRelations} undoCount={relationUndo[profile.id]?.length||0} onClose={()=>setRelationPhrases(null)} onFind={phrase=>{relationTrigger.current=null;setRelationPhrases(null);jumpToWord(phrase);}} onReturnFocus={()=>{if(relationTrigger.current?.isConnected)relationTrigger.current.focus();}}/>}

 <AlertDialog open={!!deletion} onOpenChange={open=>{if(!open&&!busy)setDeletion(null);}}><AlertDialogContent onCloseAutoFocus={event=>{event.preventDefault();if(deletionTrigger.current?.isConnected)deletionTrigger.current.focus();else document.querySelector<HTMLInputElement>('.gi-search input')?.focus();}}><AlertDialogHeader><AlertDialogTitle>{deletion?.code!==undefined?'删除输入码「'+(deletion.code||'无输入码')+'」？':deletion?.batch?'批量删除这 '+deletion.phrases.length+' 个词条？':'删除词条「'+(deletion?.phrases[0]||'')+'」？'}</AlertDialogTitle><AlertDialogDescription>{deletion?.code!==undefined?'只删除「'+deletion.phrases[0]+'」的这个输入码；其它输入码和标记会保留。':'将删除所选词条的全部 '+(deletion?.ids.length||0)+' 个输入码，同时清理相应标记。删除后不能直接撤销。'}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>取消</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={busy} onClick={event=>{event.preventDefault();void safe(confirmWordDeletion);}}>确认删除</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <AlertDialog open={!!deletingProfile} onOpenChange={open=>{if(!open&&!busy)setDeletingProfile(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>删除词库「{doc.profiles.find(p=>p.id===deletingProfile)?.name}」？</AlertDialogTitle><AlertDialogDescription>将删除这个方案及其中的 {doc.profiles.find(p=>p.id===deletingProfile)?.entries.length} 条记录，其它方案不受影响。删除后可通过之前下载的 JSON 备份恢复。</AlertDialogDescription></AlertDialogHeader><button className="text-action" onClick={backup}>先下载完整备份</button><AlertDialogFooter><AlertDialogCancel disabled={busy}>取消</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();void safe(removeProfile);}}>删除整个词库</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <Dialog open={exportOpen} onOpenChange={open=>{setExportOpen(open);if(open){setExportRightTab('steps');setExportShieldOpen(true);setExportPreviewQuery('');}}}><DialogContent className="export-dialog trial-export export-split-dialog"><DialogHeader><DialogTitle>{exportScope==='all'?'导出当前词库':'导出已选词条'}</DialogTitle><DialogDescription>{profile.name} · {inputSchemes[category(profile)].label}词库</DialogDescription></DialogHeader><div className="export-split-body"><div className="export-col-left"><div className="export-ime-groups">{allowedDesktop.length>0&&<div className="export-ime-group"><span className="export-ime-group-label">桌面端输入法</span><div className="export-ime-pills">{allowedDesktop.map(id=><button key={id} type="button" className={'export-ime-pill'+(target===id?' is-active':'')} onClick={()=>setTarget(id)}>{shortFormatNames[id]}{category(profile)==='wubi'?' · 快捷码':''}</button>)}</div></div>}{allowedMobile.length>0&&<div className="export-ime-group"><span className="export-ime-group-label">移动端输入法</span><div className="export-ime-pills">{allowedMobile.map(id=><button key={id} type="button" className={'export-ime-pill'+(target===id?' is-active':'')} onClick={()=>setTarget(id)}>{shortFormatNames[id]}{category(profile)==='wubi'?' · 快捷码':''}</button>)}</div></div>}</div>{category(profile)==='wubi'&&<p className="export-inline-hint">{exportCategoryNotes.wubi}</p>}{target==='gboard'&&<label className="export-lang-field"><span>Gboard 词条语言</span><Select value={gboardLanguage} onValueChange={setGboardLanguage}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="preserve">保留原语言；新词条使用简体中文</SelectItem><SelectItem value="zh-CN">全部设为简体中文</SelectItem><SelectItem value="zh-TW">全部设为繁体中文</SelectItem><SelectItem value="en-US">全部设为英语</SelectItem><SelectItem value="all">全部设为所有语言</SelectItem></SelectContent></Select></label>}<div className="export-summary-bar"><div className="export-summary-metrics"><span>词条 <b>{new Set(plan?.entries.map(e=>e.phrase)).size}</b></span><i>·</i><span>{target==='iflytek'?'仅导出词语':<>输入码 <b>{plan?.entries.filter(e=>e.code).length||0}</b></>}</span>{shieldRows.length>0&&<><i>·</i><span>屏蔽项 <b>{shieldRows.length}</b></span></>}</div>{supportsDemote&&shieldRows.length>0&&<label className="export-prio-inline"><span>后置优先级</span><select aria-label="屏蔽项后置优先级" value={activeDemoteChoice} onChange={e=>setDemoteByIme(prev=>({...prev,[target]:e.target.value as '9'|'8'|'7'|'off'}))}><option value="9">{target==='microsoft'?'9（默认）':'9'}</option><option value="8">8</option><option value="7">7</option><option value="off">{target==='microsoft'?'不写入':'不写入（默认）'}</option></select></label>}</div>{shieldRows.length>0&&<div className={'export-shield-box'+(exportShieldOpen?' is-open':'')}><button type="button" className="export-shield-head" aria-expanded={exportShieldOpen} onClick={()=>setExportShieldOpen(v=>!v)}><span className="export-acc-left"><span className="export-acc-arrow">▸</span><span>{target==='gboard'?'屏蔽清单（按输入码）':'随包附带：屏蔽清单.txt'}</span></span><span className="export-acc-meta">共 {shieldRows.length} 组</span></button>{exportShieldOpen&&<div className="export-shield-body"><ul className="export-shield-rows">{shieldRows.slice(0,4).map(row=><li key={row.code}><code>{row.code}</code><span>{row.words.join('、')}</span></li>)}</ul>{shieldRows.length>4&&<p className="export-shield-more">仅预览前 4 组，复制或下载包含全部 {shieldRows.length} 组。</p>}<div className="export-shield-actions"><button type="button" className="flow-outline" onClick={()=>{const text=plan?.shieldListText||'';if(!text)return;if(navigator.clipboard?.writeText){void navigator.clipboard.writeText(text).then(()=>toast.success('已复制屏蔽清单'),()=>toast.error('复制失败，请下载文件'));}else{download(text,'屏蔽清单.txt','text/plain;charset=utf-8');toast.success('已下载 屏蔽清单.txt');}}}>复制清单</button><button type="button" className="flow-outline" onClick={()=>{if(!plan?.shieldListText)return;download(plan.shieldListText,'屏蔽清单.txt','text/plain;charset=utf-8');toast.success('已下载 屏蔽清单.txt');}}>下载 屏蔽清单.txt</button></div></div>}</div>}</div><div className="export-col-right"><div className="export-right-tabs"><button type="button" className={exportRightTab==='steps'?'is-active':undefined} onClick={()=>setExportRightTab('steps')}>导入步骤</button><button type="button" className={exportRightTab==='preview'?'is-active':undefined} onClick={()=>setExportRightTab('preview')}>预览与说明{plan?.excluded.length?` (${plan.excluded.length})`:''}</button></div>{exportRightTab==='steps'?<>{exportStrategy&&<div className={'export-callout'+(exportStrategy.amber?' is-amber':'')}><div className="export-callout-head"><span>{exportStrategy.title}</span></div><p>{exportStrategy.text}</p></div>}<div className="export-steps-sec"><span className="export-steps-heading">下载后怎么用</span><ol className="export-steps-list">{exportSteps[target].map(step=><li key={step}>{step}</li>)}</ol></div><p className="export-right-footnote">默认目标来自「设置」，本次更换只影响这次导出。</p></>:<div className="export-preview-pane"><input type="search" className="export-preview-search" value={exportPreviewQuery} onChange={e=>setExportPreviewQuery(e.target.value)} placeholder="筛选导出词条或输入码…" aria-label="筛选导出词条或输入码"/><div className="export-preview-meta"><span>{exportPreviewQuery.trim()?`匹配 ${filteredExportPreview.length} 条`:`预览前 ${Math.min(30,filteredExportPreview.length)} 条`}</span><span>共 {plan?.entries.length||0} 条</span></div><div className="export-preview-rows">{filteredExportPreview.length?filteredExportPreview.slice(0,30).map(e=><div className="export-preview-row" key={e.id}><span>{e.phrase}</span>{target!=='iflytek'&&<span className="export-preview-code"><code>{e.code||'无快捷码'}</code>{supportsDemote&&<span className="export-preview-prio">{e.priority}</span>}</span>}</div>):<div className="export-preview-row is-empty">无匹配词条</div>}</div>{!!plan?.excluded.length&&<details className="export-excluded-box"><summary>未导出的词条（{plan.excluded.length} 条）</summary><div className="exclusions-list">{plan.excluded.map(({entry,reason},i)=><p key={i}><b>{entry.phrase}</b> <code>{entry.code}</code><br/><span>{reason}</span></p>)}</div></details>}{!!plan?.notes.length&&<div className="export-limit-box">{plan.notes.map(n=><p key={n}>{n}</p>)}</div>}</div>}</div></div><DialogFooter className="export-split-foot"><span className="export-foot-note">本地离线生成，不修改当前词库</span><div className="export-foot-btns"><Button variant="outline" onClick={()=>setExportOpen(false)}>返回词表</Button>{fileDownload?<a className="trial-download" href={fileDownload.url} download={fileDownload.name}><Download size={16}/>{target==='gboard'?'下载 Gboard 词库':'下载输入法包'}</a>:<Button disabled>下载输入法包</Button>}</div></DialogFooter></DialogContent></Dialog>
 <Dialog open={importOpen} onOpenChange={v=>{if(!busy)setImportOpen(v);}}><DialogContent className="import-dialog"><DialogHeader><DialogTitle>批量添加词条</DialogTitle><DialogDescription>添加到「{profile.name}」。每行一个输入码和词条，用分号（; / ；）分隔，也兼容 Tab 粘贴。</DialogDescription></DialogHeader><div className="form-stack"><label>词条文本<textarea value={bulk} onChange={e=>setBulk(e.target.value)} placeholder={schemeFor(profile).sample} rows={6} disabled={busy}/></label><small>第三列可填优先级，省略时为 1。相同输入码与词条会跳过。</small>{formError&&<p className="form-error" role="alert">{formError}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setImportOpen(false)}>取消</Button><Button disabled={busy||!bulk.trim()} onClick={()=>void importLines()}>添加到当前词库</Button></DialogFooter></div></DialogContent></Dialog>

 {builtinRestore&&<RestoreBuiltins scope={builtinRestore.scope} profiles={doc.profiles} busy={blocked} error={builtinError} close={()=>setBuiltinRestore(null)} confirm={()=>void confirmBuiltinRestore()} backup={backup}/>}
 <input type="file" accept=".json,application/json" ref={backupInput} hidden onChange={e=>{const file=e.target.files?.[0];if(file)void importBackup(file);e.target.value='';}}/>
 <AlertDialog open={!!restoring} onOpenChange={open=>{if(!open)setRestoring(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>用备份替换全部词库？</AlertDialogTitle><AlertDialogDescription>备份包含 {restoring?.profiles.length} 个词库、{restoring?.profiles.reduce((n,p)=>n+p.entries.length,0)} 条词条。恢复将替换当前全部词库，建议先下载当前备份。</AlertDialogDescription></AlertDialogHeader><button className="text-action" onClick={backup}>下载当前完整备份</button><AlertDialogFooter><AlertDialogCancel disabled={busy}>取消</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();void safe(async()=>{if(restoring){await commit(restoring);switchProfile(restoring.profiles[0]);setRelationUndo({});setRestoring(null);setImportOpen(false);setSettingsOpen(false);toast.success('词库已恢复');}});}}>替换并恢复</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 {tourSession&&<Walkthrough mode={tourSession.mode} chapterId={tourSession.chapterId} group={tourSession.group} fontSize={tourFontSize} onFontSize={changeTourFont} onSelectSingleChapter={id=>setTourSession({mode:'single',chapterId:id})} onChapterComplete={markChapterSeen} onScene={applyTourScene} onOpenDirectory={()=>{endTour();setHelp(true);}} close={endTour} onReturnFocus={returnTourFocus}/>}
 <Dialog open={welcomeGuide} onOpenChange={open=>{if(!open){setWelcomeGuide(false);markTourV2Seen();}}}><DialogContent className="flow-dialog welcome-guide-dlg"><DialogHeader><DialogTitle>1.8.0 新版「使用指北」已上线</DialogTitle><DialogDescription>重构为实时蒙版分步演示，支持全篇沉浸连播、按章连播与按节单播。</DialogDescription></DialogHeader><p className="welcome-guide-copy">点击「开始体验」将连播「一、界面介绍」与「二、使用说明·基础版」（结尾可选择继续看进阶版）；之后随时可在顶部「使用指北」按章节重播。</p><div className="pw-tour-font-row" role="group" aria-label="指北阅读字号"><span>指北字号</span><div className="pw-tour-font-pills">{([['md','小'],['lg','中'],['xl','大']] as [TourFontSize,string][]).map(([k,lbl])=><button key={k} type="button" className={tourFontSize===k?'is-active':undefined} aria-pressed={tourFontSize===k} onClick={()=>changeTourFont(k)}>{lbl}</button>)}</div></div><DialogFooter><Button variant="outline" onClick={()=>{setWelcomeGuide(false);markTourV2Seen();}}>先自己逛逛</Button><Button onClick={()=>{setWelcomeGuide(false);markTourV2Seen();setTourSession({mode:'immersion'});}}>开始体验</Button></DialogFooter></DialogContent></Dialog>
 <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}><DialogContent className="settings-dialog" onCloseAutoFocus={event=>{event.preventDefault();settingsButton.current?.focus();}}><DialogHeader><DialogTitle>设置</DialogTitle><DialogDescription>导出偏好、显示模式与词库数据管理。</DialogDescription></DialogHeader><SettingsContent initialTab={settingsTab} displayMode={display.mode} onDisplayMode={display.choose} saveFailed={display.saveFailed} exportDefaults={exportPreferences.defaults} onExportDefault={exportPreferences.choose} exportSaveFailed={exportPreferences.saveFailed} currentScheme={category(profile)} onBackup={backup} onRestore={()=>backupInput.current?.click()} profileCount={doc.profiles.length} onClear={()=>{setClearConfirmed(false);setClearOpen(true);}} clearButtonRef={clearButton} busy={busy} storageMode={storageMode}/></DialogContent></Dialog>
 <AlertDialog open={clearOpen} onOpenChange={open=>{if(!open&&!busy){setClearOpen(false);setClearConfirmed(false);}}}><AlertDialogContent className="clear-confirm-dialog" onCloseAutoFocus={event=>{event.preventDefault();clearButton.current?.focus();}}><AlertDialogHeader><AlertDialogTitle>清除全部词库数据？</AlertDialogTitle><AlertDialogDescription>{storageMode==='memory'?'本次仅清除当前临时会话中的全部词库数据。':'此操作将清空当前浏览器中保存的全部词库，无法直接撤销。'}</AlertDialogDescription></AlertDialogHeader><div className="confirm-summary"><div className="confirm-summary-grid"><div><span>将清除词库</span><strong>{doc.profiles.length} 本</strong></div><div><span>将清除记录</span><strong>{doc.profiles.reduce((n,p)=>n+p.entries.length,0)} 条</strong></div></div><p>包含所有自定义修改、排序与关联标记；已下载的 JSON 备份及显示/导出偏好保留。</p><button type="button" className="text-action" onClick={backup} disabled={busy}><Download size={14}/>先下载完整 JSON 备份</button></div><label className="confirm-guard"><input type="checkbox" checked={clearConfirmed} disabled={busy} onChange={e=>setClearConfirmed(e.target.checked)}/><span>我已了解清除后无法直接撤销，且已做好备份</span></label><AlertDialogFooter><AlertDialogCancel disabled={busy} onClick={()=>setClearConfirmed(false)}>取消</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={busy||!clearConfirmed} onClick={event=>{event.preventDefault();setClearConfirmed(false);void clearData();}}>确认清除全部数据</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <button type="button" className="back-to-top" aria-label="回到页面顶部" title="回到顶部" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><ArrowUp size={17} aria-hidden="true"/></button>
 </div>;
}
