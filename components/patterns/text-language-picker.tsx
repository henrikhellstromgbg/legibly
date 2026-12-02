"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { cn } from "@/lib/utils";
import {
  currentLanguageLabel,
  languageOptions,
  selectedLanguageOption,
  searchLanguages,
  type LanguageRecord,
} from "@/lib/language-catalog";

let catalogPromise: Promise<readonly LanguageRecord[]> | null = null;
function loadCatalog() {
  catalogPromise ??= import("@/lib/data/language-subtags")
    .then((module) => module.LANGUAGE_RECORDS)
    .catch((error) => {
      catalogPromise = null;
      throw error;
    });
  return catalogPromise;
}

export function TextLanguagePicker({
  id,
  value,
  onValueChange,
  onDetect,
  lang,
}: {
  id: string;
  value: string;
  onValueChange: (tag: string) => void;
  onDetect?: () => void;
  lang: "sv" | "en";
}) {
  const sv = lang === "sv";
  const [listId, setListId] = useState<string | undefined>();
  const captureList = useCallback((node: HTMLDivElement | null) => {
    setListId(node?.id);
  }, []);
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const [records, setRecords] = useState<readonly LanguageRecord[] | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const immediateLabel = useMemo(
    () => currentLanguageLabel(value, lang),
    [value, lang],
  );
  useEffect(() => {
    if (records || failed || (!open && immediateLabel)) return;
    let active = true;
    loadCatalog()
      .then((data) => {
        if (active) setRecords(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [records, failed, open, immediateLabel]);
  const options = useMemo(
    () => (records ? languageOptions(records, lang) : []),
    [records, lang],
  );
  const selected = useMemo(
    () => selectedLanguageOption(value, lang, options),
    [value, lang, options],
  );
  const candidates = useMemo(
    () =>
      selected
        ? [selected, ...options.filter((option) => option.tag !== selected.tag)]
        : options,
    [selected, options],
  );
  const matches = useMemo(
    () => searchLanguages(candidates, query),
    [candidates, query],
  );
  const pending = !records && !failed;
  const label =
    selected?.label ||
    immediateLabel ||
    uiCopy(
      pending
        ? "language-picker-loading"
        : value
          ? "language-picker-unnamed-selection"
          : "language-picker-choose",
      sv,
    );
  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }
  return (
    <div
      className="flex min-w-0 flex-wrap items-start gap-3"
      data-text-language-picker
    >
      <div className="max-w-full min-w-0">
        <Label htmlFor={id} className="sr-only">
          {uiCopy("tools-texttool-text-language", sv)}
        </Label>
        <Popover open={open} onOpenChange={changeOpen}>
          <PopoverTrigger asChild>
            <Button
              id={id}
              type="button"
              variant="outline"
              size="control"
              role="combobox"
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              aria-haspopup="listbox"
              aria-label={`${uiCopy("tools-texttool-text-language", sv)}: ${label}`}
              className="max-w-full justify-between gap-3 px-3 text-left font-normal whitespace-normal"
            >
              <span className="min-w-0 break-words" dir="auto">
                {uiCopy("tools-texttool-text-language", sv)}: {label}
              </span>
              <ChevronsUpDown
                aria-hidden="true"
                className="size-4 shrink-0 opacity-50"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[var(--text-settings-width)] max-w-[calc(100vw_-_var(--space-8))] p-0"
          >
            <Command
              shouldFilter={false}
              defaultValue={selected?.tag}
              label={uiCopy("tools-texttool-text-language", sv)}
            >
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder={uiCopy("language-picker-search", sv)}
                aria-label={uiCopy("language-picker-search", sv)}
              />
              <CommandList
                ref={captureList}
                aria-label={uiCopy("tools-texttool-text-language", sv)}
              >
                {!failed && (
                  <CommandEmpty>
                    {uiCopy(
                      pending
                        ? "language-picker-loading"
                        : "language-picker-empty",
                      sv,
                    )}
                  </CommandEmpty>
                )}
                <CommandGroup>
                  {onDetect && !query && (
                    <CommandItem value="automatic-language" onSelect={() => { onDetect(); changeOpen(false); }}>
                      {uiCopy("tools-texttool-detect-language", sv)}
                    </CommandItem>
                  )}
                  {matches.options.map((option) => (
                    <CommandItem
                      key={option.tag}
                      value={option.tag}
                      onSelect={() => {
                        onValueChange(option.tag);
                        changeOpen(false);
                      }}
                    >
                      <span className="min-w-0 flex-1 break-words" dir="auto">
                        {option.label}
                      </span>
                      <Check
                        aria-hidden="true"
                        className={cn(
                          "size-4 shrink-0",
                          selected?.tag === option.tag
                            ? "opacity-100"
                            : "opacity-0",
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
              {failed && (
                <div className="p-3">
                  <p role="alert">{uiCopy("language-picker-load-error", sv)}</p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2"
                    onClick={() => setFailed(false)}
                  >
                    {uiCopy("language-picker-retry", sv)}
                  </Button>
                </div>
              )}
              {!pending && matches.total > matches.options.length && (
                <p
                  role="status"
                  className="border-t px-3 py-2 text-base text-muted-foreground"
                >
                  {uiCopy("language-picker-more", sv)}
                </p>
              )}
            </Command>
          </PopoverContent>
        </Popover>
      </div>

    </div>
  );
}
