import type { Entry, Profile, ShieldItem } from './lexicon';

const CONTROL_RE = /[\u0000-\u001f\u007f]/;

export type ShieldSpec = { word: string; codes?: string[] };

export function shieldItemWord(item: ShieldItem | ShieldSpec): string {
  return typeof item === 'string' ? item : item.word;
}

export function shieldItemCodes(item: ShieldItem | ShieldSpec): string[] | undefined {
  return typeof item === 'string' ? undefined : item.codes;
}

export function toShieldSpec(item: ShieldItem | ShieldSpec): ShieldSpec {
  const word = shieldItemWord(item).trim();
  const codes = shieldItemCodes(item);
  return codes && codes.length > 0 ? { word, codes: [...codes] } : { word };
}

export function normalizeShieldCodeList(codes: Iterable<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of codes) {
    const text = raw.trim();
    if (!text || text.length > 100 || CONTROL_RE.test(text) || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= 50) break;
  }
  return out;
}

export function parseShieldCodeInput(raw: string): string[] {
  return normalizeShieldCodeList(raw.split(/[,，、;；\r\n\s]+/));
}

export function compactShieldItem(spec: ShieldSpec): ShieldItem {
  const word = spec.word.trim();
  const codes = spec.codes ? normalizeShieldCodeList(spec.codes) : [];
  return codes.length > 0 ? { word, codes } : word;
}

export function normalizeShieldItems(items: Iterable<ShieldItem | ShieldSpec>): ShieldItem[] {
  const order: string[] = [];
  const map = new Map<string, string[] | undefined>();
  for (const raw of items) {
    const word = shieldItemWord(raw).trim();
    if (!word || word.length > 100 || CONTROL_RE.test(word)) continue;
    const rawCodes = shieldItemCodes(raw);
    const cleanedCodes = rawCodes ? normalizeShieldCodeList(rawCodes) : undefined;
    const nextCodes = cleanedCodes && cleanedCodes.length > 0 ? cleanedCodes : undefined;
    if (!map.has(word)) {
      if (order.length >= 50) continue;
      order.push(word);
      map.set(word, nextCodes);
    } else {
      const prev = map.get(word);
      if (prev && nextCodes) {
        map.set(word, normalizeShieldCodeList([...prev, ...nextCodes]));
      } else if (!prev || !nextCodes) {
        map.set(word, prev || nextCodes);
      }
    }
  }
  return order.map((word) => {
    const codes = map.get(word);
    return codes && codes.length > 0 ? { word, codes } : word;
  });
}

export function wordShieldItems(profile: Profile | undefined, phrase: string): ShieldSpec[] {
  const raw = profile?.shields?.[phrase];
  if (!raw || !raw.length) return [];
  return raw.map(toShieldSpec);
}

export function wordShields(profile: Profile | undefined, phrase: string): string[] {
  return wordShieldItems(profile, phrase).map((item) => item.word);
}

export function hasShields(profile: Profile | undefined, phrase: string): boolean {
  return (profile?.shields?.[phrase]?.length || 0) > 0;
}

export function effectiveShieldCodes(entryCodes: string[], spec: ShieldSpec): string[] {
  if (spec.codes && spec.codes.length > 0) return normalizeShieldCodeList(spec.codes);
  return normalizeShieldCodeList(entryCodes);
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

export function setWordShields(profile: Profile, phrase: string, rawItems: (ShieldItem | ShieldSpec)[]): Profile {
  const cleaned = normalizeShieldItems(rawItems);
  const nextMap: Record<string, ShieldItem[]> = { ...(profile.shields || {}) };
  if (cleaned.length > 0) {
    nextMap[phrase] = cleaned;
  } else {
    delete nextMap[phrase];
  }
  const { shields: _prev, ...rest } = profile;
  return Object.keys(nextMap).length > 0 ? { ...rest, shields: nextMap } : rest;
}

export function syncWordShields(profile: Profile, phrase: string, rawItems: (ShieldItem | ShieldSpec)[]): Profile {
  const cleaned = normalizeShieldItems(rawItems);
  const targets = [phrase, ...sameCodePhrases(profile, phrase)];
  const nextMap: Record<string, ShieldItem[]> = { ...(profile.shields || {}) };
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
): { shields?: Record<string, ShieldItem[]> } {
  if (!profile.shields) return {};
  const words = new Set(entries.map((e) => e.phrase));
  const next: Record<string, ShieldItem[]> = {};
  for (const [oldWord, list] of Object.entries(profile.shields)) {
    const target = rename && oldWord === rename.from && !words.has(oldWord) ? rename.to : oldWord;
    if (!words.has(target)) continue;
    const merged = normalizeShieldItems([...(next[target] || []), ...list]);
    if (merged.length > 0) next[target] = merged;
  }
  return Object.keys(next).length > 0 ? { shields: next } : {};
}

export type ShieldRow = { code: string; words: string[] };

export function buildShieldRows(profile: Profile, exportedEntries: Entry[]): ShieldRow[] {
  if (!profile.shields || !Object.keys(profile.shields).length) return [];
  const codesByPhrase = new Map<string, string[]>();
  const phraseOrder: string[] = [];
  for (const e of exportedEntries) {
    if (!codesByPhrase.has(e.phrase)) {
      codesByPhrase.set(e.phrase, []);
      phraseOrder.push(e.phrase);
    }
    if (e.code) {
      const list = codesByPhrase.get(e.phrase)!;
      if (!list.includes(e.code)) list.push(e.code);
    }
  }
  const byCode = new Map<string, string[]>();
  const order: string[] = [];
  for (const phrase of phraseOrder) {
    const specs = wordShieldItems(profile, phrase);
    if (!specs.length) continue;
    const entryCodes = codesByPhrase.get(phrase) || [];
    for (const spec of specs) {
      const targetCodes = spec.codes && spec.codes.length > 0
        ? spec.codes
        : (entryCodes.length > 0 ? entryCodes : ['无输入码']);
      for (const code of targetCodes) {
        if (!byCode.has(code)) {
          byCode.set(code, []);
          order.push(code);
        }
        const bucket = byCode.get(code)!;
        if (!bucket.includes(spec.word)) bucket.push(spec.word);
      }
    }
  }
  return order.map((code) => ({ code, words: byCode.get(code)! }));
}

export function buildShieldListText(profile: Profile, exportedEntries: Entry[]): string {
  const rows = buildShieldRows(profile, exportedEntries);
  if (!rows.length) return '';
  const lines = [
    '# 屏蔽清单（按输入码整理）',
    '# 说明：在输入法中打出对应输入码，长按或右键不需要的候选词选择「移除建议 / 屏蔽」即可。',
    ''
  ];
  for (const row of rows) {
    lines.push(`[${row.code}]  ${row.words.join('、')}`);
  }
  return lines.join('\r\n') + '\r\n';
}
