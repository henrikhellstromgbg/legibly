/** Public language names, not a claim that every text engine supports each language. */
export type LanguageRecord = readonly [tag: string, ...names: string[]];
export type LanguageOption = {
  tag: string;
  label: string;
  keywords: readonly string[];
};

/** Parse IANA's folded, repeated-field registry format without changing its identifiers. */
export function parseLanguageRegistry(source: string): {
  fileDate: string;
  records: LanguageRecord[];
} {
  const fileDate = /^File-Date: (\d{4}-\d{2}-\d{2})\r?$/m.exec(source)?.[1];
  if (!fileDate) throw new Error("The language registry has no file date.");
  const records: LanguageRecord[] = [];
  for (const block of source.split(/^%%\r?$/m).slice(1)) {
    const fields = new Map<string, string[]>();
    let previous = "";
    for (const line of block.trim().split(/\r?\n/)) {
      if (/^\s/.test(line) && previous) {
        const values = fields.get(previous)!;
        values[values.length - 1] += ` ${line.trim()}`;
      } else {
        const match = /^([^:]+): (.*)$/.exec(line);
        if (!match) continue;
        previous = match[1];
        fields.set(previous, [...(fields.get(previous) || []), match[2]]);
      }
    }
    const tag = fields.get("Subtag")?.[0];
    const scope = fields.get("Scope")?.[0];
    if (
      fields.get("Type")?.[0] !== "language" ||
      fields.has("Deprecated") ||
      !tag ||
      !/^[a-z]{2,3}$/.test(tag) ||
      scope === "collection" ||
      scope === "special"
    )
      continue;
    const names = fields.get("Description");
    if (!names?.length) throw new Error(`The language ${tag} has no name.`);
    records.push([tag, ...new Set(names)]);
  }
  return { fileDate, records };
}

export function canonicalLanguageSelection(value: string): string {
  const tag = Intl.getCanonicalLocales(value.trim())[0];
  if (!tag) throw new RangeError("Choose a valid language.");
  return tag;
}

function namesFor(locale: string) {
  return new Intl.DisplayNames([locale], {
    type: "language",
    fallback: "none",
  });
}
function readableName(
  names: Intl.DisplayNames,
  tag: string,
): string | undefined {
  const value = names.of(tag);
  return value && value.toLowerCase() !== tag.toLowerCase() ? value : undefined;
}

/** A readable label is available synchronously for common current values, including regional tags. */
export function currentLanguageLabel(
  value: string,
  locale: "sv" | "en",
): string | undefined {
  try {
    const tag = canonicalLanguageSelection(value),
      names = namesFor(locale);
    if (!readableName(names, new Intl.Locale(tag).language)) return undefined;
    return readableName(names, tag);
  } catch {
    return undefined;
  }
}

/** Fold accents for search while preserving the official/localised display names. */
export function languageSearchKey(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function languageOptions(
  records: readonly LanguageRecord[],
  locale: "sv" | "en",
): LanguageOption[] {
  const names = namesFor(locale),
    alternateNames = namesFor(locale === "sv" ? "en" : "sv"),
    groups = new Map<string, { names: string[]; keywords: Set<string> }>();
  // Prefer the record matching the canonical identifier over an alias record.
  for (const record of [...records].sort(
    (a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]),
  )) {
    const [sourceTag, ...descriptions] = record;
    const tag = canonicalLanguageSelection(sourceTag);
    let group = groups.get(tag);
    if (!group) {
      group = { names: descriptions, keywords: new Set() };
      groups.set(tag, group);
    }
    if (sourceTag === tag) group.names = descriptions;
    for (const text of [sourceTag, ...descriptions]) group.keywords.add(text);
  }
  const options: LanguageOption[] = [];
  for (const [tag, group] of groups) {
    const localizedLabel = readableName(names, tag);
    const label = localizedLabel || group.names[0];
    group.keywords.add(tag);
    group.keywords.add(label);
    const alternateLabel = readableName(alternateNames, tag);
    if (alternateLabel) group.keywords.add(alternateLabel);
    if (
      (localizedLabel || alternateLabel) &&
      Intl.DisplayNames.supportedLocalesOf([tag], { localeMatcher: "lookup" })
        .length
    ) {
      const nativeName = readableName(namesFor(tag), tag);
      if (nativeName) group.keywords.add(nativeName);
    }
    options.push({ tag, label, keywords: [...group.keywords] });
  }
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return options.sort((a, b) => collator.compare(a.label, b.label));
}

/** Keep an existing regional/script value rather than silently replacing it with its base language. */
export function selectedLanguageOption(
  value: string,
  locale: "sv" | "en",
  options: readonly LanguageOption[],
): LanguageOption | undefined {
  let tag: string;
  try {
    tag = canonicalLanguageSelection(value);
  } catch {
    return undefined;
  }
  const exact = options.find((option) => option.tag === tag);
  if (exact) return exact;
  const base = options.find(
    (option) => option.tag === new Intl.Locale(tag).language,
  );
  const label = currentLanguageLabel(tag, locale) || base?.label;
  return label
    ? { tag, label, keywords: [tag, label, ...(base?.keywords || [])] }
    : undefined;
}

/** Search the whole catalogue first; only mounted results are limited. Exact aliases/codes rank first. */
export function searchLanguages(
  options: readonly LanguageOption[],
  query: string,
  limit = 100,
): { options: LanguageOption[]; total: number } {
  const search = languageSearchKey(query);
  const matches = options
    .map((option) => {
      const keys = option.keywords.map(languageSearchKey);
      const rank = !search
        ? 1
        : keys.some((key) => key === search)
          ? 0
          : keys.some((key) => key.startsWith(search))
            ? 1
            : keys.some((key) => key.includes(search))
              ? 2
              : -1;
      return { option, rank };
    })
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank);
  return {
    options: matches.slice(0, limit).map((item) => item.option),
    total: matches.length,
  };
}
