"use client";

import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { useT } from "@/shared/i18n/provider";

/**
 * This browser is signed out, but the server did not confirm the end of the other sessions. A dialog and not a toast: the toasts
 * live in the app layout and would vanish with the change to the sign-in page. Every way out of it leads there.
 */
export function SignOutNotice({ open }: { open: boolean }) {
  const t = useT().signOut.onlyHere;

  function leave() {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intended: full reload, nothing of the account stays in memory
    window.location.href = "/login";
  }

  return (
    <Dialog open={open} onClose={leave} label={t.title}>
      <div className="space-y-2 p-5">
        <h2 className="text-[15px] font-semibold text-foreground">{t.title}</h2>
        <p className="text-[13px] text-secondary">{t.body}</p>
      </div>
      <div className="flex justify-end border-t border-border px-5 py-4">
        <Button onClick={leave}>{t.action}</Button>
      </div>
    </Dialog>
  );
}
