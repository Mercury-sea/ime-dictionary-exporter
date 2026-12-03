import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

export type TourScene=
 |'main'
 |'guide-new'
 |'import-file'
 |'import-text'
 |'sheet-new'
 |'sheet-shield'
 |'export'
 |'manage-list'
 |'manage-tpl'
 |'rank'
 |'relations'
 |'settings-export'
 |'settings-display'
 |'settings-data'
 |'settings-about';

export type GuideGroup='一、界面介绍'|'二、使用说明·基础版'|'三、使用说明·进阶版';

export type PlayMode='onboarding'|'immersion'|'group'|'single';
export type TourFontSize='md'|'lg'|'xl';

export type GuideStep={
 scene:TourScene;
 targets:string[];
 title:string;
 body:string;
 inHeader?:boolean;
 resetScroll?:boolean;
};

export type GuideChapter={
 id:string;
 group:GuideGroup;
 title:string;
 steps:GuideStep[];
};

export const GUIDE_GROUPS:readonly GuideGroup[]=['一、界面介绍','二、使用说明·基础版','三、使用说明·进阶版'];

export const GUIDE_CHAPTERS:GuideChapter[]=[
 {
  id:'overview',
  group:'一、界面介绍',
  title:'界面总览',
  steps:[
   {scene:'main',targets:['.directory-rail','.flow-current'],title:'词库列表',body:'词库编辑器内置词库源自「天妅」姃友整理制作的女本位输入法词库，新建词库时可选择克隆内置词库中的条目。',resetScroll:true},
   {scene:'main',targets:['.gi-pad'],title:'主编辑栏',body:'可在这里进行新建、管理、搜索词条等主要编辑操作。',resetScroll:true},
   {scene:'main',targets:['.right-tools','.gi-toolbar'],title:'辅助编辑悬浮框',body:'辅助用户将词库整理得更有条理的小功能（同码查询与关联词条）。',resetScroll:true},
   {scene:'main',targets:['.gi-top .gi-actions'],title:'顶部工具栏',body:'整合了使用指北重播、调整默认导出格式、导出全部数据及恢复备份数据等功能。',inHeader:true}
  ]
 },
 {
  id:'basic-create',
  group:'二、使用说明·基础版',
  title:'1、新建词库',
  steps:[
   {scene:'main',targets:['.dir-alt-links button:last-child','.flow-alt button:last-child','.directory-tools'],title:'点击新建词库',body:'点击左侧词库目录底部的「新建词库」按钮。',resetScroll:true},
   {scene:'guide-new',targets:['.library-create-form fieldset','.flow-create'],title:'选择输入码类型',body:'根据你使用的输入法方案，选择全拼、双拼、五笔或自定义编码类型。'},
   {scene:'guide-new',targets:['.create-mode-grid','.flow-create'],title:'选择是否克隆已有词库',body:'可选择从空白词库开始，或直接克隆已有词库（包括内置词库）的全部条目。'}
  ]
 },
 {
  id:'basic-import',
  group:'二、使用说明·基础版',
  title:'2、导入词库',
  steps:[
   {scene:'import-file',targets:['.flow-file','.flow-import'],title:'上传词库或 JSON 备份',body:'若已有从输入法导出的外部词库，或者从词库编辑器导出过 JSON 备份，可直接上传对应的文件。'},
   {scene:'import-text',targets:['.flow-paste','.flow-import'],title:'手动粘贴纯文本导入',body:'若已有词库文件无法上传，可切换至「粘贴文本」，按「输入码；词条；优先级」格式整理后粘贴导入（支持 Tab 或中英文分号，一行仅能有一个词条）。'},
   {scene:'main',targets:['.dir-manage-btn','.directory-tools'],title:'词库管理入口',body:'词库管理选项将在「使用说明·进阶版」部分详细讲解。',resetScroll:true}
  ]
 },
 {
  id:'basic-word',
  group:'二、使用说明·基础版',
  title:'3、词条的新建与管理',
  steps:[
   {scene:'main',targets:['.gi-toolbar .gi-actions button:first-child','.gi-toolbar'],title:'点击新增词条',body:'点击词表右上方的「新增词条」按钮（一次录入多条也可点旁边的「批量添加」）。',resetScroll:true},
   {scene:'sheet-new',targets:['.pw-sheet .pw-name-line','.pw-sheet'],title:'输入要新建的字 / 词',body:'在顶部输入框填写要新建的字或词条，点右侧「查重」可检查当前词库是否已有同名条目。'},
   {scene:'sheet-new',targets:['.pw-sheet .pw-code-list','.pw-sheet'],title:'设置输入码与优先级',body:'设置新词条对应的输入码；输入码可设置多条，每条输入码的优先级和启用与否均可单独设置。'},
   {scene:'sheet-new',targets:['.pw-sheet .pw-sheet-nav','.pw-sheet'],title:'关联标记与屏蔽项',body:'侧边的「屏蔽项」和「关联标记」将在「使用说明·进阶版」部分详细讲解。'}
  ]
 },
 {
  id:'basic-search',
  group:'二、使用说明·基础版',
  title:'4、词条的搜索与筛选',
  steps:[
   {scene:'main',targets:['.rg-search-field','.flow-filters'],title:'搜索输入码或关键字词',body:'点击搜索框输入输入码或关键字词，下方就会即时显示符合条件的词条。',resetScroll:true},
   {scene:'main',targets:['.flow-filters'],title:'组合筛选与一键重置',body:'搜索框侧边的筛选项互不冲突，可以随意排列组合；点击最右侧「重置」即可一键恢复默认筛选条件。',resetScroll:true}
  ]
 },
 {
  id:'basic-export',
  group:'二、使用说明·基础版',
  title:'5、导出词库',
  steps:[
   {scene:'main',targets:['.flow-export'],title:'点击导出词库按钮',body:'点击主编辑栏顶端的「导出这本词库」按钮。',resetScroll:true},
   {scene:'export',targets:['.export-ime-groups','.export-split-foot','.trial-export'],title:'选择输入法并导出',body:'选择要导出的输入法格式，核对条目后点击右下角的下载按钮即可保存词库包。'},
   {scene:'export',targets:['.export-col-right','.trial-export'],title:'屏蔽词机制与输入法限制',body:'屏蔽词机制将在「主编辑栏——屏蔽项」中详细介绍；不同输入法的作用机制差异较大，当前确认生效的仅有微软拼音。各输入法的限制会在导出框右侧高亮显示，也可在「设置 → 关于」中统一查看。'}
  ]
 },
 {
  id:'basic-backup',
  group:'二、使用说明·基础版',
  title:'6、数据导出与备份',
  steps:[
   {scene:'main',targets:['.pw-settings'],title:'打开设置 → 数据管理',body:'点击顶部工具栏右上角的「设置」，进入「数据管理」分页。',inHeader:true},
   {scene:'settings-data',targets:['.backup-options','.settings-pane'],title:'下载完整 JSON 备份',body:'点击「下载完整 JSON 备份」，并将备份文件放到不容易被误删的地方即可。'},
   {scene:'settings-data',targets:['.settings-pane'],title:'本地储存与隐私保护',body:'本项目的所有数据均储存于你的本地浏览器中，绝不上传云端（压根就没有这玩意儿），只要不乱传备份也不会有泄露风险。'},
   {scene:'settings-data',targets:['.settings-danger-box','.settings-pane'],title:'清除与恢复数据',body:'若想清除工具内的所有个人数据，点击「清除全部数据」即可；清除后想再次启用，可在同页点「从 JSON 备份恢复」，或通过「词库管理 → 恢复内置词库」重新启用。'}
  ]
 },
 {
  id:'adv-manage',
  group:'三、使用说明·进阶版',
  title:'1、词库列表——词库管理',
  steps:[
   {scene:'main',targets:['.dir-manage-btn','.directory-tools'],title:'点击词库管理',body:'点击左侧词库列表最底部的「词库管理」。',resetScroll:true},
   {scene:'manage-list',targets:['.pw-mgmt-stage'],title:'词库列表',body:'可在这里查看各词库的词条数量，拖动左侧六点排序手柄为词库排序；也可以删除不需要的词库，或修改主编辑栏词库标题下方的词库简介。'},
   {scene:'manage-tpl',targets:['.pw-mgmt-stage'],title:'编码类型',body:'可直接在顶部下拉选择任意词库并改变其编码类型——已有词条与输入码的词库请慎用此功能！'}
  ]
 },
 {
  id:'adv-shield',
  group:'三、使用说明·进阶版',
  title:'2、主编辑栏——屏蔽项',
  steps:[
   {scene:'main',targets:['.gi-table tbody .shield-pill.is-empty','.gi-table tbody .shield-pill','.gi-table tbody tr'],title:'点击「可设屏蔽词」',body:'找到要设置屏蔽词的词条，点击词条下方的「可设屏蔽词」（或已设置的「屏蔽」胶囊）。',resetScroll:true},
   {scene:'sheet-shield',targets:['.shield-input-row','.pw-sheet-stage','.pw-sheet'],title:'输入屏蔽词并回车',body:'在输入框中填入屏蔽词并回车（或点添加），下方会展开该屏蔽词的输入码设置面板。'},
   {scene:'sheet-shield',targets:['.shield-guide-box','.pw-sheet-stage','.pw-sheet'],title:'设置屏蔽词输入码',body:'初次设置可点开上方的折叠说明，按实际情况给屏蔽词设置输入码——屏蔽词的输入码不会记入词库正文，可以放心大胆地设置。'},
   {scene:'main',targets:['.gi-table tbody .shield-pill:not(.is-empty)','.gi-table tbody .shield-pill','.gi-table tbody tr'],title:'查看屏蔽词数量',body:'设置完成后，词条下方的「可设屏蔽词」会变成深灰色「屏蔽」，后方数字即已设置的屏蔽词数量。',resetScroll:true},
   {scene:'main',targets:['.gi-table tbody .shield-pill:not(.is-empty)','.gi-table tbody .shield-pill','.gi-table tbody tr'],title:'打码气泡与清晰切换',body:'鼠标悬停或点击「屏蔽」会弹出小气泡，提供快捷编辑入口并展示已设屏蔽词；为避免不适，默认开启模糊打码，点击气泡右上角的眼睛即可切换模糊 / 清晰模式。',resetScroll:true},
   {scene:'main',targets:['.flow-export'],title:'屏蔽词生效机制说明',body:'屏蔽词功能目前仍在测试中，已实测微软拼音在屏蔽词优先级大于候选词数时会被自动压至候选第二页；此机制不一定适用于其它输入法，导出词库时可在右侧查看提示并按需选择是否开启后置写入。',resetScroll:true}
  ]
 },
 {
  id:'adv-rails',
  group:'三、使用说明·进阶版',
  title:'3、辅助编辑框——同码与关联',
  steps:[
   {scene:'main',targets:['.lookup-rail','.right-tools'],title:'同码查询悬浮框',body:'在搜索框输入任意输入码，若此输入码在当前词库中对应多个词条，下方会显示它们的词条标签，点击即可跳转到主编辑栏对应词条。',resetScroll:true},
   {scene:'rank',targets:['.rank-modal'],title:'管理同码词条（进阶）',body:'点击悬浮框右上角齿轮进入管理弹窗，选择有同码词条的输入码后，可按住左侧六点拖动排序，或直接点击右侧输入码后的数字修改优先级并自动保存。'},
   {scene:'main',targets:['.rel-panel','.right-tools'],title:'关联词条悬浮框',body:'这里按分组展示当前词库所有带有关联标记的词条标签，点击标签后主编辑栏就会自动跳转定位。',resetScroll:true},
   {scene:'relations',targets:['.rel-split-dlg'],title:'管理关联标记（进阶）',body:'点击悬浮框右上角齿轮进入双栏管理弹窗：左侧可调整或清除已有分组（清除全部按钮在左栏右下角），右侧可多选词条新建分组。'}
  ]
 },
 {
  id:'adv-settings',
  group:'三、使用说明·进阶版',
  title:'4、顶部工具栏——设置',
  steps:[
   {scene:'main',targets:['.pw-settings'],title:'点击顶部「设置」',body:'点击顶部工具栏右上角的「设置」按钮。',inHeader:true},
   {scene:'settings-export',targets:['.settings-pane'],title:'导出偏好',body:'词库按全拼、双拼等输入码编码方式分类，各输入法支持的格式各不相同；可在这里预设各类词库的默认导出格式（例如常用微软拼音，把全拼默认设为微软拼音即可）。'},
   {scene:'settings-display',targets:['.settings-pane'],title:'显示外观',body:'词库编辑器内置日间 / 夜间（深松绿）两种配色模式与「跟随系统」选项，均以绿色调为主；1.8.0 及更早版本暂不支持自定义配色。'},
   {scene:'settings-about',targets:['.settings-pane'],title:'关于',body:'内置了词库来源、数量说明、可导入的外部词库类型、屏蔽词生效机制、程序许可及第三方组件许可，均可在代码仓库中找到。'}
  ]
 }
];

