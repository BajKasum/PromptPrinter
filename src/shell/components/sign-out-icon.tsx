import { Loader2, LogOut } from "lucide-react";

/** The icon of "Sign out" in both menus, turning while the server is asked. */
export function SignOutIcon({ busy }: { busy: boolean }) {
  return busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" strokeWidth={1.8} />;
}
