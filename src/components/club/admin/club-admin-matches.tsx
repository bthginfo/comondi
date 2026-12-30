"use client";

import { Download, EyeOff, Plus } from "lucide-react";
import { useState } from "react";
import { dayIndex, dayTitle } from "@/lib/club/clock";
import type { ClubMatch } from "@/lib/club/model";
import { clubAttention } from "@/lib/club/records";
import { matchOver } from "@/lib/club/week";
import { MemberShirt, clubTime, useMemberTimeZone } from "../member/member-shared";
import { managesTeam, textFilter, type ViewProps } from "./club-admin-data";
import { Action, ActionLink, Empty, paint, RecordLink, Segments, TeamFirst } from "./club-admin-ui";
import styles from "./club-admin.module.css";

const at = (match: ClubMatch) => Date.parse(match.startsAt);

/**
 * One match the way a fixture list prints it: the home side first, the guest second. The own team carries its shirt,
 * so its side already says whether it plays at home.
 */
export function MatchRow({
  match,
  when,
  workspace,
  language,
  now,
  t,
  open,
  saved,
}: Pick<ViewProps, "workspace" | "language" | "now" | "t" | "open" | "saved"> & {
  match: ClubMatch;
  /** The day, where the list has no heading for it; otherwise the time stands here. */
  when?: string;
}) {
  const zone = useMemberTimeZone();
  const { actor, capabilities } = workspace;
  const team = workspace.teams.find(entry => entry.id === match.teamId);
  const own = (
    <span data-own>
      <MemberShirt />
      <span>{team?.shortName || team?.name || t("Unser Team", "Our team")}</span>
    </span>
  );
  const other = (
    <span>
      <span>{match.opponent}</span>
    </span>
  );
  const scored = match.status === "final" && match.ourScore !== null && match.theirScore !== null;
  const cancelled = match.status === "cancelled";
  const waiting = match.status === "scheduled" && matchOver(match, now);
  const manages = capabilities.manage && managesTeam(actor, match.teamId);
  // A club that shows its matches on the website only needs a word about the ones that are not there.
  const hidden = !match.public && workspace.matches.some(entry => entry.public);
  const time = clubTime(match.startsAt, language, zone);
  const goals = match.home ? [match.ourScore, match.theirScore] : [match.theirScore, match.ourScore];
  return (
    <li
      className={styles.match}
      data-home={match.home || undefined}
      data-cancelled={cancelled || undefined}
      data-saved={saved === match.id || undefined}
      {...paint(team)}
    >
      <time dateTime={match.startsAt} data-quiet={scored || Boolean(when) || undefined}>
        {when ?? time}
      </time>
      <RecordLink kind="matches" id={match.id} className={styles.sides}>
        {match.home ? own : other}
        {scored ? (
          <strong className={styles.goals}>
            <span className="club-member-sr">, {t("Ergebnis", "result")} </span>
            <b>{goals[0]}</b>
            <i aria-hidden="true">:</i>
            <b>{goals[1]}</b>
            <span className="club-member-sr">, </span>
          </strong>
        ) : (
          <span className={styles.goals} data-none>
            <span className="club-member-sr"> {t("gegen", "versus")} </span>
            <i aria-hidden="true">–</i>
          </span>
        )}
        {match.home ? other : own}
      </RecordLink>
      <div className={styles.matchMeta}>
        {waiting && manages ? (
          <Action onClick={() => open({ kind: "matches", item: match, finish: true })}>
            {t("Ergebnis eintragen", "Enter the result")}
          </Action>
        ) : cancelled ? (
          <em>{t("Abgesagt", "Cancelled")}</em>
        ) : (
          <>
            {!scored && match.venue && <span>{match.venue}</span>}
            {hidden && (
              <span>
                <EyeOff size={15} strokeWidth={1.75} aria-hidden="true" />
                {t("nur im Verein", "club only")}
              </span>
            )}
          </>
        )}
      </div>
    </li>
  );
}

const PAGE = 12;

