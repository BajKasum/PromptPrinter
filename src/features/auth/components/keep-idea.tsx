"use client";

import { useEffect } from "react";
import { keepIdea } from "@/shared/lib/idea-handoff";

/** Holds on to a text for the new chat (`#idea=`) while someone signs in. Renders nothing. */
export function KeepIdea() {
  useEffect(keepIdea, []);
  return null;
}
