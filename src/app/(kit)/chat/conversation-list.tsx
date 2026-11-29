"use client";

/** Λίστα συνομιλιών, σαν τα Μηνύματα του iPhone: όνομα, ώρα, προεπισκόπηση, βέλος. */

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatTime } from "@/components/greek";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { ChevronIcon, MicIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import { checkMessage } from "@/features/bridge";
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
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:py-8">
      <PageTitle className="px-1">Μηνύματα</PageTitle>

      {error ? <ErrorNote title="Δεν φορτώθηκαν οι συνομιλίες.">Έλεγξε τη σύνδεσή σου και ξαναμπές.</ErrorNote> : null}

      {rows === null && !error ? (
        <p role="status" className="px-1 text-ink-2">
          Φόρτωση…
        </p>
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
        <ul className="list-group">
          {rows?.map(({ conversation, other }) => {
            const last = conversation.lastMessage;
            const fromMe = last?.senderId === user?.id;
            const name = other?.displayName ?? "Χρήστης";
            return (
              <li key={conversation.id}>
                <Link
                  href={`/chat/${conversation.id}`}
                  className="target flex items-center gap-3 px-4 py-3 text-ink no-underline hover:bg-surface-2/50"
                >
                  <Avatar name={name} tone="primary" className="size-12 text-title3" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-headline font-semibold">{name}</span>
                      {last ? (
                        <>
                          <span className="sr-only">, </span>
                          <time dateTime={last.createdAt} className="shrink-0 text-footnote text-ink-2">
                            {formatTime(last.createdAt)}
                          </time>
                        </>
                      ) : null}
                    </span>
                    {last ? (
                      <span className="flex items-center gap-1 text-subheadline text-ink-2">
                        {last.kind === "voice" ? <MicIcon className="size-4" /> : null}
                        <span className="line-clamp-2">
                          {fromMe ? "Εσύ: " : ""}
                          {/* Ό,τι κρύβει ο Φύλακας μέσα στη συνομιλία δεν φαίνεται ούτε στην προεπισκόπηση. */}
                          {!fromMe && checkMessage(last.text) ? "Ο Φύλακας κράτησε ένα μήνυμα για έλεγχο" : last.text}
                        </span>
                      </span>
                    ) : (
                      <span className="text-subheadline text-ink-2">Χωρίς μηνύματα ακόμα</span>
                    )}
                  </span>
                  <ChevronIcon className="size-5 shrink-0 text-ink-2" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
