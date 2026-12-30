"use client";

import { Mail, SquarePen } from "lucide-react";
import { useState } from "react";
import type { ClubWorkspace } from "@/lib/club/model";
import { clubFace } from "../member/member-messages";
import { MemberBar } from "../member/member-screen";
import { useMemberTimeZone } from "../member/member-shared";
import { useVisibleArea } from "../club-viewport";
import type { ClubMailbox } from "../messages/club-mailbox";
import {
  canKeepUnread,
  ClubMessages,
  keepUnread,
  mailboxTitle,
  messageName,
  talkPartner,
} from "../messages/club-messages";
import { AdminScreen } from "./club-admin-frame";
import type { Language, Text } from "./club-admin-data";
import { Action } from "./club-admin-ui";

/** The messages of whoever runs the club: the same conversations as in the member area. */
export function ClubAdminMessages({
  workspace,
  mailbox,
  talk,
  onTalk,
  onBack,
  wide,
  logo,
  now,
  language,
  t,
}: {
  workspace: ClubWorkspace;
  mailbox: ClubMailbox;
  talk?: string;
  onTalk: (talk: string | undefined) => void;
  /** Closes the open conversation on a phone. */
  onBack: () => void;
  wide: boolean;
  logo?: string;
  now: number;
  language: Language;
  t: Text;
}) {
  const { actor, people } = workspace;
  const zone = useMemberTimeZone();
  const [composing, setComposing] = useState(false);
  const room = Boolean(talk) && !wide;
  useVisibleArea(room);
  const face = clubFace({ ...workspace, logo });
  const partner = talkPartner(mailbox, talk, language, people);
  const content = (
    <ClubMessages
      mailbox={mailbox}
      talk={talk}
      onTalk={onTalk}
      wide={wide}
      composing={composing}
      onComposing={setComposing}
      ownName={messageName(actor.owner ? "cms-owner" : undefined, actor.name, t)}
      people={people}
      face={face}
      timeZone={zone}
      now={now}
      language={language}
    />
  );
  if (room)
    return (
      <MemberBar
        view="messages"
        back={{ label: t("Zurück", "Back"), onClick: onBack }}
        picture={
          partner &&
          face({ personId: talk?.split("person:")[1], name: partner.name, group: partner.kind === "group" }, 38)
        }
        title={partner?.name ?? t("Gespräch", "Conversation")}
        aside={
          canKeepUnread(partner) && (
            <button
              type="button"
              className="club-member-icon-button"
              title={t("Als ungelesen merken", "Keep as unread")}
              aria-label={t("Als ungelesen merken", "Keep as unread")}
              onClick={() => {
                onBack();
                keepUnread(mailbox, partner);
              }}
            >
              <Mail size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )
        }
      >
        {content}
      </MemberBar>
    );
  return (
    <AdminScreen
      title={mailboxTitle(mailbox, language)}
      actions={
        <Action tone="primary" icon={SquarePen} onClick={() => setComposing(true)}>
          {t("Schreiben", "Write")}
        </Action>
      }
    >
      {content}
    </AdminScreen>
  );
}
