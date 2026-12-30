"use client";

import { Plus } from "lucide-react";
import { Fragment, useMemo, useState, type CSSProperties } from "react";
import type { ClubEvent } from "@/lib/club/agenda";
import { dayNoon, daysUntil, dayTitle, spokenCount } from "@/lib/club/clock";
import { wordStretch } from "@/lib/club/poster";
import {
  clubStart,
  clubTasks,
  clubWeek,
  gapText,
  taskText,
  weekHeadline,
  type ClubGap,
  type ClubTask,
  type ClubWeekDay,
  type ClubWeekEntry,
} from "@/lib/club/week";
import { MemberShirts } from "../member/member-day";
import { clubDate, clubTime, useMemberTimeZone } from "../member/member-shared";
import { isClubWide, managesTeam, type ClubDialog, type ViewProps } from "./club-admin-data";
import { useScreenHeader, useStage } from "../member/member-screen";
import { MatchRow } from "./club-admin-matches";
import { StartGuide, useStartGuide } from "./club-admin-start";
import { Action, DateBadge, FitTitle, paint, RecordLink, TeamTag } from "./club-admin-ui";
import base from "./club-admin.module.css";
import styles from "./club-admin-week.module.css";

/** The dialog that closes a gap. */
function gapDialog({ kind }: ClubGap, event: ClubEvent): ClubDialog {
  if (kind === "coach") return { kind: "leads", id: event.teamId };
  if (kind === "answers") return { kind: "attendance", id: event.id };
  return event.kind === "match"
    ? { kind: "matches", item: event.value, finish: kind === "result" }
    : { kind: "trainings", item: event.value };
}

function taskDialog(task: ClubTask): ClubDialog | undefined {
  switch (task.kind) {
    case "result":
      return { kind: "matches", item: task.match, finish: true };
    case "publish":
      return { kind: "matches", item: task.match, finish: true, publish: true };
    case "answers":
      return { kind: "attendance", id: task.training.id };
    case "people":
      return { kind: "invite" };
    case "coach":
      return { kind: "leads", id: task.team.id };
    case "renew":
      return { kind: "invite", previous: task.invite };
    case "invited":
      return undefined;
  }
}

function Entry({ entry, workspace, language, t, open, saved }: ViewProps & { entry: ClubWeekEntry }) {
  const zone = useMemberTimeZone();
  const { event, going } = entry;
  const { actor, capabilities } = workspace;
  const team = workspace.teams.find(item => item.id === event.teamId);
  const manages = capabilities.manage && managesTeam(actor, event.teamId);
  const gaps = entry.gaps.filter(({ kind }) => manages && (kind !== "coach" || isClubWide(actor)));
  const match = event.kind === "match" ? event.value : undefined;
  const score = match?.status === "final" && match.ourScore !== null && match.theirScore !== null;
  const cancelled = match?.status === "cancelled";
  const time = clubTime(event.startsAt, language, zone);
  return (
    <li
      className={styles.entry}
      data-saved={saved === event.id || undefined}
      data-cancelled={cancelled || undefined}
      {...paint(team)}
    >
      <RecordLink className={styles.main} kind={match ? "matches" : "trainings"} id={event.id}>
        <time dateTime={event.startsAt}>
          {score ? (
            <>
              <span className="club-member-sr">{t("Ergebnis ", "Result ")}</span>
              {match.ourScore}:{match.theirScore}
            </>
          ) : (
            time
          )}
        </time>
        <span className={styles.copy}>
          <FitTitle room={9.4} lang={match ? undefined : "de"}>
            {match ? t("gegen ", "vs ") + match.opponent : event.kind === "training" ? event.value.title : ""}
          </FitTitle>
          <TeamTag team={team} short>
            {cancelled
              ? t(", abgesagt", ", cancelled")
              : match && (match.home ? t(", Heimspiel", ", home") : t(", auswärts", ", away"))}
          </TeamTag>
        </span>
      </RecordLink>
      {going && (
        <span className={styles.going}>
          <MemberShirts going={going.yes} squad={going.total} mine={false} />
          <span>{t(`${going.yes} dabei`, `${going.yes} going`)}</span>
        </span>
      )}
      {gaps.map(gap => (
        <button key={gap.kind} type="button" className={styles.gap} onClick={() => open(gapDialog(gap, event))}>
          {gapText(gap, language)}
        </button>
      ))}
    </li>
  );
}

