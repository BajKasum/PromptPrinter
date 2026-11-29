"use client";

import type { VersionTarget } from "@/shared/lib/prompt-versions";
import { Fragment, memo, useMemo, type RefObject } from "react";
import { RotateCcw } from "lucide-react";
import { ChatEmptyState } from "@/features/chat/components/chat-empty-state";
import { ChatResultPanel } from "@/features/chat/components/chat-result-panel";
import { TruncatedNote } from "@/features/chat/components/truncated-note";
import {
  ChatUserBubble,
  ChatAssistantBubble,
  ChatTyping,
  ChatStreamingReply,
  ChatFinishedMarker,
} from "@/features/chat/components/chat-transcript";
import type { Msg } from "@/features/chat/lib/chat-wire";
import { useT } from "@/shared/i18n/provider";
import { extractPrompt } from "@/shared/lib/saved-prompts";
import { isUuid } from "@/shared/lib/uuid";

// „Fertig, dein Prompt ist startklar.“ gilt nur, wenn die letzte Antwort einen fertigen Prompt trägt: nach Finns
// Rückfrage gibt es noch nichts zu kopieren. Maßstab ist derselbe wie beim Titel „Dein Prompt“
// (chat-result-panel.tsx). Die Bedingung steht hier und nicht an justFinished, das auch die Ansage „Antwort fertig.“
// trägt (chat.tsx): die gilt jeder Antwort.
const carriesPrompt = (reply: Msg | undefined) => reply !== undefined && extractPrompt(reply.content) !== null;

// Die eigene Frage samt Weg zum Bearbeiten. Der Rückruf entsteht erst hier aus der ID, so bekommt `memo` für jede
// Zeile gleiche Werte, solange sich an ihr nichts ändert.
const UserTurn = memo(function UserTurn({
  id,
  content,
  attachments,
  editable,
  onEdit,
}: {
  id: string;
  content: string;
  attachments: Msg["attachments"];
  editable: boolean;
  onEdit: (id: string, next: string) => Promise<string | null>;
}) {
  return (
    <ChatUserBubble
      content={content}
      attachments={attachments}
      onEdit={editable ? (next) => void onEdit(id, next) : undefined}
    />
  );
});

