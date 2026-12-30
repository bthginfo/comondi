"use client";

import { Check } from "lucide-react";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import { clubFormat } from "@/lib/club/clock";
import { clubTimelineItems } from "@/lib/club/fixtures";
import type { ClubTeam } from "@/lib/club/model";
import type { ClubStart } from "@/lib/club/week";
import { MemberCrest, MemberPoster, MemberShirt, clubTime, useMemberTimeZone } from "../member/member-shared";
import { managesTeam, type ClubDialog, type ViewProps } from "./club-admin-data";
import { Action, paint } from "./club-admin-ui";
import styles from "./club-admin-week.module.css";

const KEY = "ws-club-start";
const CHANGED = "club:start";
const watch = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  return () => window.removeEventListener(CHANGED, changed);
};
const hidden = () => {
  try {
    return window.localStorage.getItem(KEY) === "done";
  } catch {
    return false;
  }
};

/** The guide stays until all steps are done, or until somebody says that the rest is not for this club. */
export function useStartGuide(steps: ClubStart) {
  const dismissed = useSyncExternalStore(watch, hidden, () => false);
  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(KEY, "done");
    } catch {
      /* storage blocked: the guide comes back with the next visit */
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return { open: !dismissed && steps.some(step => !step.done), dismiss };
}

type Step = ClubStart[number]["step"];

/**
 * The first four steps of a club, each with the thing it leads to: the shirt, the invitation, the question on the
 * phone, the line on the website. As soon as a step is done, its picture shows what the club has entered.
 */
export function StartGuide({
  steps,
  planned,
  onDismiss,
  ...props
}: ViewProps & { steps: ClubStart; planned: boolean; onDismiss: () => void }) {
  const { workspace, language, now, t, open } = props;
  const zone = useMemberTimeZone();
  const { teams, trainings, matches, brandName, actor, invites, people } = workspace;
  const [team] = teams as [ClubTeam?];
  const current = steps.find(step => !step.done)?.step;
  const ready = teams.some(entry => managesTeam(actor, entry.id));
  const training = trainings.find(entry => Date.parse(entry.startsAt) > now) ?? trainings[0];
  const match = matches[0];
  const guest = t("Gegner", "Opponent");
  const [line] = clubTimelineItems(
    [
      {
        id: "start",
        team: (match && teams.find(entry => entry.id === match.teamId)?.name) || team?.name || brandName,
        opponent: match?.opponent ?? guest,
        startsAt: match?.startsAt ?? new Date(now + 9 * 86_400_000).toISOString(),
        venue: match?.venue ?? "",
        home: match?.home ?? true,
        status: "scheduled",
        ourScore: null,
        theirScore: null,
      },
    ],
    { mode: "upcoming", limit: 1 },
    language,
    0,
    zone,
  );
  const known = people.filter(person => person.id !== actor.id).length + invites.length;
  const copy: Record<Step, { title: string; text: string; action: string; dialog: ClubDialog; picture: ReactNode }> = {
    team: {
      title: t("Das erste Team", "The first team"),
      text: t(
        "Name und Farbe genügen. Die Farbe wird zum Trikot, an dem ihr das Team überall erkennt.",
        "A name and a colour are enough. The colour becomes the shirt you recognise the team by.",
      ),
      action: t("Team anlegen", "Add a team"),
      dialog: { kind: "teams" },
      picture: (
        <span className={styles.pictureShirt} {...paint(team ?? { color: "" })}>
          <MemberShirt text={team?.shortName ?? ""} />
        </span>
      ),
    },
    person: {
      title: t("Die erste Person", "The first person"),
      text: t(
        "Du bekommst einen Link und einen QR-Code. Damit wählt jeder sein eigenes Passwort.",
        "You get a link and a QR code. Everybody chooses their own password with it.",
      ),
      action: t("Person einladen", "Invite someone"),
      dialog: { kind: "invite", teamIds: team ? [team.id] : undefined },
      picture: (
        <span className={styles.pictureInvite}>
          <MemberCrest name={brandName} size={26} />
          <b>
            {known > 0
              ? known === 1
                ? t("Eine Person ist eingeladen.", "One person has been invited.")
                : t(`${known} Personen sind dabei.`, `${known} people are in.`)
              : t("Du bist eingeladen.", "You’re invited.")}
          </b>
          <small>{brandName}</small>
        </span>
      ),
    },
    training: {
      title: t("Das erste Training", "The first training"),
      text: t(
        "Danach steht auf jedem Handy im Team eine Frage, und hier steht, wer noch nicht geantwortet hat.",
        "Every phone in the team then shows one question, and here you see who hasn’t replied.",
      ),
      action: t("Training eintragen", "Add a training"),
      dialog: { kind: "trainings" },
      picture: (
        <span className={styles.picturePhone}>
          <MemberPoster
            rows={[
              ...(training ? [{ text: clubTime(training.startsAt, language, zone), size: 40 }] : []),
              { text: t("Bist du", "Are you"), size: 24 },
              { text: t("dabei?", "in?"), size: 30 },
            ]}
          />
          <span>
            <i data-yes>{t("Ja", "Yes")}</i>
            <i>{t("Nein", "No")}</i>
          </span>
        </span>
      ),
    },
    match: {
      title: t("Das erste Spiel", "The first match"),
      text: t(
        "Auf Wunsch steht es auch auf der Website, und nach dem Abpfiff das Ergebnis.",
        "If you like, it is on the website as well, and after the final whistle so is the result.",
      ),
      action: t("Spiel eintragen", "Add a match"),
      dialog: { kind: "matches" },
      picture: (
        <span className={styles.pictureSite}>
          <small>{line?.meta}</small>
          <b>{line?.title}</b>
          <span>{match ? line?.text : t("Heimspiel", "Home")}</span>
        </span>
      ),
    },
  };
  return (
    <section className={styles.guide} aria-label={t("Die ersten Schritte", "The first steps")}>
      {planned && (
        <div className={styles.guideHead}>
          <h2>{t("Damit steht dein Verein", "And your club is ready")}</h2>
          <Action tone="quiet" onClick={onDismiss}>
            {t("Ausblenden", "Hide this")}
          </Action>
        </div>
      )}
      <ol>
        {steps.map(({ step, done }, index) => {
          const { title, text, action, dialog, picture } = copy[step];
          const blocked = !done && !ready && (step === "training" || step === "match");
          return (
            <li key={step} data-done={done || undefined} data-current={step === current || undefined}>
              <div className={styles.picture} aria-hidden="true">
                {picture}
              </div>
              <div className={styles.guideCopy}>
                <h3>
                  <span className={styles.step} aria-hidden="true">
                    {done ? <Check size={16} strokeWidth={2.25} /> : index + 1}
                  </span>
                  {title}
                  {done && <span className="club-member-sr">{t(", erledigt", ", done")}</span>}
                </h3>
                {!done && <p>{text}</p>}
                {!done && !blocked && (
                  <Action tone={step === current ? "primary" : "secondary"} onClick={() => open(dialog)}>
                    {action}
                  </Action>
                )}
                {done && step === "training" && training && (
                  <p>
                    {clubFormat(training.startsAt, language, { weekday: "long", day: "numeric", month: "long" }, zone)}
                  </p>
                )}
                {done && step === "team" && team && (
                  <p>{teams.length === 1 ? team.name : t(`${teams.length} Teams`, `${teams.length} teams`)}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
