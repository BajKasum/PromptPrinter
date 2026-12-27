"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { announceNewChat } from "@/shared/lib/new-chat-signal";

/** Every link "New chat" of the shell: it also ends a private chat, which stands on this same address. */
export function NewChatLink(props: Omit<ComponentProps<typeof Link>, "href" | "onNavigate">) {
  return <Link {...props} href="/chats/new" onNavigate={announceNewChat} />;
}
