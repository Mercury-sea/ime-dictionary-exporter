import { strict as assert } from 'node:assert';
import { unzipSync, strFromU8 } from 'fflate';
import { backupDocument, initialDocument, parseBackup, type Entry } from '../src/lib/lexicon';
import { buildShieldRows, parseShieldInput, sameCodePhrases, setWordShields, syncWordShields, wordShieldItems, wordShields } from '../src/lib/shields';
import { savePhraseSheet } from '../src/lib/phrase-sheet';
import { withEntries } from '../src/lib/relations';
import { exportPackage, planExport } from '../src/lib/export';
import { mergeIncomingProfile, profileToIncoming, readIncomingText } from '../src/lib/incoming';

assert.deepEqual(parseShieldInput(' 词甲, 词乙，词甲\n词丙 '), ['词甲', '词乙', '词丙']);

const doc = initialDocument();
const base = doc.profiles.find(p => p.id === 'windows')!;
const sample: Entry[] = [
  { id: 's1', code: 'ceshi', phrase: '普通词', priority: 1, enabled: true },
  { id: 's2', code: 'ceshi', phrase: '正选词', priority: 3, enabled: true },
  { id: 's3', code: 'other', phrase: '无屏蔽', priority: 2, enabled: true }
];
const cleanProfile = { ...base, entries: sample };
assert.equal(cleanProfile.shields, undefined);
assert.deepEqual(sameCodePhrases(cleanProfile, '正选词'), ['普通词']);
assert.deepEqual(sameCodePhrases(cleanProfile, '无屏蔽'), []);

// Setting & clearing shields keeps object clean when empty
const withShield = setWordShields(cleanProfile, '正选词', ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(withShield, '正选词'), ['待压低词A', '待压低词B']);
const cleared = setWordShields(withShield, '正选词', []);
assert.equal('shields' in cleared, false);

// Same-code sync updates peers and clears them together; buildShieldRows deduplicates by code
const synced = syncWordShields(cleanProfile, '正选词', ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '正选词'), ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '普通词'), ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '无屏蔽'), []);
const syncedPlan = planExport(synced, 'microsoft');
assert.equal((syncedPlan.shieldListText.match(/\[ceshi\]/g) || []).length, 1);
assert.deepEqual(buildShieldRows(synced, syncedPlan.entries), [{ code: 'ceshi', words: ['待压低词A', '待压低词B'] }]);
const unsynced = syncWordShields(synced, '正选词', []);
assert.equal('shields' in unsynced, false);

// Rename & delete carry shields cleanly via withEntries
const renamed = withEntries(withShield, withShield.entries.map(e => e.phrase === '正选词' ? { ...e, phrase: '新正选词' } : e), { from: '正选词', to: '新正选词' });
assert.deepEqual(wordShields(renamed, '新正选词'), ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(renamed, '正选词'), []);
const deleted = withEntries(renamed, renamed.entries.filter(e => e.phrase !== '新正选词'));
assert.equal('shields' in deleted, false);

// savePhraseSheet persists shields and syncs same-code peers
const saved = savePhraseSheet(cleanProfile, '正选词', '正选词', [{ id: 's2', code: 'ceshi', priority: 3, enabled: true }], true, ['待压低词A']);
assert.deepEqual(wordShields(saved, '正选词'), ['待压低词A']);
assert.deepEqual(wordShields(saved, '普通词'), ['待压低词A']);

// Per-shield subset codes & independent multi-codes (never added to profile.entries)
const multiEntries: Entry[] = [
  { id: 'm1', code: 'yulequan', phrase: '愉乐圈', priority: 1, enabled: true },
  { id: 'm2', code: 'yuleq', phrase: '愉乐圈', priority: 1, enabled: true },
  { id: 'm3', code: 'ylq', phrase: '愉乐圈', priority: 1, enabled: true },
  { id: 'm4', code: 'mufu', phrase: '母父', priority: 1, enabled: true }
];
const multiProfile = { ...base, entries: multiEntries };
const withSubset = savePhraseSheet(
  multiProfile,
  '愉乐圈',
  '愉乐圈',
  [
    { id: 'm1', code: 'yulequan', priority: 1, enabled: true },
    { id: 'm2', code: 'yuleq', priority: 1, enabled: true },
    { id: 'm3', code: 'ylq', priority: 1, enabled: true }
  ],
  true,
  [{ word: '娱乐圈', codes: ['yulequan', 'yuleq'] }]
);
const withIndependent = savePhraseSheet(
  withSubset,
  '母父',
  '母父',
  [{ id: 'm4', code: 'mufu', priority: 1, enabled: true }],
  true,
  [{ word: '父母', codes: ['fumu', 'fm'] }]
);
assert.equal(withIndependent.entries.some(e => e.code === 'fumu' || e.code === 'fm'), false);
assert.deepEqual(wordShieldItems(withIndependent, '母父'), [{ word: '父母', codes: ['fumu', 'fm'] }]);
const customMsPlan = planExport(withIndependent, 'microsoft');
assert.deepEqual(
  customMsPlan.demotions.map(d => [d.code, d.phrase, d.priority]),
  [
    ['yulequan', '娱乐圈', 9],
    ['yuleq', '娱乐圈', 9],
    ['fumu', '父母', 9],
    ['fm', '父母', 9]
  ]
);
assert.equal(customMsPlan.demotions.some(d => d.code === 'ylq' || d.code === 'mufu'), false);
assert.deepEqual(buildShieldRows(withIndependent, customMsPlan.entries), [
  { code: 'yulequan', words: ['娱乐圈'] },
  { code: 'yuleq', words: ['娱乐圈'] },
  { code: 'fumu', words: ['父母'] },
  { code: 'fm', words: ['父母'] }
]);

