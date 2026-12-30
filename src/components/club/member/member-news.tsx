"use client";

import Link from "next/link";
import { ArrowUpRight, Pin } from "lucide-react";
import { spokenDay, upperFirst } from "@/lib/club/clock";
import type { ClubAssignment, ClubNews, ClubPlayItem, ClubTeam, ClubWorkspace } from "@/lib/club/model";
import { MemberEmpty, useMemberTimeZone, type MemberLanguage } from "./member-shared";

/** Published news, pinned ones first, then the newest. */
export const sortedNews = (news: readonly ClubNews[]) =>
  news
    .filter(item => item.published)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

export function NewsList({
  items,
  teams,
  now,
  language,
  preview = false,
}: {
  items: ClubNews[];
  teams: ClubTeam[];
  now: number;
  language: MemberLanguage;
  preview?: boolean;
}) {
  const english = language === "en";
  const zone = useMemberTimeZone();
  const Heading = preview ? "h3" : "h2";
  if (!items.length)
    return (
      <MemberEmpty
        title={english ? "No news yet" : "Noch keine Neuigkeiten"}
        description={
          english
            ? "Updates for you and your teams appear here."
            : "Was dein Verein für dich und deine Teams veröffentlicht, steht hier."
        }
      />
    );
  return (
    <div className="club-member-news" data-preview={preview || undefined}>
      {items.map(item => {
        const translated = english && item.titleEn;
        const team = teams.find(entry => entry.id === item.teamId);
        return (
          <article key={item.id}>
            <Heading lang={translated ? "en" : "de"}>{translated ? item.titleEn : item.title}</Heading>
            <p lang={english && item.bodyEn ? "en" : "de"}>{english && item.bodyEn ? item.bodyEn : item.body}</p>
            <p className="club-member-news-meta">
              {item.pinned && (
                <>
                  <Pin size={14} aria-hidden="true" />
                  <span className="club-member-sr">{english ? "Pinned. " : "Angepinnt. "}</span>
                </>
              )}
              <span>
                <time dateTime={item.updatedAt}>{upperFirst(spokenDay(item.updatedAt, now, language, zone))}</time>
                {team && (
                  <>
                    , <b>{team.name}</b>
                  </>
                )}
              </span>
            </p>
          </article>
        );
      })}
    </div>
  );
}

export function TacticList({
  plays,
  assignments,
  actor,
  language,
  preview = false,
}: {
  plays: ClubPlayItem[];
  assignments: ClubAssignment[];
  actor: ClubWorkspace["actor"];
  language: MemberLanguage;
  preview?: boolean;
}) {
  const english = language === "en";
  const Heading = preview ? "h3" : "h2";
  if (!plays.length)
    return (
      <MemberEmpty
        title={english ? "No tactics yet" : "Noch keine Taktik"}
        description={
          english
            ? "Plays your coach shares with you or your team appear here."
            : "Spielzüge, die dein Trainer für dich oder dein Team freigibt, stehen hier."
        }
      />
    );
  return (
    <ul className="club-member-tactics" role="list">
      {plays.map(play => {
        const { title, description } = play.copy?.[language] ?? play;
        const instructions = assignments
          .filter(
            assignment =>
              assignment.playId === play.id &&
              (assignment.targetType === "person"
                ? assignment.targetId === actor.id
                : actor.teamIds.includes(assignment.targetId)),
          )
          .map(assignment => assignment.instructions)
          .filter(Boolean);
        const phases = english
          ? `${play.phaseCount} ${play.phaseCount === 1 ? "phase" : "phases"}`
          : `${play.phaseCount} ${play.phaseCount === 1 ? "Phase" : "Phasen"}`;
        return (
          <li key={play.id}>
            <Link href={play.href}>
              <span className="club-member-tactic-copy">
                <Heading>{title}</Heading>
                {!preview && description && <span>{description}</span>}
                {!preview && [...new Set(instructions)].map(text => <q key={text}>{text}</q>)}
                <small>
                  {phases}
                  {play.access === "edit" && (english ? ", you can edit it" : ", du kannst ihn bearbeiten")}
                </small>
              </span>
              <ArrowUpRight size={20} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