/** The fixture list by match day: what still has no result first, then what lies ahead or what has been played. */
export function FixturesView(props: ViewProps) {
  const { workspace, language, t, now, open, query, teamId, clearFilters } = props;
  const zone = useMemberTimeZone();
  const { matches, actor, capabilities, teams } = workspace;
  const fits = textFilter(language, query);
  const wanted = matches.filter(
    match =>
      (!teamId || match.teamId === teamId) &&
      fits(match.opponent, match.venue, teams.find(team => team.id === match.teamId)?.name),
  );
  const { missingResults } = clubAttention({ ...workspace, matches: wanted }, now);
  const missing = missingResults.filter(match => managesTeam(actor, match.teamId));
  const listed = wanted.filter(match => !missing.includes(match));
  const ahead = listed
    .filter(match => match.status !== "final" && at(match) > now - 7_200_000)
    .sort((a, b) => at(a) - at(b));
  const played = listed.filter(match => !ahead.includes(match)).sort((a, b) => at(b) - at(a));
  const [chosen, setChosen] = useState<"ahead" | "played">();
  const list = chosen ?? (ahead.length || !played.length ? "ahead" : "played");
  const [pages, setPages] = useState(1);
  const rows = list === "ahead" ? ahead : played;
  const shown = rows.slice(0, pages * PAGE);
  const days = new Map<number, ClubMatch[]>();
  for (const match of shown) {
    const day = dayIndex(match.startsAt, zone);
    days.set(day, [...(days.get(day) ?? []), match]);
  }
  const creates = capabilities.manage && teams.some(team => managesTeam(actor, team.id));
  if (!matches.length && !teams.length)
    return (
      <TeamFirst workspace={workspace} t={t} open={open}>
        {t("Danach trägst du hier das erste Spiel ein.", "Then you add the first match here.")}
      </TeamFirst>
    );
  if (!matches.length)
    return (
      <Empty
        title={t("Trage das erste Spiel ein.", "Add the first match.")}
        action={
          creates && (
            <Action tone="primary" icon={Plus} onClick={() => open({ kind: "matches" })}>
              {t("Spiel eintragen", "Add a match")}
            </Action>
          )
        }
      >
        {t(
          "Es steht dann in der Woche, bei den Mitgliedern und auf Wunsch auf der Website.",
          "It then shows up in the week, for the members and, if you like, on the website.",
        )}
      </Empty>
    );
  if (!wanted.length)
    return (
      <Empty
        title={t("Kein Spiel passt dazu.", "No match fits.")}
        action={<Action onClick={clearFilters}>{t("Alle Spiele zeigen", "Show all matches")}</Action>}
      />
    );
  return (
    <>
      {missing.length > 0 && (
        <section className={styles.section}>
          <h2>{t("Wie ging es aus?", "How did it end?")}</h2>
          <ul className={styles.matches}>
            {missing.map(match => (
              <MatchRow
                key={match.id}
                match={match}
                when={new Intl.DateTimeFormat(language === "en" ? "en-GB" : "de-DE", {
                  day: "numeric",
                  month: "numeric",
                  timeZone: zone,
                }).format(at(match))}
                {...props}
              />
            ))}
          </ul>
        </section>
      )}
      <div className={styles.fixtures}>
        <Segments
          label={t("Welche Spiele", "Which matches")}
          value={list}
          options={[
            { value: "ahead", label: t("Kommende", "Upcoming") },
            { value: "played", label: t("Gespielt", "Played") },
          ]}
          onChange={value => {
            setChosen(value);
            setPages(1);
          }}
        />
        {!rows.length && (
          <p className="club-member-muted">
            {list === "ahead"
              ? t("Gerade ist kein Spiel geplant.", "No match is planned right now.")
              : t("Noch ist kein Spiel gespielt.", "No match has been played yet.")}
          </p>
        )}
        {[...days].map(([day, entries]) => (
          <section key={day} className={styles.section}>
            <h2>{dayTitle(entries[0].startsAt, now, language, zone)}</h2>
            <ul className={styles.matches}>
              {entries.map(match => (
                <MatchRow key={match.id} match={match} {...props} />
              ))}
            </ul>
          </section>
        ))}
        {rows.length > shown.length && (
          <Action className={styles.further} onClick={() => setPages(value => value + 1)}>
            {list === "ahead" ? t("Spätere Spiele zeigen", "Show later matches") : t("Ältere zeigen", "Show older")}
          </Action>
        )}
      </div>
    </>
  );
}

/** The fixture list as a file for a spreadsheet. */
export function FixturesExport({ owner, language, t }: { owner: boolean; language: "de" | "en"; t: ViewProps["t"] }) {
  return (
    <ActionLink
      icon={Download}
      href={"/api/club/fixtures-export?" + (owner ? "scope=cms&" : "") + "lang=" + language}
      download
    >
      {t("Als Tabelle", "As a spreadsheet")}
    </ActionLink>
  );
}