// Removing an entry code retains bound shield code inside the shield item
const afterDropCode = savePhraseSheet(
  withIndependent,
  '愉乐圈',
  '愉乐圈',
  [
    { id: 'm1', code: 'yulequan', priority: 1, enabled: true },
    { id: 'm3', code: 'ylq', priority: 1, enabled: true }
  ],
  true,
  wordShieldItems(withIndependent, '愉乐圈')
);
assert.equal(afterDropCode.entries.some(e => e.code === 'yuleq'), false);
assert.deepEqual(wordShieldItems(afterDropCode, '愉乐圈'), [{ word: '娱乐圈', codes: ['yulequan', 'yuleq'] }]);

// Microsoft defaults to priority-9 demotion while preserving custom entry's original priority
const msPlan = planExport(withShield, 'microsoft');
assert.equal(msPlan.entries.find(e => e.phrase === '普通词')?.priority, 1);
assert.equal(msPlan.entries.find(e => e.phrase === '正选词')?.priority, 3);
assert.equal(msPlan.promotions.length, 0);
assert.deepEqual(msPlan.demotions.map(d => [d.code, d.phrase, d.priority]), [['ceshi', '待压低词A', 9], ['ceshi', '待压低词B', 9]]);
assert.equal(planExport(withShield, 'microsoft', null).demotions.length, 0);

// Sogou & QQ default to off (null), and support explicit priority 7/8/9
assert.equal(planExport(withShield, 'sogou').demotions.length, 0);
assert.equal(planExport(withShield, 'qq').demotions.length, 0);
const sogouDemoted = planExport(withShield, 'sogou', 8);
assert.deepEqual(sogouDemoted.demotions.map(d => [d.code, d.phrase, d.priority]), [['ceshi', '待压低词A', 8], ['ceshi', '待压低词B', 8]]);
const sogouZip = unzipSync(exportPackage(withShield, 'sogou', {}, 8));
assert.ok(sogouZip['屏蔽清单.txt']);
assert.match(strFromU8(sogouZip['屏蔽清单.txt']), /待压低词A、待压低词B/);
assert.ok(strFromU8(sogouZip['搜狗自定义短语.txt']).includes('ceshi,8=待压低词A'));
assert.equal(JSON.parse(strFromU8(sogouZip['词库备份.json'])).profiles[0].entries.length, withShield.entries.length);

// Non-priority formats never emit demotions even if a number is passed
for (const noPrio of ['gboard', 'apple', 'mobile', 'iflytek'] as const) {
  assert.equal(planExport(withShield, noPrio, 9).demotions.length, 0, `${noPrio} must not emit demotions`);
}

// Gboard keeps PersonalDictionary.zip pure while still populating shieldListText
const gboardPlan = planExport(withShield, 'gboard');
assert.equal(gboardPlan.entries[0].phrase, '正选词');
assert.ok(gboardPlan.shieldListText.length > 0);
const gboardZip = unzipSync(exportPackage(withShield, 'gboard'));
assert.deepEqual(Object.keys(gboardZip), ['dictionary.txt']);

// Backup v6 roundtrip for both string shields and object shields with custom codes
const backed = backupDocument({ profiles: [withShield, { ...withIndependent, id: 'windows-custom' }] });
assert.equal(backed.version, 6);
const parsed = parseBackup(backed);
assert.deepEqual(parsed.profiles[0].shields, withShield.shields);
assert.deepEqual(parsed.profiles[1].shields, withIndependent.shields);


// IncomingLexicon JSON backup import: multi-profile selection, independent IDs, full metadata & merge
const incomingJson = readIncomingText(JSON.stringify(backed));
assert.equal(incomingJson.backupProfiles?.length, 2);
const pickedIncoming = profileToIncoming(incomingJson.backupProfiles![1], incomingJson.backupProfiles);
assert.deepEqual(pickedIncoming.shields, withIndependent.shields);
assert.notEqual(pickedIncoming.entries[0].id, withIndependent.entries[0].id);
const mergedRes = mergeIncomingProfile(cleanProfile, pickedIncoming);
assert.equal(mergedRes.added, 4);
assert.equal(mergedRes.mergedShields, 2);
assert.deepEqual(wordShieldItems(mergedRes.profile, '母父'), [{ word: '父母', codes: ['fumu', 'fm'] }]);

console.log('PASS: shields normalization, subset & independent multi-code shields, code retention, same-code sync, per-IME demotion, and v6 backup.');
