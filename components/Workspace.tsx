"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { workspaceCopy } from "@/lib/i18n/workspace-copy";
import "@/components/patterns/workspace-layout.css";

import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import "@/components/patterns/scan-controls.css";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScanDisclosure } from "@/components/patterns/scan-disclosure";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import ReportView from "@/components/ReportView";
import {
  VIEWPORTS,
  type ScanReport,
  type ViewportName,
} from "@/lib/scan-types";
import type { Comparison } from "@/lib/monitoring";

type Site = {
  id: string;
  origin: string;
  verificationToken: string;
  verifiedAt: string | null;
  selectedUrls: string[];
  viewports: ViewportName[];
  nextScanAt: string | null;
  notifications: boolean;
  scheduleEnabled: boolean;
};
type SavedReport = {
  id: string;
  siteId: string;
  createdAt: string;
  summary?: ScanReport["summary"];
};
type Job = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  siteId?: string;
  error?: string;
  reportId?: string;
};
type Account = {
  email: string;
  plan: string;
  trialEndsAt?: string;
  emailVerified: boolean;
};
type WorkspaceData = {
  account: Account | null;
  sites?: Site[];
  reports?: SavedReport[];
  jobs?: Job[];
};
type Discovery = {
  pages: { url: string; source: string }[];
  failures: { url: string; error: string }[];
  truncated: boolean;
};
const jobLabels: Record<Job["status"], string> = {
  queued: workspaceCopy["i-ko"],
  running: workspaceCopy["skanning-pagar"],
  completed: workspaceCopy["slutford"],
  failed: workspaceCopy["kunde-inte-slutforas"],
};

