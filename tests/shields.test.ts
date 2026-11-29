import { strict as assert } from 'node:assert';
import { unzipSync, strFromU8 } from 'fflate';
import { backupDocument, initialDocument, parseBackup, type Entry } from '../src/lib/lexicon';
import { parseShieldInput, sameCodePhrases, setWordShields, syncWordShields, wordShields } from '../src/lib/shields';
import { savePhraseSheet } from '../src/lib/phrase-sheet';
import { withEntries } from '../src/lib/relations';
import { exportPackage, planExport } from '../src/lib/export';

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

// Same-code sync updates peers and clears them together
const synced = syncWordShields(cleanProfile, '正选词', ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '正选词'), ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '普通词'), ['待压低词A', '待压低词B']);
assert.deepEqual(wordShields(synced, '无屏蔽'), []);
const syncedPlan = planExport(synced, 'sogou');
assert.equal((syncedPlan.shieldListText.match(/\[ceshi\]/g) || []).length, 1, 'same-code shield list deduplicates by code');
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

// Desktop export promotes shielded entry to priority 1 & includes 屏蔽清单.txt
const sogouPlan = planExport(withShield, 'sogou');
assert.equal(sogouPlan.entries[0].phrase, '正选词');
assert.equal(sogouPlan.entries[0].priority, 1);
assert.equal(sogouPlan.promotions.length, 1);
assert.equal(sogouPlan.promotions[0].fromPriority, 3);
assert.equal(sogouPlan.promotions[0].toPriority, 1);
assert.match(sogouPlan.shieldListText, /\[ceshi\]\s+待压低词A、待压低词B/);
const sogouZip = unzipSync(exportPackage(withShield, 'sogou'));
assert.ok(sogouZip['屏蔽清单.txt']);
assert.match(strFromU8(sogouZip['屏蔽清单.txt']), /待压低词A、待压低词B/);

// Gboard export keeps PersonalDictionary.zip pure while still populating plan.promotions & shieldListText
const gboardPlan = planExport(withShield, 'gboard');
assert.equal(gboardPlan.entries[0].phrase, '正选词');
assert.equal(gboardPlan.promotions.length, 1);
assert.ok(gboardPlan.shieldListText.length > 0);
const gboardZip = unzipSync(exportPackage(withShield, 'gboard'));
assert.deepEqual(Object.keys(gboardZip), ['dictionary.txt']);

// Backup v6 roundtrip & backward compatibility
const backed = backupDocument({ profiles: [withShield] });
assert.equal(backed.version, 6);
const parsed = parseBackup(backed);
assert.deepEqual(parsed.profiles[0].shields, withShield.shields);

console.log('PASS: shields normalization, same-code sync, rename/delete lifecycle, export auto-promotion, deduplicated shield list file, and v6 backup roundtrip.');