type QueueItem=
 |{type:'card';id:string;kicker:string;title:string;body:string;primaryLabel:string;secondaryLabel?:string;isFinal?:boolean}
 |{type:'step';chapterId:string;group:GuideGroup;chapterTitle:string;stepIndex:number;stepTotal:number;step:GuideStep};

function pushChapterSteps(list:QueueItem[],ch:GuideChapter){
 ch.steps.forEach((step,idx)=>{
  list.push({type:'step',chapterId:ch.id,group:ch.group,chapterTitle:ch.title,stepIndex:idx,stepTotal:ch.steps.length,step});
 });
}

function buildQueue(mode:PlayMode,chapterId?:string,group?:GuideGroup):QueueItem[]{
 const list:QueueItem[]=[];
 const overview=GUIDE_CHAPTERS.filter(c=>c.group==='一、界面介绍');
 const basic=GUIDE_CHAPTERS.filter(c=>c.group==='二、使用说明·基础版');
 const adv=GUIDE_CHAPTERS.filter(c=>c.group==='三、使用说明·进阶版');

 if(mode==='onboarding'||mode==='immersion'){
  if(mode==='onboarding'){
   list.push({
    type:'card',
    id:'intro',
    kicker:'使用指北 · 导览',
    title:'欢迎使用词库编辑器',
    body:'这份指北包含「界面介绍」「使用说明·基础版」「使用说明·进阶版」三部分。熟悉 1.7.x 及之后版本、或想直接自己探索的用户，点左下角「跳过」即可开始；想先了解主要功能，点右下角「开始」即可。本次默认播至基础版末尾，进阶版可随时在顶部「使用指北」按需查看。',
    primaryLabel:'开始',
    secondaryLabel:'跳过'
   });
  }
  overview.forEach(ch=>pushChapterSteps(list,ch));
  list.push({
   type:'card',
   id:'to-basic',
   kicker:'第一部分已看完',
   title:'接下来：使用说明·基础版',
   body:'这一部分分为新建词库、导入词库、词条的新建与管理、搜索与筛选、导出词库、数据导出与备份共 6 节，播放期间可随时退出。',
   primaryLabel:'继续播放'
  });
  basic.forEach(ch=>pushChapterSteps(list,ch));
  list.push({
   type:'card',
   id:'to-adv',
   kicker:'第二部分已看完',
   title:'接下来：使用说明·进阶版',
   body:'基础操作已介绍完毕。进阶版包含词库管理、屏蔽项、同码与关联、设置共 4 节。你可以直接先去上手使用，也可以接着看完进阶版。',
   primaryLabel:'继续看进阶版',
   secondaryLabel:'先去试用'
  });
  adv.forEach(ch=>pushChapterSteps(list,ch));
  list.push({
   type:'card',
   id:'outro',
   kicker:'使用指北 · 完',
   title:'全部内容已看完',
   body:'界面介绍、基础版与进阶版均已演示完毕。之后随时可以在顶部「使用指北」中按章节重播，祝你用得顺手。',
   primaryLabel:'开始使用',
   isFinal:true
  });
  return list;
 }

 if(mode==='group'&&group){
  const chapters=GUIDE_CHAPTERS.filter(c=>c.group===group);
  chapters.forEach(ch=>pushChapterSteps(list,ch));
  if(group==='三、使用说明·进阶版'){
   list.push({
    type:'card',
    id:'outro-group',
    kicker:'使用指北 · 完',
    title:'进阶版已全部看完',
    body:'之后随时可以在顶部「使用指北」中按需重播任意章节。',
    primaryLabel:'完成',
    isFinal:true
   });
  }
  return list;
 }

 // Single chapter mode
 const ch=GUIDE_CHAPTERS.find(c=>c.id===chapterId)||GUIDE_CHAPTERS[0];
 pushChapterSteps(list,ch);
 return list;
}

