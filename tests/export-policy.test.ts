import assert from 'node:assert/strict';
import {test} from 'node:test';
import {strFromU8,unzipSync} from 'fflate';
import {initialDocument,type Profile} from '../src/lib/lexicon';
import {category} from '../src/lib/grid-edit';
import {initialExportDefaults,parseExportDefaults} from '../src/lib/export-policy';
import {exportPackage,planExport} from '../src/lib/export';

const wubi:Profile={id:'own-wubi',name:'五笔校样',description:'',inputScheme:'wubi',format:'microsoft',entries:[{id:'word-1',phrase:'好',code:'vbg',priority:1,enabled:true}]};

test('旧内置词库按编码类别归组，不随原导出品牌拆分',()=>{
 const profiles=initialDocument().profiles;
 for(const id of ['full','mobile-full','windows','iflytek'])assert.equal(category(profiles.find(p=>p.id===id)!), 'pinyin');
 for(const id of ['flypy','mobile-flypy'])assert.equal(category(profiles.find(p=>p.id===id)!), 'double');
 assert.equal(category({id:'full',inputScheme:'wubi'}),'wubi');
});

test('损坏或不兼容的导出偏好回退，各类别互不覆盖',()=>{
 assert.deepEqual(parseExportDefaults(null),initialExportDefaults);
 assert.deepEqual(parseExportDefaults(['gboard']),initialExportDefaults);
 const raw={pinyin:'gboard',double:'qq',wubi:'microsoft',custom:'unknown'};
 assert.deepEqual(parseExportDefaults(raw),{pinyin:'gboard',double:'qq',wubi:'gboard',custom:'gboard'});
 assert.equal(raw.wubi,'microsoft');
});

test('不兼容五笔格式在预览和实际下载两处均被阻止，不生成误导文件',()=>{
 const before=structuredClone(wubi);
 const plan=planExport(wubi,'microsoft');
 assert.equal(plan.entries.length,0);
 assert.equal(plan.excluded.length,1);
 assert.match(plan.excluded[0].reason,/原生五笔/);
 assert.throws(()=>exportPackage(wubi,'microsoft'),/原生五笔/);
 assert.throws(()=>exportPackage(wubi,'iflytek'),/无法保留/);
 assert.deepEqual(wubi,before);
});

test('五笔快捷码导出保留编码和词语，旧词库格式字段不干扰选择',()=>{
 const apple=unzipSync(exportPackage(wubi,'apple'));
 const plist=strFromU8(apple['text_replacement.plist']);
 assert.match(plist,/<key>phrase<\/key><string>好<\/string>/);
 assert.match(plist,/<key>shortcut<\/key><string>vbg<\/string>/);
 const gboard=unzipSync(exportPackage(wubi,'gboard'));
 const dictionary=Object.values(gboard).map(bytes=>strFromU8(bytes)).join('\n');
 assert.match(dictionary,/好/);
 assert.match(dictionary,/vbg/);
 assert.equal(wubi.format,'microsoft');
});
