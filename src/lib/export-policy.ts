import type {Format} from './lexicon';
import type {InputScheme} from './input-schemes';

export const exportTargets:Record<InputScheme,readonly Format[]>={
 pinyin:['sogou','qq','microsoft','apple','mobile','iflytek','gboard'],
 double:['sogou','qq','microsoft','apple','mobile','iflytek','gboard'],
 wubi:['apple','gboard'],
 custom:['sogou','qq','microsoft','apple','mobile','iflytek','gboard'],
};
export type ExportDefaults=Record<InputScheme,Format>;
export const initialExportDefaults:ExportDefaults={pinyin:'sogou',double:'sogou',wubi:'gboard',custom:'gboard'};
export const exportCategoryNotes:Record<InputScheme,string>={
 pinyin:'所有全拼词库共用此设置，包含全拼与简码。',
 double:'保留已有双拼码；导入后请使用相同的双拼方案。含分号的编码可用 Gboard 或苹果文本替换。',
 wubi:'目前可将五笔码作为快捷码导出；尚未接入原生五笔词库格式。',
 custom:'保留自定义快捷码；大小写、符号和空格可用 Gboard 或苹果文本替换。',
};
export function exportRestriction(scheme:InputScheme,format:Format):string|undefined{
 if(exportTargets[scheme].includes(format))return;
 if(format==='iflytek')return '讯飞用户词格式仅保存词语，无法保留此类别的输入码。';
 return '此导出器适配拼音输入法，尚未接入对应的原生五笔词库格式。';
}
export function parseExportDefaults(raw:unknown):ExportDefaults{
 const next={...initialExportDefaults};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return next;
 for(const key of Object.keys(next) as InputScheme[]){const value=(raw as Record<string,unknown>)[key];if(typeof value==='string'&&exportTargets[key].includes(value as Format))next[key]=value as Format;}
 return next;
}
