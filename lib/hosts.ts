import { PUBLIC_HOSTS, type Language } from "./site-config.ts";
export type Locale = Language;
export type HostInfo = {
  kind: "public" | "preview" | "local";
  hostname: string;
  locale: Locale;
  apex?: string;
  www: boolean;
};
export function normaliseHost(raw: string): string | null {
  if (!raw || raw.length > 253 || /[\s,@/\\#?]/.test(raw)) return null;
  if (/^\[::1\](?::\d{1,5})?$/.test(raw)) return "[::1]";
  if (!/^[a-z\d.-]+(?::\d{1,5})?$/i.test(raw)) return null;
  return raw.split(":")[0].toLowerCase().replace(/\.$/, "");
}
export function inspectHost(
  raw: string,
  options: { previewHosts?: string[]; allowLocal?: boolean } = {},
): HostInfo | null {
  const hostname = normaliseHost(raw);
  if (!hostname) return null;
  for (const [locale, apex] of Object.entries(PUBLIC_HOSTS) as [
    Locale,
    string,
  ][]) {
    if (hostname === apex || hostname === `www.${apex}`)
      return {
        kind: "public",
        hostname,
        locale,
        apex,
        www: hostname.startsWith("www."),
      };
  }
  if (
    options.allowLocal &&
    ["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  )
    return { kind: "local", hostname, locale: "sv", www: false };
  if (
    (options.previewHosts || []).some(
      (value) => normaliseHost(value) === hostname,
    )
  )
    return { kind: "preview", hostname, locale: "sv", www: false };
  return null;
}
export function deploymentHosts() {
  return [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ...(process.env.LEGIBLY_PREVIEW_HOSTS || "").split(","),
  ].filter((value): value is string => !!value);
}
export function requestHost(raw: string) {
  return inspectHost(raw, {
    previewHosts: deploymentHosts(),
    allowLocal: !process.env.VERCEL,
  });
}
export function localeForHeaders(headers: Pick<Headers, "get">): Locale {
  const info = requestHost(headers.get("host") || "localhost");
  if (!info) throw new Error("Unrecognised host.");
  if (info.kind === "public") return info.locale;
  return headers.get("x-legibly-locale") === "en" ? "en" : "sv";
}
export function publicDomainsReady(): Locale[] {
  return (process.env.LEGIBLY_PUBLIC_DOMAINS_READY || "")
    .split(",")
    .flatMap((value) =>
      value === "se" ? ["sv" as const] : value === "eu" ? ["en" as const] : [],
    );
}
export function indexableHost(raw: string) {
  const info = requestHost(raw);
  return (
    !!info &&
    info.kind === "public" &&
    !info.www &&
    publicDomainsReady().includes(info.locale) &&
    process.env.LEGIBLY_INDEXABLE === "true" &&
    (!process.env.VERCEL || process.env.VERCEL_ENV === "production")
  );
}
export function canonicalRedirect(
  info: HostInfo,
  protocol: string,
  path: string,
  query: string,
): string | null {
  if (info.kind !== "public") return null;
  return info.www || protocol !== "https:"
    ? `https://${info.apex}${path}${query}`
    : null;
}
