"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatTime } from "@/components/greek";
import { ButtonLink } from "@/components/ui/button";
import { MicIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import { data } from "@/features/data";
import type { Conversation, PublicProfile } from "@/lib/types";

interface Row {
  conversation: Conversation;
  other: PublicProfile | null;
}

export function ConversationList() {
  const { user } = useAccessibility();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      try {
        const conversations = await data.listConversations();
        const loaded = await Promise.all(
          conversations.map(async (conversation) => {
            const otherId = conversation.memberIds.find((id) => id !== user.id);
            return { conversation, other: otherId ? await data.getProfile(otherId) : null };
          }),
        );
        loaded.sort((a, b) =>
          (b.conversation.lastMessage?.createdAt ?? "").localeCompare(a.conversation.lastMessage?.createdAt ?? ""),
        );
        if (alive) setRows(loaded);
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <PageTitle>Μηνύματα</PageTitle>

      {error ? <ErrorNote title="Δεν φορτώθηκαν οι συνομιλίες.">Έλεγξε τη σύνδεσή σου και ξαναμπές.</ErrorNote> : null}

      {rows === null && !error ? (
        <p role="status">Φόρτωση…</p>
      ) : rows && rows.length === 0 ? (
        <InfoNote
          title="Δεν έχεις συνομιλίες ακόμα."
          action={
            <ButtonLink href="/discover" variant="primary">
              Βρες άτομα κοντά σου
            </ButtonLink>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows?.map(({ conversation, other }) => {
            const last = conversation.lastMessage;
            const fromMe = last?.senderId === user?.id;
            return (
              <li key={conversation.id}>
                <Link
                  href={`/chat/${conversation.id}`}
                  className="target flex flex-col gap-1 rounded-3xl bg-surface p-5 text-ink no-underline [border-width:var(--border-w)] border-solid border-line hover:bg-surface-2"
                >
                  <span className="font-display text-xl font-black">{other?.displayName ?? "Χρήστης"}</span>
                  {last ? (
                    <span className="flex items-center gap-2 text-ink-2">
                      {last.kind === "voice" ? <MicIcon className="size-4" /> : null}
                      <span className="line-clamp-1">
                        {fromMe ? "Εσύ: " : ""}
                        {last.text}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="sr-only">, </span>
                      <time dateTime={last.createdAt} className="shrink-0">
                        {formatTime(last.createdAt)}
                      </time>
                    </span>
                  ) : (
                    <span className="text-ink-2">Χωρίς μηνύματα ακόμα</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