function formatDate(value: string | null | undefined) {
  if (!value) return workspaceCopy["inte-planerad"];
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat("sv-SE", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function api<T>(
  path: string,
  method = "GET",
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal,
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new RequestError(
      result?.error ||
        workspaceCopy["atgarden-kunde-inte-slutforas-forsok-igen"],
      response.status,
    );
  return result as T;
}

async function loadWorkspace(): Promise<WorkspaceData> {
  try {
    return await api<WorkspaceData>("/api/workspace");
  } catch (error) {
    if (error instanceof RequestError && error.status === 401)
      return { account: null };
    throw error;
  }
}

function SiteEditor({
  site,
  pageLimit,
  emailVerified,
  onRefresh,
  onJob,
  onError,
  onMessage,
}: {
  site: Site;
  pageLimit: number;
  emailVerified: boolean;
  onRefresh: () => Promise<void>;
  onJob: (job: Job) => void;
  onError: (message: string) => void;
  onMessage: (message: string) => void;
}) {
  const [pages, setPages] = useState(site.selectedUrls.join("\n"));
  const [viewports, setViewports] = useState<ViewportName[]>(site.viewports);
  const [notifications, setNotifications] = useState(site.notifications);
  const [discovery, setDiscovery] = useState<Discovery | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = [
    ...new Set(
      pages
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
    ),
  ];
  const hostname = (() => {
    try {
      return new URL(site.origin).hostname;
    } catch {
      return site.origin;
    }
  })();

  async function act(action: () => Promise<void>) {
    setBusy(true);
    onError("");
    onMessage("");
    try {
      await action();
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : workspaceCopy["atgarden-misslyckades"],
      );
    } finally {
      setBusy(false);
    }
  }
  function validSelection() {
    if (!selected.length || selected.length > pageLimit)
      throw new Error(workspaceCopy["valj-mellan-1-och-sidor"](pageLimit));
    for (const value of selected) {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        throw new Error(workspaceCopy["ange-en-fullstandig-sidadress"](value));
      }
      if (url.origin !== new URL(site.origin).origin)
        throw new Error(
          workspaceCopy[
            "alla-valda-sidor-maste-tillhora-samma-webbplats-och-anvanda-samma-protokoll"
          ],
        );
    }
    if (!viewports.length)
      throw new Error(workspaceCopy["valj-minst-en-skarmstorlek"]);
  }
  async function save() {
    validSelection();
    await api(`/api/sites/${site.id}`, "PATCH", {
      selectedUrls: selected,
      viewports,
      notifications,
    });
    await onRefresh();
  }
  function togglePage(url: string, checked: boolean) {
    const next = checked
      ? [...new Set([...selected, url])]
      : selected.filter((value) => value !== url);
    setPages(next.join("\n"));
  }
  return (
    <section className="workspace-panel" aria-labelledby={`site-${site.id}`}>
      <h3 id={`site-${site.id}`} className="workspace-layout-1">
        {site.origin}
      </h3>
      <p>
        {site.verifiedAt
          ? workspaceCopy["agarskap-verifierat"](formatDate(site.verifiedAt))
          : workspaceCopy[
              "verifiera-domanens-agarskap-innan-du-startar-bevakning-eller-hamtar-sidfors"
            ]}
      </p>
      {!site.verifiedAt && (
        <div className="workspace-stack">
          <p>
            {
              workspaceCopy[
                "lagg-till-foljande-txt-post-i-domanens-dns-posten-kan-behova-tid-for-att-bl"
              ]
            }
          </p>
          <dl>
            <dt>
              <strong>{workspaceCopy["namn"]}</strong>
            </dt>
            <dd className="workspace-wrap">
              <code>
                {workspaceCopy["legibly"]}
                {hostname}
              </code>
            </dd>
            <dt>
              <strong>{workspaceCopy["exakt-varde"]}</strong>
            </dt>
            <dd className="workspace-wrap">
              <code>{site.verificationToken}</code>
            </dd>
          </dl>
          <div>
            <Button
              size="control"
              variant="outline"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  await api(`/api/sites/${site.id}/verify`, "POST", {});
                  await onRefresh();
                  onMessage(workspaceCopy["domanens-agarskap-har-verifierats"]);
                })
              }
            >
              {workspaceCopy["kontrollera-dns-posten"]}
            </Button>
          </div>
        </div>
      )}
      <form
        className="workspace-stack"
        onSubmit={(event) => {
          event.preventDefault();
          void act(async () => {
            await save();
            onMessage(workspaceCopy["sidval-och-installningar-har-sparats"]);
          });
        }}
      >
        <Label htmlFor={`pages-${site.id}`}>
          {workspaceCopy["valda-sidor-en-fullstandig-adress-per-rad"]}
        </Label>
        <Textarea
          id={`pages-${site.id}`}
          value={pages}
          rows={5}
          onChange={(event) => setPages(event.target.value)}
          spellCheck={false}
          className="workspace-layout-2"
          aria-describedby={`pages-hint-${site.id}`}
        />
        <p id={`pages-hint-${site.id}`}>
          {selected.length} {workspaceCopy["av-hogst"]}
          {pageLimit}{" "}
          {
            workspaceCopy[
              "sidor-endast-dessa-sidor-skannas-varje-sida-och-skarmstorlek-forbrukar-en-t"
            ]
          }
        </p>
        <fieldset className="workspace-fieldset">
          <legend className="workspace-layout-3">
            {workspaceCopy["skarmstorlekar"]}
          </legend>
          <div className="workspace-row">
            {(["desktop", "mobile"] as const).map((viewport) => (
              <Label key={viewport} className="workspace-checkbox">
                <Checkbox
                  checked={viewports.includes(viewport)}
                  onCheckedChange={(checked) =>
                    setViewports((current) =>
                      checked === true
                        ? [...current, viewport]
                        : current.filter((item) => item !== viewport),
                    )
                  }
                  className="workspace-layout-4"
                />
                {workspaceCopy[viewport === "desktop" ? "desktop" : "mobile"]} ·{" "}
                {VIEWPORTS[viewport].width} × {VIEWPORTS[viewport].height}
              </Label>
            ))}
          </div>
        </fieldset>
        <Label className="workspace-checkbox">
          <Checkbox
            checked={notifications}
            disabled={!emailVerified}
            onCheckedChange={(checked) => setNotifications(checked === true)}
            className="workspace-layout-4"
          />
          {
            workspaceCopy[
              "jag-vill-ha-e-postsammanfattningar-om-betydelsefulla-forandringar-for-konto"
            ]
          }
        </Label>
        {!emailVerified && (
          <p>
            {
              workspaceCopy[
                "verifiera-kontots-e-postadress-innan-du-aktiverar-sammanfattningar"
              ]
            }
          </p>
        )}
        <div className="workspace-row">
          <Button
            size="control"
            variant="outline"
            type="submit"
            disabled={busy}
          >
            {workspaceCopy["spara-sidval"]}
          </Button>
          <Button
            size="control"
            variant="default"
            type="button"
            disabled={busy || !site.verifiedAt}
            onClick={() =>
              act(async () => {
                await save();
                const result = await api<{ jobId: string }>(
                  `/api/sites/${site.id}/scan`,
                  "POST",
                  {},
                );
                onJob({ id: result.jobId, siteId: site.id, status: "queued" });
                onMessage(
                  workspaceCopy[
                    "skanningen-ligger-i-kon-resultatet-visas-automatiskt-nar-det-ar-klart"
                  ],
                );
              })
            }
          >
            {workspaceCopy["spara-och-skanna"]}
          </Button>
        </div>
      </form>
      <div className="workspace-stack">
        <div>
          <Button
            size="control"
            variant="outline"
            type="button"
            disabled={busy || !site.verifiedAt}
            onClick={() =>
              act(async () => {
                const result = await api<Discovery>(
                  `/api/sites/${site.id}/discover`,
                  "POST",
                  {},
                );
                setDiscovery(result);
                onMessage(
                  workspaceCopy[
                    "sidforslag-hamtade-markera-vilka-sidor-du-vill-valja-och-spara-sidvalet"
                  ],
                );
              })
            }
          >
            {workspaceCopy["hamta-sidforslag"]}
          </Button>
        </div>
        {discovery && (
          <fieldset className="workspace-fieldset">
            <legend className="workspace-layout-5">
              {workspaceCopy["valj-bland-upptackta-sidor"]}
            </legend>
            <p>
              {
                workspaceCopy[
                  "att-hamta-sidforslag-startar-ingen-tillganglighetsskanning"
                ]
              }
            </p>
            {discovery.pages.map((page) => (
              <Label key={page.url} className="workspace-layout-6">
                <Checkbox
                  checked={selected.includes(page.url)}
                  disabled={
                    !selected.includes(page.url) && selected.length >= pageLimit
                  }
                  onCheckedChange={(checked) =>
                    togglePage(page.url, checked === true)
                  }
                  className="workspace-layout-7"
                />
                <span>{page.url}</span>
              </Label>
            ))}
            {discovery.truncated && (
              <p>
                {
                  workspaceCopy[
                    "gransen-for-sidforslag-naddes-det-kan-finnas-fler-sidor"
                  ]
                }
              </p>
            )}
            {discovery.failures.length > 0 && (
              <ScanDisclosure
                title={
                  <>
                    {workspaceCopy["sidor-som-inte-kunde-hamtas"]}
                    {discovery.failures.length})
                  </>
                }
              >
                <ul className="workspace-layout-8">
                  {discovery.failures.map((failure, index) => (
                    <li
                      key={`${failure.url}-${index}`}
                      className="workspace-wrap"
                    >
                      {failure.url}: {failure.error}
                    </li>
                  ))}
                </ul>
              </ScanDisclosure>
            )}
          </fieldset>
        )}
      </div>
      <p>
        {workspaceCopy["veckokontroll"]}
        {site.scheduleEnabled
          ? formatDate(site.nextScanAt)
          : workspaceCopy["avstangd"]}
        {workspaceCopy["kraver-att-bakgrundsprocessen-kors"]}
      </p>
      <div className="workspace-row">
        <Button
          size="control"
          variant="outline"
          type="button"
          disabled={busy || !site.verifiedAt}
          onClick={() =>
            act(async () => {
              await api(`/api/sites/${site.id}`, "PATCH", {
                scheduleEnabled: !site.scheduleEnabled,
              });
              await onRefresh();
              onMessage(
                site.scheduleEnabled
                  ? workspaceCopy["veckobevakningen-har-stoppats"]
                  : workspaceCopy["veckobevakningen-har-aktiverats"],
              );
            })
          }
        >
          {site.scheduleEnabled
            ? workspaceCopy["stoppa-veckobevakning"]
            : workspaceCopy["aktivera-veckobevakning"]}
        </Button>
        <Button
          size="control"
          variant="outline"
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              window.confirm(
                workspaceCopy[
                  "ta-bort-dess-rapporter-och-delningslankar-atgarden-gar-inte-att-angra"
                ](site.origin),
              )
            )
              void act(async () => {
                await api(`/api/sites/${site.id}`, "DELETE");
                await onRefresh();
                onMessage(
                  workspaceCopy[
                    "webbplatsen-och-dess-sparade-underlag-har-tagits-bort"
                  ],
                );
              });
          }}
        >
          {workspaceCopy["ta-bort-webbplats"]}
        </Button>
      </div>
    </section>
  );
}