// Der Verlauf eines Chats: Begruessung oder Nachrichten, die aktuelle Antwort als Ergebnis, laufende Antwort,
// "Neu erzeugen". Reine Darstellung, der Zustand steckt in useChatTurn. Aus chat.tsx herausgeloest (M7).
//
// Jedes Textstück zeichnet diese Komponente neu. Die Zeilen darunter sind deshalb `memo` und bekommen nur Werte, die
// beim Schreiben gleich bleiben: wer eine neue Eigenschaft ergänzt, gibt ihr dieselbe Identität je Render
// (chat.render.test.tsx).
export function ChatThread({
  messages,
  heading,
  busy,
  loading,
  pending,
  retrying,
  justFinished,
  lastAssistantIndex,
  projectId,
  savedPrompts,
  conversationId,
  versionTarget,
  resultRef,
  endRef,
  onEdit,
  onRegenerate,
  onRevealed,
  suggestionsLabel,
  suggestions,
  onPickSuggestion,
  onRefine,
  onRefineOther,
}: {
  messages: Msg[];
  heading: string;
  busy: boolean;
  loading: boolean;
  pending: { text: string; complete: boolean } | null;
  retrying: boolean;
  justFinished: boolean;
  lastAssistantIndex: number;
  projectId?: string;
  savedPrompts?: string[];
  conversationId?: string;
  versionTarget?: VersionTarget | null;
  resultRef: RefObject<HTMLDivElement | null>;
  endRef: RefObject<HTMLDivElement | null>;
  onEdit: (id: string, next: string) => Promise<string | null>;
  onRegenerate: () => Promise<string | null>;
  onRevealed: (text: string, celebrate?: boolean) => void;
  /** Starter ideas of the empty chat; omitted where the chat has its own context (a project). */
  suggestionsLabel?: string;
  suggestions?: readonly string[];
  onPickSuggestion?: (text: string) => void;
  /** Verfeinern per Tipp (#245): schickt die vorformulierte Nachricht. */
  onRefine?: (message: string) => void;
  onRefineOther?: () => void;
}) {
  const t = useT();
  // Was die Person selbst geschrieben hat: der Maßstab der Prompt-Prüfung für Links und Ziele.
  const typed = useMemo(
    () => messages.filter((m) => m.role === "user").map((m) => m.content).join("\n"),
    [messages]
  );
  // min-h keeps this area (and the composer right below it) roughly the
  // same height whether it's showing the empty state or a short first
  // exchange, otherwise the composer visibly jumps up the moment the
  // empty state's own min-height goes away after the first reply.
  return (
        <div className="min-h-[58dvh]">
          {messages.length === 0 ? (
            <ChatEmptyState
              heading={heading}
              suggestionsLabel={suggestionsLabel}
              suggestions={suggestions}
              onPick={onPickSuggestion}
            />
          ) : (
            // role="log" WITHOUT a live region. It used to carry
            // aria-live="polite", which meant every text delta changed the
            // contents of a live region and screen readers re-announced the
            // growing reply token by token — unusable noise, on the one surface
            // that matters most here. Live regions are for finished status
            // messages, not for continuously growing text, so the announcements
            // moved to the dedicated status line below and this is just a
            // navigable log now.
            <div role="log" className="flex flex-col gap-6">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <UserTurn
                    key={m.id}
                    id={m.id}
                    content={m.content}
                    attachments={m.attachments}
                    // Kein Bearbeiten waehrend eines laufenden Zugs: die Frage
                    // umzuschreiben, auf die gerade geantwortet wird, ergaebe
                    // einen Verlauf, der nicht zusammenpasst. Auch nicht, wenn
                    // die Nachricht Anhaenge traegt und ihre echte Zeilen-ID noch
                    // nicht bekannt ist: ohne sie liessen sich die Dateien nicht
                    // an die neue Fassung umhaengen und gingen mit der alten
                    // verloren.
                    editable={!(busy || (m.attachments?.length && !isUuid(m.id)))}
                    onEdit={onEdit}
                  />
                ) : i === lastAssistantIndex ? (
                  <div key={m.id} ref={resultRef} className="scroll-mt-24">
                    <ChatResultPanel
                      content={m.content}
                      projectId={projectId}
                      savedPrompts={savedPrompts}
                      conversationId={conversationId}
                      versionTarget={versionTarget}
                      index={i}
                      typed={typed}
                      busy={busy || pending !== null}
                      truncated={m.truncated}
                      onRefine={onRefine}
                      onRefineOther={onRefineOther}
                    />
                  </div>
                ) : (
                  <Fragment key={m.id}>
                    <ChatAssistantBubble content={m.content} index={i} typed={typed} />
                    {/* Der Abstand der Liste (gap-6) zählt hier nicht: der Hinweis gehört zur Antwort darüber. */}
                    {m.truncated && <TruncatedNote className="-mt-4 self-start rounded-md border px-3 py-2" />}
                  </Fragment>
                )
              )}
              {loading && pending === null && <ChatTyping retrying={retrying} />}
              {pending !== null && (
                <ChatStreamingReply
                  text={pending.text}
                  complete={pending.complete}
                  onRevealed={onRevealed}
                />
              )}
              {/* Erst wenn das letzte Zeichen eines Prompts steht: die Antwort auf „Ist er fertig, kann ich ihn
                  jetzt kopieren?“. */}
              {justFinished && pending === null && carriesPrompt(messages[lastAssistantIndex]) && <ChatFinishedMarker />}

              {/* Neu erzeugen (Planpunkt C-2). Sitzt unter der letzten Antwort,
                  weil es sich auf genau die bezieht — und nur im Ruhezustand,
                  damit es waehrend eines laufenden Zugs nicht mit dem
                  Stopp-Knopf im Composer konkurriert.

                  Fuer ein Werkzeug, dessen Versprechen "nicht Credits
                  verbrennen" ist, ist das der passende Weg zurueck: eine Antwort
                  nachschaerfen, ohne einen neuen Chat aufzumachen und den ganzen
                  Kontext noch einmal zu bezahlen. */}
              {lastAssistantIndex !== -1 && !busy && pending === null && (
                <div className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => void onRegenerate()}
                    className="touch-hit-y relative inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] text-secondary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                    {t.chat.regenerate}
                  </button>
                </div>
              )}
              <div ref={endRef} className="h-0 scroll-mb-32" />
            </div>
          )}
        </div>
  );
}