const MOST = 4;

function Day({ day, creates, ...props }: ViewProps & { day: ClubWeekDay; creates: boolean }) {
  const { language, t, open } = props;
  const [all, setAll] = useState(false);
  const shown = all ? day.entries : day.entries.slice(0, MOST);
  const rest = day.entries.length - shown.length;
  const noon = dayNoon(day.index);
  const name = dayTitle(noon, dayNoon(day.index - day.offset), language, "UTC");
  return (
    <li className={styles.day} data-today={day.offset === 0 || undefined} data-free={!day.entries.length || undefined}>
      <h2 className="club-member-sr">{name}</h2>
      <DateBadge index={day.index} today={day.index - day.offset} language={language} />
      <div className={styles.entries}>
        {day.entries.length > 0 && (
          <ul>
            {shown.map(entry => (
              <Entry key={entry.event.kind + entry.event.id} entry={entry} {...props} />
            ))}
          </ul>
        )}
        {rest > 0 && (
          <button type="button" className={styles.more} onClick={() => setAll(true)}>
            {t(`und ${spokenCount(rest, "de", "einer")} mehr`, `and ${spokenCount(rest, "en")} more`)}
          </button>
        )}
        {creates && (
          <button
            type="button"
            className={styles.add}
            aria-label={name + ": " + t("Termin eintragen", "add an entry")}
            title={t("Termin eintragen", "Add an entry")}
            onClick={() => open({ kind: "trainings", day: day.index, choose: true })}
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}

/** The sentences of the headline, each on a line of its own. */
function Headline({ text }: { text: string }) {
  return text.split(/(?<=[.!?]) (?=\p{Lu})/u).map((sentence, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span>{sentence}</span>
    </Fragment>
  ));
}

/** "This week in the club": one sentence, one next step, seven days. */
export function OverviewView(props: ViewProps) {
  const { workspace, now, language, t, open, navigate } = props;
  const zone = useMemberTimeZone();
  const header = useScreenHeader();
  const stage = useStage();
  const { actor, capabilities, matches, teams } = workspace;
  const wide = isClubWide(actor);
  const week = useMemo(() => clubWeek(workspace, now, zone), [workspace, now, zone]);
  const tasks = useMemo(
    () => clubTasks(workspace, { wide, manages: id => managesTeam(actor, id) }, now, zone),
    [workspace, wide, actor, now, zone],
  );
  const spoken = { now, language, timeZone: zone };
  const steps = clubStart(workspace).filter(({ step }) => step !== "person" || capabilities.invite);
  const guide = useStartGuide(steps);
  const [first, ...others] = tasks;
  const planned = week.some(day => day.entries.length > 0);
  const starting = guide.open && !planned;
  const missing = steps.filter(step => !step.done).length;
  const creates = capabilities.manage && teams.some(team => managesTeam(actor, team.id));
  const settle = (task: ClubTask) => {
    const dialog = taskDialog(task);
    if (dialog) open(dialog);
    else navigate("people");
  };
  const lead = first && !starting ? taskText(first, workspace, spoken) : undefined;
  const headline = starting
    ? missing === steps.length
      ? t(
          `In ${spokenCount(missing, "de")} Schritten steht dein Verein.`,
          `Your club is ready in ${spokenCount(missing, "en")} steps.`,
        )
      : t(
          `Noch ${missing === 1 ? "ein Schritt" : spokenCount(missing, "de") + " Schritte"}, dann steht dein Verein.`,
          `${missing === 1 ? "One more step" : spokenCount(missing, "en") + " more steps"} and your club is ready.`,
        )
    : weekHeadline(week, tasks, spoken);
  // On a phone the name of a place gets narrower letters before it breaks in the middle.
  const fit = wordStretch(headline, 9.4);
  const played = matches
    .filter(
      match =>
        match.status === "final" && Date.parse(match.startsAt) <= now && daysUntil(match.startsAt, now, zone) > -21,
    )
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 4);
  const later = matches
    .filter(match => match.status === "scheduled" && daysUntil(match.startsAt, now, zone) > 6)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 3);
  // Days with something in them get the room, free days a narrow strip.
  const columns = week.map(day => (day.entries.length ? "minmax(0, 1fr)" : "minmax(54px, 0.34fr)")).join(" ");

  return (
    <>
      <header ref={stage} className={"club-member-stage " + styles.stage} data-week={planned || !starting || undefined}>
        <div className="club-member-stage-top">{header}</div>
        <div className={styles.lead} data-help="club-week">
          <h1 style={fit && fit < 88 ? ({ "--fit": fit + "%" } as CSSProperties) : undefined}>
            <Headline text={headline} />
          </h1>
          {lead ? (
            <div className={styles.next}>
              <p>{lead.text}</p>
              <Action tone="stage" data-help="club-next" onClick={() => settle(first)}>
                {lead.action}
              </Action>
            </div>
          ) : (
            starting && (
              <p className={styles.promise}>
                {t(
                  "Danach sagt hier ein Satz, was in der Woche ansteht und was noch fehlt.",
                  "From then on one sentence here says what the week brings and what is missing.",
                )}
              </p>
            )
          )}
        </div>
      </header>
      {!starting && (
        <section className={styles.board} aria-label={t("Die nächsten sieben Tage", "The next seven days")}>
          <ol style={{ "--days": columns } as CSSProperties}>
            {week.map(day => (
              <Day key={day.index} day={day} creates={creates} {...props} />
            ))}
          </ol>
          {creates && (
            <Action
              icon={Plus}
              className={styles.create}
              data-help="club-entry"
              onClick={() => open({ kind: "trainings", choose: true })}
            >
              {t("Termin eintragen", "Add an entry")}
            </Action>
          )}
        </section>
      )}
      <div className={"club-member-sheet " + styles.below}>
        {guide.open && <StartGuide steps={steps} onDismiss={guide.dismiss} planned={planned} {...props} />}
        {(others.length > 0 || played.length > 0 || later.length > 0) && (
          <div className={styles.columns}>
            {others.length > 0 && !starting && (
              <section className={base.section}>
                <h2>{t("Außerdem offen", "Also open")}</h2>
                <ul className={styles.tasks}>
                  {others.slice(0, 5).map((task, index) => {
                    const { text, action } = taskText(task, workspace, spoken);
                    return (
                      <li key={index}>
                        <p>{text}</p>
                        <Action onClick={() => settle(task)}>{action}</Action>
                      </li>
                    );
                  })}
                </ul>
                {others.length > 5 && (
                  <p className="club-member-muted">
                    {t(
                      `Und ${spokenCount(others.length - 5, "de", "eine Sache")} mehr, sobald das erledigt ist.`,
                      `And ${spokenCount(others.length - 5, "en")} more once this is done.`,
                    )}
                  </p>
                )}
              </section>
            )}
            {played.length > 0 && (
              <section className={base.section}>
                <h2>{t("Zuletzt gespielt", "Latest results")}</h2>
                <ul className={base.matches} data-compact>
                  {played.map(match => (
                    <MatchRow
                      key={match.id}
                      match={match}
                      when={clubDate(match.startsAt, language, { day: "numeric", month: "numeric" }, zone)}
                      {...props}
                    />
                  ))}
                </ul>
              </section>
            )}
            {later.length > 0 && (
              <section className={base.section}>
                <h2>{t("Danach", "After that")}</h2>
                <ul className={base.matches} data-compact>
                  {later.map(match => (
                    <MatchRow
                      key={match.id}
                      match={match}
                      when={clubDate(match.startsAt, language, { day: "numeric", month: "numeric" }, zone)}
                      {...props}
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  );
}
