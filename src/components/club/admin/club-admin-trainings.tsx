"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { agendaWeeks, eventEnd, type ClubEvent } from "@/lib/club/agenda";
import { dayIndex, dayNoon, dayTitle } from "@/lib/club/clock";
import type { ClubTraining } from "@/lib/club/model";
import { trainingReadiness } from "@/lib/club/records";
import { MemberShirts } from "../member/member-day";
import { clubDate, clubTime, useMemberTimeZone } from "../member/member-shared";
import { managesTeam, textFilter, type Language, type Text, type ViewProps } from "./club-admin-data";
import { Action, DateBadge, Empty, FitTitle, IconAction, paint, RecordLink, TeamFirst, TeamTag } from "./club-admin-ui";
import styles from "./club-admin.module.css";

export function weekTitle(monday: number, offset: number, language: Language) {
  const english = language === "en";
  if (offset === 0) return english ? "This week" : "Diese Woche";
  if (offset === 1) return english ? "Next week" : "Nächste Woche";
  if (offset === -1) return english ? "Last week" : "Letzte Woche";
  const day = clubDate(dayNoon(monday), language, { day: "numeric", month: "long" }, "UTC");
  return (english ? "Week of " : "Woche ab ") + day;
}

/** "12 dabei, 2 nicht, 6 offen" */
export function readinessText(counts: ReturnType<typeof trainingReadiness>["counts"], closed: boolean, t: Text) {
  const parts = [t(`${counts.yes} dabei`, `${counts.yes} going`)];
  if (counts.maybe) parts.push(t(`${counts.maybe} vielleicht`, `${counts.maybe} maybe`));
  if (counts.no) parts.push(t(`${counts.no} nicht`, `${counts.no} not`));
  if (counts.awaiting)
    parts.push(
      closed
        ? t(`${counts.awaiting} ohne Antwort`, `${counts.awaiting} without a reply`)
        : t(`${counts.awaiting} offen`, `${counts.awaiting} open`),
    );
  return parts.join(", ");
}

function TrainingRow({ training, ...props }: ViewProps & { training: ClubTraining }) {
  const { workspace, language, now, t, open, saved } = props;
  const zone = useMemberTimeZone();
  const { actor, capabilities } = workspace;
  const team = workspace.teams.find(entry => entry.id === training.teamId);
  const { counts, total } = trainingReadiness(workspace, training);
  const closed = Date.parse(training.startsAt) <= now;
  return (
    <li className={styles.training} data-saved={saved === training.id || undefined} {...paint(team)}>
      <RecordLink kind="trainings" id={training.id}>
        <span className={styles.trainingTime}>
          <time dateTime={training.startsAt}>{clubTime(training.startsAt, language, zone)}</time>
          <small>
            {t("bis", "to")} {clubTime(training.endsAt, language, zone)}
          </small>
        </span>
        <span className={styles.trainingCopy}>
          <FitTitle room={13} lang="de">
            {training.title}
          </FitTitle>
          <TeamTag team={team} short>
            {training.location && ", " + training.location}
          </TeamTag>
        </span>
      </RecordLink>
      {training.attendance && total > 0 ? (
        <button
          type="button"
          className={styles.turnout}
          aria-label={t("Wer kommt? ", "Who is coming? ") + readinessText(counts, closed, t)}
          onClick={() => open({ kind: "attendance", id: training.id })}
        >
          <MemberShirts going={counts.yes} squad={total} mine={false} />
          <span>{readinessText(counts, closed, t)}</span>
        </button>
      ) : (
        <span className={styles.turnout} data-none>
          {team && t("Noch niemand im Team", "Nobody in the team yet")}
        </span>
      )}
      {capabilities.manage && managesTeam(actor, training.teamId) && (
        <IconAction
          icon={Pencil}
          label={t(`${training.title} ändern`, `Edit ${training.title}`)}
          onClick={() => open({ kind: "trainings", item: training })}
        />
      )}
    </li>
  );
}

/** Trainings by week and day, with the answers as a row of shirts. */
export function TrainingsView(props: ViewProps) {
  const { workspace, language, t, now, open, query, teamId, clearFilters } = props;
  const zone = useMemberTimeZone();
  const [past, setPast] = useState(0);
  const { trainings, teams, actor, capabilities } = workspace;
  const fits = textFilter(language, query);
  const wanted: ClubEvent[] = trainings
    .filter(
      training =>
        (!teamId || training.teamId === teamId) &&
        fits(
          training.title,
          training.location,
          training.details,
          teams.find(team => team.id === training.teamId)?.name,
        ),
    )
    .map(value => ({
      kind: "training" as const,
      id: value.id,
      startsAt: value.startsAt,
      teamId: value.teamId,
      value,
    }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const today = dayIndex(now, zone);
  const over = wanted.filter(event => eventEnd(event) <= now && dayIndex(event.startsAt, zone) < today);
  const listed = [...(past ? over.slice(-past * 10) : []), ...wanted.filter(event => !over.includes(event))];
  if (!trainings.length && !teams.length)
    return (
      <TeamFirst workspace={workspace} t={t} open={open}>
        {t("Danach trägst du hier das erste Training ein.", "Then you add the first training here.")}
      </TeamFirst>
    );
  if (!trainings.length)
    return (
      <Empty
        title={t("Trage das erste Training ein.", "Add the first training.")}
        action={
          capabilities.manage &&
          teams.some(team => managesTeam(actor, team.id)) && (
            <Action tone="primary" icon={Plus} onClick={() => open({ kind: "trainings" })}>
              {t("Training eintragen", "Add a training")}
            </Action>
          )
        }
      >
        {t(
          "Alle im Team werden dann gefragt, ob sie dabei sind. Du siehst hier, wer noch fehlt.",
          "Everybody in the team is asked whether they are in. You see here who is still missing.",
        )}
      </Empty>
    );
  if (!wanted.length)
    return (
      <Empty
        title={t("Kein Training passt dazu.", "No training fits.")}
        action={<Action onClick={clearFilters}>{t("Alle Trainings zeigen", "Show all trainings")}</Action>}
      />
    );
  const earlier = over.length > past * 10 && (
    <Action tone="quiet" onClick={() => setPast(value => value + 1)}>
      {past ? t("Noch frühere", "Even earlier") : t("Vergangene zeigen", "Show past ones")}
    </Action>
  );
  return (
    <>
      {!listed.length && (
        <div className={styles.sectionHead}>
          <p className="club-member-muted">
            {t("Gerade ist kein Training geplant.", "No training is planned right now.")}
          </p>
          {earlier}
        </div>
      )}
      {agendaWeeks(listed, now, zone).map((week, index) => (
        <section key={week.monday} className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>{weekTitle(week.monday, week.offset, language)}</h2>
            {index === 0 && earlier}
          </div>
          <ol className={styles.days}>
            {week.days.map(day => (
              <li key={day.index} className={styles.day} data-past={day.index < today || undefined}>
                <h3 className="club-member-sr">{dayTitle(day.events[0].startsAt, now, language, zone)}</h3>
                <DateBadge index={day.index} today={today} language={language} />
                <ul>
                  {day.events.map(
                    event =>
                      event.kind === "training" && <TrainingRow key={event.id} training={event.value} {...props} />,
                  )}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