type Rect={x:number;y:number;w:number;h:number;top:number;left:number};

function findVisibleTarget(selectors:string[]):HTMLElement|null{
 for(const sel of selectors){
  const el=document.querySelector<HTMLElement>(sel);
  if(!el)continue;
  const r=el.getBoundingClientRect();
  if(r.width>4&&r.height>4)return el;
 }
 return null;
}

const FONT_OPTIONS:[TourFontSize,string][]=[['md','小'],['lg','中'],['xl','大']];

export function Walkthrough({mode,chapterId,group,fontSize='md',onFontSize,onSelectSingleChapter,onChapterComplete,onScene,onOpenDirectory,close,onReturnFocus}:{
 mode:PlayMode;
 chapterId?:string;
 group?:GuideGroup;
 fontSize?:TourFontSize;
 onFontSize?:(size:TourFontSize)=>void;
 onSelectSingleChapter:(id:string)=>void;
 onChapterComplete:(id:string)=>void;
 onScene:(scene:TourScene)=>void;
 onOpenDirectory:()=>void;
 close:()=>void;
 onReturnFocus:()=>void;
}){
 const queue=useMemo(()=>buildQueue(mode,chapterId,group),[mode,chapterId,group]);
 const [idx,setIdx]=useState(0);
 const [rect,setRect]=useState<Rect|null>(null);
 const panel=useRef<HTMLDivElement>(null);
 const item=queue[Math.min(idx,queue.length-1)];

 useEffect(()=>{setIdx(0);},[mode,chapterId,group]);

 // Mark chapter as seen when reaching its final step
 useEffect(()=>{
  if(item.type==='step'&&item.stepIndex===item.stepTotal-1){
   onChapterComplete(item.chapterId);
  }
 },[item,onChapterComplete]);

 // Trigger scene change
 useEffect(()=>{
  if(item.type==='card'){
   onScene('main');
   return;
  }
  if(item.step.resetScroll&&item.step.scene==='main'){
   window.scrollTo({top:0,behavior:'auto'});
  }
  onScene(item.step.scene);
 },[item,onScene]);

 const singleNextChapter=useMemo(()=>{
  if(mode!=='single'||item.type!=='step')return null;
  const ci=GUIDE_CHAPTERS.findIndex(c=>c.id===item.chapterId);
  return ci>=0?GUIDE_CHAPTERS[ci+1]||null:null;
 },[mode,item]);

 function goPrev(){
  if(idx>0)setIdx(v=>v-1);
 }
 function goNext(){
  if(item.type==='card'&&item.isFinal){close();return;}
  if(idx<queue.length-1){setIdx(v=>v+1);return;}
  if(mode==='single'&&singleNextChapter){
   onSelectSingleChapter(singleNextChapter.id);
   return;
  }
  close();
 }

 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
   else if(e.key==='ArrowRight'){e.preventDefault();goNext();}
   else if(e.key==='ArrowLeft'){e.preventDefault();goPrev();}
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>window.removeEventListener('keydown',onKey,true);
 });

 useEffect(()=>{
  panel.current?.focus({preventScroll:true});
  return ()=>{onReturnFocus();};
 },[onReturnFocus]);

 useLayoutEffect(()=>{
  if(item.type==='card'){
   setRect(null);
   return;
  }
  const step=item.step;
  let cancelled=false;
  let observer:ResizeObserver|null=null;
  let rafId=0;
  let target:HTMLElement|null=null;
  const startedAt=performance.now();

  function measure(){
   if(cancelled)return;
   if(!target||!target.isConnected)target=findVisibleTarget(step.targets);
   const w=panel.current?.offsetWidth||Math.min(372,innerWidth-24);
   const h=panel.current?.offsetHeight||180;
   if(!target){
    setRect({x:0,y:0,w:0,h:0,left:Math.max(12,(innerWidth-w)/2),top:Math.max(12,(innerHeight-h)/2)});
    return;
   }
   const r=target.getBoundingClientRect();
   const headerEl=document.querySelector<HTMLElement>('.gi-top');
   const headerBottom=headerEl?Math.round(headerEl.getBoundingClientRect().bottom):56;
   const minTop=step.inHeader||step.scene!=='main'?4:headerBottom+4;
   // Generous 8px outward expansion with sharp corners
   const pad=8;
   const x=Math.max(4,Math.min(innerWidth-5,r.left-pad));
   const y=Math.max(minTop,Math.min(innerHeight-5,r.top-pad));
   const right=Math.max(x+1,Math.min(innerWidth-4,r.right+pad));
   const bottom=Math.max(y+1,Math.min(innerHeight-4,r.bottom+pad));
   const bw=right-x,bh=bottom-y;
   const gap=12;
   let left=Math.max(10,Math.min(innerWidth-w-10,x+(bw-w)/2));
   let top=bottom+gap;
   if(top+h+10>innerHeight){
    const above=y-h-gap;
    if(above>=minTop){top=above;}
    else if(right+gap+w+10<=innerWidth){left=right+gap;top=Math.max(minTop,Math.min(innerHeight-h-10,y+(bh-h)/2));}
    else if(x-gap-w>=10){left=x-gap-w;top=Math.max(minTop,Math.min(innerHeight-h-10,y+(bh-h)/2));}
    else{top=Math.max(minTop,innerHeight-h-14);}
   }
   const next={x:Math.round(x),y:Math.round(y),w:Math.round(bw),h:Math.round(bh),left:Math.round(left),top:Math.round(top)};
   setRect(prev=>prev&&prev.x===next.x&&prev.y===next.y&&prev.w===next.w&&prev.h===next.h&&prev.left===next.left&&prev.top===next.top?prev:next);
  }

  function settleLoop(){
   if(cancelled)return;
   if(!target||!target.isConnected){
    target=findVisibleTarget(step.targets);
    if(target){
     if(step.scene==='main'&&!step.resetScroll&&!step.inHeader){
      const r=target.getBoundingClientRect();
      if(r.top<64||r.bottom>innerHeight-20)target.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
     }
     observer?.disconnect();
     observer=new ResizeObserver(measure);
     observer.observe(target);
     if(panel.current)observer.observe(panel.current);
    }
   }
   measure();
   if(performance.now()-startedAt<320){
    rafId=requestAnimationFrame(settleLoop);
   }
  }

  rafId=requestAnimationFrame(settleLoop);
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',measure,true);
  return ()=>{
   cancelled=true;
   cancelAnimationFrame(rafId);
   observer?.disconnect();
   window.removeEventListener('resize',measure);
   window.removeEventListener('scroll',measure,true);
  };
 },[item]);

 if(item.type==='card'){
  return createPortal(
   <div className="pw-tour-root" data-font={fontSize} role="dialog" aria-modal="true" aria-label={item.title}>
    <div className="pw-tour-overlay is-dim" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}/>
    <div ref={panel} tabIndex={-1} className="pw-tour-card is-transition" onPointerDown={e=>e.stopPropagation()}>
     <div className="pw-tour-kicker"><span>{item.kicker}</span></div>
     <h2>{item.title}</h2>
     <p aria-live="polite">{item.body}</p>
     {item.id==='intro'&&onFontSize&&<div className="pw-tour-font-row" role="group" aria-label="指北阅读字号"><span>阅读字号</span><div className="pw-tour-font-pills">{FONT_OPTIONS.map(([k,lbl])=><button key={k} type="button" className={fontSize===k?'is-active':undefined} aria-pressed={fontSize===k} onClick={()=>onFontSize(k)}>{lbl}</button>)}</div></div>}
     <div className="pw-tour-foot">
      <div className="pw-tour-foot-left">
       {item.secondaryLabel?<button type="button" onClick={close}>{item.secondaryLabel}</button>:
        !item.isFinal&&<button type="button" onClick={close}>退出</button>}
       {idx>0&&!item.isFinal&&<button type="button" onClick={goPrev}>上一步</button>}
      </div>
      <div className="pw-tour-foot-right">
       {item.isFinal&&<button type="button" onClick={onOpenDirectory}>打开目录</button>}
       <button type="button" className="pw-primary" onClick={goNext}>{item.primaryLabel}</button>
      </div>
     </div>
    </div>
   </div>,
   document.body
  );
 }

 const hasRing=!!rect&&rect.w>4&&rect.h>4;
 const isLastOfQueue=idx>=queue.length-1;

 return createPortal(
  <div className="pw-tour-root" data-font={fontSize} role="dialog" aria-modal="true" aria-label={'使用指北：'+item.chapterTitle}>
   <div className={'pw-tour-overlay'+(hasRing?'':' is-dim')} onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}/>
   {hasRing&&<div aria-hidden="true" className="pw-tour-ring" style={{left:rect.x,top:rect.y,width:rect.w,height:rect.h}}/>}
   <div ref={panel} tabIndex={-1} className="pw-tour-card" style={rect?{left:rect.left,top:rect.top}:undefined} onPointerDown={e=>e.stopPropagation()}>
    <div className="pw-tour-kicker">
     <span>{item.group} · {item.chapterTitle}</span>
     <span className="pw-tour-kicker-right">
      {onFontSize&&<span className="pw-tour-font-mini" role="group" aria-label="切换字号">{FONT_OPTIONS.map(([k,lbl])=><button key={k} type="button" className={fontSize===k?'is-active':undefined} title={'字号：'+lbl} onClick={()=>onFontSize(k)}>{lbl[0]}</button>)}</span>}
      <b>{item.stepIndex+1} / {item.stepTotal}</b>
     </span>
    </div>
    <h2>{item.step.title}</h2>
    <p aria-live="polite">{item.step.body}</p>
    <div className="pw-tour-foot">
     <div className="pw-tour-foot-left">
      <button type="button" onClick={onOpenDirectory}>目录</button>
      <button type="button" onClick={close}>退出</button>
     </div>
     <div className="pw-tour-foot-right">
      {idx>0&&<button type="button" onClick={goPrev}>上一步</button>}
      {mode==='single'&&isLastOfQueue&&singleNextChapter?(
       <><button type="button" onClick={close}>完成</button><button type="button" className="pw-primary" onClick={goNext}>下一节</button></>
      ):(
       <button type="button" className="pw-primary" onClick={goNext}>{isLastOfQueue?'完成':'下一步'}</button>
      )}
     </div>
    </div>
   </div>
  </div>,
  document.body
 );
}