function ChangeList({ changes }: { changes?: Comparison }) {
  if (!changes)
    return (
      <p>
        {
          workspaceCopy[
            "forandringar-visas-nar-det-finns-underlag-att-jamfora-misslyckade-sidtester"
          ]
        }
      </p>
    );
  const labels: Record<Comparison["changes"][number]["status"], string> = {
    baseline: workspaceCopy["utgangslage"],
    new: workspaceCopy["nytt"],
    recurring: workspaceCopy["kvarstar"],
    reappeared: workspaceCopy["aterkommet"],
    "no-longer-detected": workspaceCopy["upptacks-inte-langre"],
  };
  return (
    <div className="workspace-stack">
      <p>
        {
          workspaceCopy[
            "endast-jamforbara-genomforda-sidtester-anvands-att-ett-problem-inte-langre-"
          ]
        }
      </p>
      {changes.baselineChanged && (
        <p className="report-notice">
          {
            workspaceCopy[
              "nagon-sida-har-fatt-ett-nytt-utgangslage-eftersom-testmotorn-konfiguratione"
            ]
          }
        </p>
      )}
      {changes.changes.length ? (
        <ul className="workspace-layout-8">
          {changes.changes.map((entry) => (
            <li key={entry.key} className="workspace-wrap">
              <strong>{labels[entry.status]}</strong>:{" "}
              {entry.title || entry.ruleId} · {entry.url} · {entry.viewport} ·{" "}
              {entry.state}
              {entry.affectedElementDelta !== undefined &&
                entry.affectedElementDelta !== 0 && (
                  <>
                    {" "}
                    · {entry.affectedElementDelta > 0 ? "+" : ""}
                    {entry.affectedElementDelta}{" "}
                    {workspaceCopy["berorda-element-tidigare"]}
                    {entry.previousAffectedElements}
                    {workspaceCopy["nu"]}
                    {entry.affectedElements})
                  </>
                )}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          {
            workspaceCopy[
              "inga-fyndforandringar-visas-i-det-jamforbara-underlaget"
            ]
          }
        </p>
      )}
      {changes.unavailable.length > 0 && (
        <ScanDisclosure
          title={
            <>
              {workspaceCopy["underlag-som-inte-kan-jamforas"]}
              {changes.unavailable.length})
            </>
          }
        >
          <ul className="workspace-layout-8">
            {changes.unavailable.map((item, index) => (
              <li
                key={`${item.url}-${item.viewport}-${index}`}
                className="workspace-wrap"
              >
                {item.url} · {item.viewport} · {item.state}: {item.reason}
              </li>
            ))}
          </ul>
          <p>
            {
              workspaceCopy[
                "problem-pa-dessa-sidor-eller-i-dessa-tillstand-raknas-inte-som-atgardade"
              ]
            }
          </p>
        </ScanDisclosure>
      )}
    </div>
  );
}

export default function Workspace() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<"login" | "register">("login");
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [report, setReport] = useState<{
    id: string;
    report: ScanReport;
    changes?: Comparison;
  } | null>(null);
  const [share, setShare] = useState<{ url: string; expiresAt: string } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const refresh = useCallback(async () => {
    const result = await loadWorkspace();
    setData(result);
    if (!result.account) setJobs([]);
    else if (result.jobs) setJobs(result.jobs);
  }, []);
  useEffect(() => {
    let active = true;
    loadWorkspace()
      .then((result) => {
        if (active) {
          setData(result);
          setJobs(result.jobs || []);
        }
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : workspaceCopy["arbetsytan-kunde-inte-hamtas"],
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeJobIds = jobs
    .filter((job) => job.status === "queued" || job.status === "running")
    .map((job) => job.id)
    .join(",");
  useEffect(() => {
    if (!activeJobIds) return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      void Promise.all(
        activeJobIds.split(",").map(async (id) => {
          const result = await api<Job>(
            `/api/jobs/${id}`,
            "GET",
            undefined,
            controller.signal,
          );
          if (!controller.signal.aborted)
            setJobs((current) =>
              current.map((job) =>
                job.id === id ? { ...job, ...result, id } : job,
              ),
            );
          if (result.status === "completed" && !controller.signal.aborted)
            await refresh();
        }),
      ).catch((reason) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : workspaceCopy["kostatus-kunde-inte-hamtas"],
          );
      });
    }, 2500);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [activeJobIds, refresh]);

  async function act(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : workspaceCopy["atgarden-misslyckades"],
      );
    } finally {
      setBusy(false);
    }
  }
  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    await act(async () => {
      await api("/api/account", "POST", { action, email, password });
      setPassword("");
      await refresh();
      setMessage(
        action === "register"
          ? workspaceCopy[
              "kontot-ar-skapat-lagg-till-en-webbplats-for-att-borja"
            ]
          : workspaceCopy["du-ar-inloggad"],
      );
    });
  }

  return (
    <main className="legibly-shell" lang="sv">
      <a className="legibly-skip-link" href="#workspace">
        {workspaceCopy["till-arbetsytan"]}
      </a>

      <div
        id="workspace"
        className="legibly-content legibly-stack workspace-layout-9"
      >
        <h1 className="workspace-layout-10">
          {workspaceCopy["mina-webbplatser"]}
        </h1>
        <p>
          {
            workspaceCopy[
              "forhandsversion-for-att-prova-skanning-och-bevakning-betald-bevakning-ar-in"
            ]
          }
        </p>
        {error && (
          <p className="report-notice report-error" role="alert">
            {error}
          </p>
        )}
        <p role="status" aria-live="polite">
          {loading ? workspaceCopy["hamtar-arbetsytan"] : message}
        </p>
        {!loading && !data?.account && (
          <form onSubmit={submitAuth} className="workspace-panel">
            <h2 className="workspace-layout-11">
              {action === "login"
                ? workspaceCopy["logga-in"]
                : workspaceCopy["skapa-ett-provkonto"]}
            </h2>
            <p>
              {
                workspaceCopy[
                  "provkontot-galler-i-14-dagar-en-verifierad-webbplats-hogst-25-valda-sidor-o"
                ]
              }
            </p>
            <fieldset className="workspace-fieldset">
              <legend id="account-action-label" className="workspace-layout-3">
                {workspaceCopy["konto"]}
              </legend>
              <RadioGroup
                className="scan-viewport-options"
                name="account-action"
                value={action}
                onValueChange={(value) =>
                  setAction(value as "login" | "register")
                }
                aria-labelledby="account-action-label"
              >
                <Label className="scan-viewport-option" htmlFor="account-login">
                  <RadioGroupItem id="account-login" value="login" />
                  {workspaceCopy["logga-in"]}
                </Label>
                <Label
                  className="scan-viewport-option"
                  htmlFor="account-register"
                >
                  <RadioGroupItem id="account-register" value="register" />
                  {workspaceCopy["skapa-konto"]}
                </Label>
              </RadioGroup>
            </fieldset>
            <Label htmlFor="account-email">
              {workspaceCopy["e-postadress"]}
            </Label>
            <Input
              id="account-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Label htmlFor="account-password">
              {workspaceCopy["losenord"]}
              {action === "register" ? workspaceCopy["minst-12-tecken"] : ""}
            </Label>
            <Input
              id="account-password"
              type="password"
              required
              minLength={action === "register" ? 12 : undefined}
              maxLength={256}
              autoComplete={
                action === "register" ? "new-password" : "current-password"
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p>
              {
                workspaceCopy[
                  "rapporter-ar-privata-domanens-agarskap-behover-verifieras-separat-anvand-in"
                ]
              }
            </p>
            <div>
              <Button
                size="control"
                variant="default"
                type="submit"
                disabled={busy}
              >
                {busy
                  ? workspaceCopy["arbetar"]
                  : action === "login"
                    ? workspaceCopy["logga-in"]
                    : workspaceCopy["skapa-provkonto"]}
              </Button>
            </div>
          </form>
        )}
        {data?.account && (
          <>
            <section
              className="workspace-panel"
              aria-label={workspaceCopy["kontouppgifter"]}
            >
              <p className="workspace-wrap">
                {data.account.email} ·{" "}
                {["preview", "trial"].includes(data.account.plan)
                  ? workspaceCopy["provkonto"]
                  : data.account.plan}
              </p>
              {data.account.trialEndsAt && (
                <p>
                  {workspaceCopy["provperioden-slutar"]}
                  {formatDate(data.account.trialEndsAt)}.
                </p>
              )}
              {data.account.emailVerified ? (
                <p>{workspaceCopy["e-postadressen-ar-verifierad"]}</p>
              ) : (
                <div className="workspace-stack">
                  <p>
                    {
                      workspaceCopy[
                        "e-postadressen-ar-inte-verifierad-verifiering-kravs-innan-sammanfattningar-"
                      ]
                    }
                  </p>
                  <div className="workspace-row">
                    <Button
                      size="control"
                      variant="outline"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          await api("/api/account/verification", "POST", {});
                          setMessage(
                            workspaceCopy[
                              "en-verifieringslank-har-skickats-till-din-e-postadress-oppna-lanken-for-att"
                            ],
                          );
                        })
                      }
                    >
                      {workspaceCopy["verifiera-e-post"]}
                    </Button>
                    <Button
                      size="control"
                      variant="outline"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          await refresh();
                          setMessage(
                            workspaceCopy["kontouppgifterna-har-uppdaterats"],
                          );
                        })
                      }
                    >
                      {workspaceCopy["uppdatera-verifieringsstatus"]}
                    </Button>
                  </div>
                </div>
              )}
              <p>
                {
                  workspaceCopy[
                    "varje-vald-sida-skarmstorlek-tillstand-ar-en-testenhet-veckoskanningar-och-"
                  ]
                }
              </p>
              <div>
                <Button
                  size="control"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await api("/api/account", "POST", { action: "logout" });
                      setData({ account: null });
                      setJobs([]);
                      setReport(null);
                      setShare(null);
                      setMessage(workspaceCopy["du-ar-utloggad"]);
                    })
                  }
                >
                  {workspaceCopy["logga-ut"]}
                </Button>
              </div>
            </section>
            <form
              className="workspace-panel"
              onSubmit={(event) => {
                event.preventDefault();
                void act(async () => {
                  await api("/api/sites", "POST", { url: siteUrl });
                  setSiteUrl("");
                  await refresh();
                  setMessage(
                    workspaceCopy[
                      "webbplatsen-ar-tillagd-verifiera-nu-domanens-agarskap"
                    ],
                  );
                });
              }}
            >
              <h2 className="workspace-layout-11">
                {workspaceCopy["lagg-till-en-webbplats"]}
              </h2>
              <Label htmlFor="site-url">
                {workspaceCopy["webbplatsens-adress"]}
              </Label>
              <Input
                id="site-url"
                type="url"
                placeholder={sharedText["workspace-https-exempel-se"]}
                required
                value={siteUrl}
                onChange={(event) => setSiteUrl(event.target.value)}
              />
              <div>
                <Button
                  size="control"
                  variant="default"
                  type="submit"
                  disabled={busy}
                >
                  {workspaceCopy["lagg-till-webbplats"]}
                </Button>
              </div>
            </form>
            <section aria-label={workspaceCopy["dina-webbplatser"]}>
              {!data.sites?.length && (
                <p>
                  {workspaceCopy["du-har-inte-lagt-till-nagon-webbplats-annu"]}
                </p>
              )}
              {data.sites?.map((site) => (
                <SiteEditor
                  key={`${site.id}-${site.verifiedAt}-${site.selectedUrls.join("|")}-${site.viewports.join("|")}-${site.nextScanAt}-${site.scheduleEnabled}-${site.notifications}-${data.account?.emailVerified}`}
                  site={site}
                  emailVerified={data.account?.emailVerified ?? false}
                  pageLimit={data.account?.plan === "agency" ? 100 : 25}
                  onRefresh={refresh}
                  onError={setError}
                  onMessage={setMessage}
                  onJob={(job) =>
                    setJobs((current) => [
                      job,
                      ...current.filter((item) => item.id !== job.id),
                    ])
                  }
                />
              ))}
            </section>
            {jobs.length > 0 && (
              <section className="workspace-panel" aria-labelledby="jobs-title">
                <h2 id="jobs-title" className="workspace-layout-11">
                  {workspaceCopy["bakgrundsjobb"]}
                </h2>
                <ul className="workspace-layout-8">
                  {jobs.map((job) => (
                    <li key={job.id} className="workspace-layout-12">
                      <strong>{jobLabels[job.status]}</strong>
                      {job.siteId
                        ? ` · ${data.sites?.find((site) => site.id === job.siteId)?.origin || workspaceCopy["webbplats"]}`
                        : ""}
                      {job.error && <p>{job.error}</p>}
                    </li>
                  ))}
                </ul>
                <p>
                  {
                    workspaceCopy[
                      "ett-vantande-jobb-behover-en-aktiv-bakgrundsprocess-misslyckade-sidtester-r"
                    ]
                  }
                </p>
              </section>
            )}
            <section
              className="workspace-panel"
              aria-labelledby="reports-title"
            >
              <h2 id="reports-title" className="workspace-layout-11">
                {workspaceCopy["sparade-rapporter"]}
              </h2>
              <p>
                {
                  workspaceCopy[
                    "underlag-sparas-i-hogst-90-dagar-i-forhandsversionen-du-kan-ta-bort-webbpla"
                  ]
                }
              </p>
              {!data.reports?.length ? (
                <p>{workspaceCopy["ingen-rapport-har-sparats-annu"]}</p>
              ) : (
                <ul className="workspace-layout-8">
                  {data.reports.map((item) => (
                    <li key={item.id} className="workspace-layout-13">
                      <p>
                        {data.sites?.find((site) => site.id === item.siteId)
                          ?.origin || workspaceCopy["webbplats"]}{" "}
                        · {formatDate(item.createdAt)}
                      </p>
                      {item.summary && (
                        <p>
                          {item.summary.completed}{" "}
                          {workspaceCopy["genomforda-sidtester"]}
                          {item.summary.failedRules}{" "}
                          {workspaceCopy["regler-med-overtradelser"]}
                          {item.summary.failed}{" "}
                          {workspaceCopy["ej-genomforda-tester"]}
                        </p>
                      )}
                      <Button
                        size="control"
                        variant="outline"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            const result = await api<{
                              report: ScanReport;
                              changes?: Comparison;
                            }>(`/api/reports/${item.id}`);
                            setReport({ id: item.id, ...result });
                            setShare(null);
                            setMessage(
                              workspaceCopy["rapporten-visas-nedanfor-listan"],
                            );
                          })
                        }
                      >
                        {workspaceCopy["visa-rapport"]}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {report && (
              <section
                className="workspace-panel"
                aria-label={workspaceCopy["vald-rapport"]}
              >
                <h2 className="workspace-layout-11">
                  {workspaceCopy["forandringar-och-delning"]}
                </h2>
                <ChangeList changes={report.changes} />
                <p>
                  {
                    workspaceCopy[
                      "delningslankar-ger-lasbehorighet-till-just-den-har-rapporten-dela-endast-me"
                    ]
                  }
                </p>
                <div className="workspace-row">
                  <Button
                    size="control"
                    variant="outline"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        const result = await api<{
                          url: string;
                          expiresAt: string;
                        }>(`/api/reports/${report.id}/share`, "POST", {
                          action: "create",
                        });
                        setShare(result);
                        setMessage(
                          workspaceCopy[
                            "en-tidsbegransad-delningslank-har-skapats"
                          ],
                        );
                      })
                    }
                  >
                    {workspaceCopy["skapa-delningslank"]}
                  </Button>
                  <Button
                    size="control"
                    variant="outline"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        await api(`/api/reports/${report.id}/share`, "POST", {
                          action: "revoke",
                        });
                        setShare(null);
                        setMessage(
                          workspaceCopy[
                            "rapportens-delningslankar-har-aterkallats"
                          ],
                        );
                      })
                    }
                  >
                    {workspaceCopy["aterkalla-delningslankar"]}
                  </Button>
                  <Button
                    size="control"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      setReport(null);
                      setShare(null);
                    }}
                  >
                    {workspaceCopy["stang-rapport"]}
                  </Button>
                </div>
                {share && (
                  <div className="workspace-stack">
                    <p className="workspace-wrap">
                      <a href={share.url}>{share.url}</a>
                    </p>
                    <p>
                      {workspaceCopy["lanken-loper-ut"]}
                      {formatDate(share.expiresAt)}.
                    </p>
                  </div>
                )}
                <ReportView report={report.report} lang="sv" />
              </section>
            )}
            <section className="workspace-panel">
              <h2 className="workspace-layout-11">
                {workspaceCopy["ta-bort-konto-och-underlag"]}
              </h2>
              <p>
                {
                  workspaceCopy[
                    "kontoradering-tar-bort-webbplatser-rapporter-jobb-och-delningslankar-atgard"
                  ]
                }
              </p>
              {!deleting ? (
                <div>
                  <Button
                    size="control"
                    variant="outline"
                    type="button"
                    onClick={() => setDeleting(true)}
                  >
                    {workspaceCopy["jag-vill-ta-bort-kontot"]}
                  </Button>
                </div>
              ) : (
                <form
                  className="workspace-stack"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (
                      window.confirm(
                        workspaceCopy[
                          "ta-bort-hela-kontot-och-allt-sparat-underlag-permanent"
                        ],
                      )
                    )
                      void act(async () => {
                        await api("/api/account", "POST", {
                          action: "delete",
                          password: deletePassword,
                        });
                        setData({ account: null });
                        setDeletePassword("");
                        setDeleting(false);
                        setJobs([]);
                        setReport(null);
                        setShare(null);
                        setMessage(
                          workspaceCopy[
                            "kontot-och-dess-underlag-har-tagits-bort"
                          ],
                        );
                      });
                  }}
                >
                  <Label htmlFor="delete-password">
                    {workspaceCopy["bekrafta-med-ditt-losenord"]}
                  </Label>
                  <Input
                    id="delete-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={deletePassword}
                    onChange={(event) => setDeletePassword(event.target.value)}
                  />
                  <div className="workspace-row">
                    <Button
                      size="control"
                      variant="default"
                      type="submit"
                      disabled={busy}
                    >
                      {workspaceCopy["radera-kontot-permanent"]}
                    </Button>
                    <Button
                      size="control"
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setDeleting(false);
                        setDeletePassword("");
                      }}
                    >
                      {workspaceCopy["avbryt"]}
                    </Button>
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
