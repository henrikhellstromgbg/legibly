"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { Button } from "@/components/ui/button";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
function Verify() {
  const params = useSearchParams(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function verify() {
    setBusy(true);
    try {
      const response = await fetch("/api/account/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: params.get("token") }),
      });
      const result = await response.json();
      setMessage(
        response.ok
          ? "E-postadressen är verifierad. Du kan nu välja sammanfattningar i arbetsytan."
          : result.error,
      );
    } catch {
      setMessage("Kunde inte verifiera. Försök igen.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="legibly-content legibly-stack">
      <h1>{sharedText["verify-email-page-verifiera-e-post-verify-email"]}</h1>
      <p>
        {
          sharedText[
            "verify-email-page-bekr-fta-adressen-f-r-ditt-legibly-konto-detta-aktiverar-inte-e-pos"
          ]
        }
      </p>
      <Button size="control" variant="default" disabled={busy} onClick={verify}>
        {sharedText["verify-email-page-bekr-fta-confirm"]}
      </Button>
      <p role="status">{message}</p>
      <Link href="/dashboard">
        {sharedText["verify-email-page-till-arbetsytan-open-workspace"]}
      </Link>
    </main>
  );
}
export default function Page() {
  return (
    <Suspense
      fallback={<p>{sharedText["verify-email-page-laddar-loading"]}</p>}
    >
      <Verify />
    </Suspense>
  );
}
