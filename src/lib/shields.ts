import type { Entry, Profile } from './lexicon';

const CONTROL_RE = /[\u0000-\u001f\u007f]/;

export function wordShields(profile: Profile | undefined, phrase: string): string[] {
  return profile?.shields?.[phrase] || [];
}

export function hasShields(profile: Profile | undefined, phrase: string): boolean {
  return wordShields(profile, phrase).length > 0;
}

export function normalizeShieldList(items: Iterable<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const text = raw.trim();
    if (!text || text.length > 100 || CONTROL_RE.test(text) || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= 50) break;
  }
  return out;
}

export function parseShieldInput(raw: string): string[] {
  return normalizeShieldList(raw.split(/[,，、;；\r\n\s]+/));
}

export function sameCodePhrases(profile: Profile, phrase: string, customCodes?: Iterable<string>): string[] {
  const codeSet = new Set<string>();
  if (customCodes) {
    for (const c of customCodes) {
      const trimmed = c.trim();
      if (trimmed) codeSet.add(trimmed);
    }
  } else {
    for (const e of profile.entries) {
      if (e.phrase === phrase && e.code) codeSet.add(e.code);
    }
  }
  if (!codeSet.size) return [];
  const peers: string[] = [];
  const seen = new Set<string>([phrase]);
  for (const e of profile.entries) {
    if (e.code && codeSet.has(e.code) && !seen.has(e.phrase)) {
      seen.add(e.phrase);
      peers.push(e.phrase);
    }
  }
  return peers;
}

export function setWordShields(profile: Profile, phrase: string, rawItems: string[]): Profile {
  const cleaned = normalizeShieldList(rawItems);
  const nextMap: Record<string, string[]> = { ...(profile.shields || {}) };
  if (cleaned.length > 0) {
    nextMap[phrase] = cleaned;
  } else {
    delete nextMap[phrase];
  }
  const { shields: _prev, ...rest } = profile;
  return Object.keys(nextMap).length > 0 ? { ...rest, shields: nextMap } : rest;
}

export function syncWordShields(profile: Profile, phrase: string, rawItems: string[]): Profile {
  const cleaned = normalizeShieldList(rawItems);
  const targets = [phrase, ...sameCodePhrases(profile, phrase)];
  const nextMap: Record<string, string[]> = { ...(profile.shields || {}) };
  for (const target of targets) {
    if (cleaned.length > 0) {
      nextMap[target] = cleaned;
    } else {
      delete nextMap[target];
    }
  }
  const { shields: _prev, ...rest } = profile;
  return Object.keys(nextMap).length > 0 ? { ...rest, shields: nextMap } : rest;
}

export function carryWordShields(
  profile: Profile,
  entries: Entry[],
  rename?: { from: string; to: string }
): { shields?: Record<string, string[]> } {
  if (!profile.shields) return {};
  const words = new Set(entries.map((e) => e.phrase));
  const next: Record<string, string[]> = {};
  for (const [oldWord, list] of Object.entries(profile.shields)) {
    const target = rename && oldWord === rename.from && !words.has(oldWord) ? rename.to : oldWord;
    if (!words.has(target)) continue;
    const merged = normalizeShieldList([...(next[target] || []), ...list]);
    if (merged.length > 0) next[target] = merged;
  }
  return Object.keys(next).length > 0 ? { shields: next } : {};
}

export function buildShieldListText(profile: Profile, exportedEntries: Entry[]): string {
  if (!profile.shields || !Object.keys(profile.shields).length) return '';
  const shieldsByCode = new Map<string, string[]>();
  const codeOrder: string[] = [];
  for (const e of exportedEntries) {
    const list = profile.shields[e.phrase];
    if (!list || !list.length) continue;
    const key = e.code || '无输入码';
    if (!shieldsByCode.has(key)) {
      shieldsByCode.set(key, []);
      codeOrder.push(key);
    }
    const bucket = shieldsByCode.get(key)!;
    for (const item of list) {
      if (!bucket.includes(item)) bucket.push(item);
    }
  }
  if (!codeOrder.length) return '';
  const lines = [
    '# 屏蔽清单（按输入码整理）',
    '# 说明：在输入法中打出对应输入码，长按或右键不需要的候选词选择「移除建议 / 屏蔽」即可。',
    ''
  ];
  for (const code of codeOrder) {
    const shields = shieldsByCode.get(code)!;
    lines.push(`[${code}]  ${shields.join('、')}`);
  }
  return lines.join('\r\n') + '\r\n';
}

export type ShieldRow = { code: string; words: string[] };

export function buildShieldRows(profile: Profile, exportedEntries: Entry[]): ShieldRow[] {
  if (!profile.shields || !Object.keys(profile.shields).length) return [];
  const byCode = new Map<string, string[]>();
  const order: string[] = [];
  for (const e of exportedEntries) {
    const list = profile.shields[e.phrase];
    if (!list || !list.length) continue;
    const key = e.code || '无输入码';
    if (!byCode.has(key)) {
      byCode.set(key, []);
      order.push(key);
    }
    const bucket = byCode.get(key)!;
    for (const item of list) {
      if (!bucket.includes(item)) bucket.push(item);
    }
  }
  return order.map((code) => ({ code, words: byCode.get(code)! }));
}
