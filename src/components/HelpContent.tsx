import { Fragment, type ReactNode } from 'react';
import counts from '../../docs/词库数量说明.md';
import source from '../../docs/词库来源.md';

function inline(text:string):ReactNode[]{return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part,i)=>part.startsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:part.startsWith('`')?<code key={i}>{part.slice(1,-1)}</code>:<Fragment key={i}>{part}</Fragment>);}
// Render the small, controlled Markdown subset used by the bundled help files. Text stays escaped by React.
function HelpDocument({text}:{text:string}){
 const lines=text.trim().split(/\r?\n/),blocks:ReactNode[]=[];let i=0;
 while(i<lines.length){
  const line=lines[i];if(!line.trim()){i++;continue;}
  if(/^#{1,3} /.test(line)){blocks.push(<h3 key={i}>{inline(line.replace(/^#+ /,''))}</h3>);i++;continue;}
  if(line.startsWith('|')){const start=i,rows:string[][]=[];while(i<lines.length&&lines[i].startsWith('|')){rows.push(lines[i].split('|').slice(1,-1).map(x=>x.trim()));i++;}blocks.push(<div className="guide-table" key={start}><table><thead><tr>{rows[0].map((cell,j)=><th key={j}>{inline(cell)}</th>)}</tr></thead><tbody>{rows.slice(2).map((row,j)=><tr key={j}>{row.map((cell,k)=><td key={k}>{inline(cell)}</td>)}</tr>)}</tbody></table></div>);continue;}
  if(line.startsWith('- ')){const start=i,items:string[]=[];while(i<lines.length&&lines[i].startsWith('- '))items.push(lines[i++].slice(2));blocks.push(<ul key={start}>{items.map((item,j)=><li key={j}>{inline(item)}</li>)}</ul>);continue;}
  const start=i,paragraph:string[]=[];while(i<lines.length&&lines[i].trim()&&!/^(#{1,3} |\||- )/.test(lines[i]))paragraph.push(lines[i++]);blocks.push(<p key={start}>{inline(paragraph.join(' '))}</p>);
 }
 return <div className="help-document">{blocks}</div>;
}

const importTypesDoc = `
- **1、本工具导出的 JSON 备份【.json】**：可单独导入其中一本，词条、屏蔽项、关联标记与停用状态都会完整带入——低版本的备份文件导入后不会有设置好的屏蔽项条目。
- **2、Gboard 个人字典【.zip / .txt】**
- **3、电脑搜狗输入法自定义短语【.txt，\`[输入码],[优先级]=[词条]\`】**
- **4、电脑 QQ 输入法自定义短语【.ini，\`[输入码]=[优先级],[词条]\`】**
- **5、通用纯文本【.txt / .tsv】**：每行一条，支持用 Tab 或中英文分号分隔，如：\`[输入码]；[词条]；[优先级]\`（优先级可不填，默认为 1）。

**微软拼音【.dat】和苹果【.plist】暂不支持直接导入。**
`;


const shieldMechanismDoc = `
- **基本机制**：为词条设置的屏蔽词默认在气泡中模糊打码显示（点击气泡右上角眼睛可切换清晰/模糊）；屏蔽词的输入码仅用于导出屏蔽项，不会记入词库正文。
- **微软拼音（已实测生效）**：支持自动后置写入，默认压至第 9 位（导出时可在 5–9 位或「不写入」间切换）；实测当候选词数小于所设优先级时，屏蔽词会被压至候选第二页，自定义正选词保留原优先级。
- **电脑搜狗 / 电脑 QQ（实验性支持）**：默认不写入屏蔽项，仅随包附带 \`屏蔽清单.txt\`；可在导出弹窗手动开启后置写入（第 5–9 位），如出现重复候选请切回「不写入」。
- **苹果文本替换**：不含候选位字段，不写入屏蔽项；同码导出优先级最高的一条正选词，靠精确匹配抢占首候选。
- **Gboard**：不含候选位字段，不写入屏蔽项；导出后靠精确快捷码优先推荐正选词，遇旧候选可长按拖入移除。
- **手机搜狗**：常用语固定排第 2 位且不支持写入屏蔽项；正选词按优先级排列导出，日常可长按删除自造或联想旧词。
- **手机讯飞**：仅导入纯词语，不含输入码与候选位，不写入屏蔽项；遇旧联想词可长按选择「不再推荐」。
`;

function licenses():{project:string;thirdParty:string}{try{return JSON.parse(document.getElementById('license-data')?.textContent||'{}');}catch{return {project:'',thirdParty:''};}}
export function AboutLexicon({embedded=false}:{embedded?:boolean}){
 const legal=licenses();
 const body=<><details open={embedded}><summary>词库来源</summary><HelpDocument text={source}/></details><details><summary>词库数量说明</summary><HelpDocument text={counts}/></details><details><summary>当前可导入的外部词库类型</summary><HelpDocument text={importTypesDoc}/></details><details><summary>屏蔽词生效机制与各输入法限制</summary><HelpDocument text={shieldMechanismDoc}/></details>
 <details className="license-details"><summary>程序许可（MIT）</summary><pre>{legal.project}</pre></details><details className="license-details"><summary>第三方组件许可</summary><pre>{legal.thirdParty}</pre></details></>;
 if(embedded)return <div className="pw-about pw-about-embedded">{body}</div>;
 return <details className="pw-about"><summary>关于词库编辑器</summary>{body}</details>;
}
