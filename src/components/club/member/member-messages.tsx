"use client";

import { Mail, SquarePen } from "lucide-react";
import { useState } from "react";
import { CLUB_OFFICE } from "@/lib/club/conversations";
import type { ClubWorkspace } from "@/lib/club/model";
import { useVisibleArea, useWideClub } from "../club-viewport";
import type { ClubMailbox } from "../messages/club-mailbox";
import {
  canKeepUnread,
  ClubMessages,
  keepUnread,
  mailboxTitle,
  talkPartner,
  type FaceRenderer,
} from "../messages/club-messages";
import { memberTeamStyle } from "./member-calendar";
import { MemberBar, MemberScreen } from "./member-screen";
import { MemberAvatar, MemberCrest, MemberShirt, useMemberTimeZone, type MemberLanguage } from "./member-shared";

/** People have a face, teams their shirt, and the club its crest. */
export function clubFace({
  people,
  teams,
  brandName,
  logo,
}: Pick<ClubWorkspace, "people" | "teams" | "brandName"> & { logo?: string }): FaceRenderer {
  return function Face({ personId, name, group }, size) {
    const team = group ? teams.find(entry => entry.name === name) : undefined;
    if (!group && personId !== CLUB_OFFICE)
      return <MemberAvatar person={people.find(entry => entry.id === personId)} name={name} size={size} lazy />;
    return (
      <span
        className="club-member-face"
        data-team-paint
        style={{ ...memberTeamStyle(team?.color), width: size, height: size }}
        aria-hidden="true"
      >
        {team ? <MemberShirt text={team.shortName} /> : <MemberCrest name={brandName} logo={logo} size={size * 0.72} />}
      </span>
    );
  };
}

/** Messages as a screen of the member area; on a phone an open conversation takes the whole screen. */
export function MemberMessages({
  mailbox,
  talk,
  onTalk,
  onBack,
  workspace,
  logo,
  now,
  language,
}: {
  mailbox: ClubMailbox;
  talk?: string;
  onTalk: (talk: string | undefined) => void;
  onBack: () => void;
  workspace: ClubWorkspace;
  logo?: string;
  now: number;
  language: MemberLanguage;
}) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const wide = useWideClub();
  const timeZone = useMemberTimeZone();
  const [composing, setComposing] = useState(false);
  const { people, actor } = workspace;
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
      ownName={people.find(person => person.id === actor.id)?.name ?? actor.name}
      people={people}
      face={face}
      timeZone={timeZone}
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
    <MemberScreen
      view="messages"
      title={mailboxTitle(mailbox, language)}
      aside={
        <button type="button" className="club-member-button" onClick={() => setComposing(true)}>
          <SquarePen size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("Schreiben", "Write")}
        </button>
      }
    >
      {content}
    </MemberScreen>
  );
}
