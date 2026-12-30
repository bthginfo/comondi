"use client";

import { Pencil, Pin, Plus } from "lucide-react";
import { daysUntil, spokenDay, upperFirst } from "@/lib/club/clock";
import type { ClubNews } from "@/lib/club/model";
import { clubDate, useMemberTimeZone } from "../member/member-shared";
import { canAssignClubPlays, isClubWide, managesTeam, textFilter, type ViewProps } from "./club-admin-data";
import { Action, ActionLink, Empty, IconAction, TeamTag } from "./club-admin-ui";
import styles from "./club-admin.module.css";

function NewsRow({ article, ...props }: ViewProps & { article: ClubNews }) {
  const { workspace, language, now, t, open, saved } = props;
  const zone = useMemberTimeZone();
  const { actor, capabilities, teams } = workspace;
  const titleEn = language === "en" && article.titleEn;
  const bodyEn = language === "en" && article.bodyEn;
  const edits = capabilities.news && (article.teamId ? managesTeam(actor, article.teamId) : isClubWide(actor));
  const day =
    daysUntil(article.updatedAt, now, zone) > -7
      ? upperFirst(spokenDay(article.updatedAt, now, language, zone))
      : clubDate(article.updatedAt, language, { day: "numeric", month: "long" }, zone);
  return (
    <li data-saved={saved === article.id || undefined} data-draft={!article.published || undefined}>
      <div className={styles.newsMeta}>
        <time dateTime={article.updatedAt}>{day}</time>
        {article.teamId ? (
          <TeamTag team={teams.find(team => team.id === article.teamId)} short />
        ) : (
          <span>{t("Alle im Verein", "Everybody in the club")}</span>
        )}
        {!article.published && <em>{t("Entwurf", "Draft")}</em>}
        {article.pinned && (
          <span className={styles.pinned}>
            <Pin size={15} strokeWidth={1.75} aria-hidden="true" />
            {t("Oben angeheftet", "Pinned to the top")}
          </span>
        )}
      </div>
      <div className={styles.newsCopy}>
        <h2 lang={titleEn ? "en" : "de"}>{titleEn || article.title}</h2>
        <p lang={bodyEn ? "en" : "de"}>{bodyEn || article.body}</p>
      </div>
      {edits && (
        <IconAction
          icon={Pencil}
          label={t(`„${titleEn || article.title}“ ändern`, `Edit “${titleEn || article.title}”`)}
          onClick={() => open({ kind: "news", item: article })}
        />
      )}
    </li>
  );
}

export function NewsView(props: ViewProps) {
  const { workspace, language, t, open, query, teamId, clearFilters } = props;
  const { news, teams, actor, capabilities } = workspace;
  const fits = textFilter(language, query);
  const articles = news
    .filter(
      article =>
        (!teamId || article.teamId === teamId) &&
        fits(
          article.title,
          article.titleEn,
          article.body,
          article.bodyEn,
          teams.find(team => team.id === article.teamId)?.name,
        ),
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const creates = capabilities.news && (isClubWide(actor) || teams.some(team => managesTeam(actor, team.id)));
  if (!news.length)
    return (
      <Empty
        title={t("Schreib die erste Neuigkeit.", "Write the first piece of news.")}
        action={
          creates && (
            <Action tone="primary" icon={Plus} onClick={() => open({ kind: "news" })}>
              {t("Neuigkeit schreiben", "Write news")}
            </Action>
          )
        }
      >
        {t(
          "Alles, was mehr als ein paar Leute wissen sollen: Heimfest, neue Trikots, geänderte Zeiten.",
          "Whatever more than a few people should know: the summer party, new shirts, changed times.",
        )}
      </Empty>
    );
  if (!articles.length)
    return (
      <Empty
        title={t("Keine Neuigkeit passt dazu.", "No news fits.")}
        action={<Action onClick={clearFilters}>{t("Alle zeigen", "Show all")}</Action>}
      />
    );
  return (
    <ul className={styles.news}>
      {articles.map(article => (
        <NewsRow key={article.id} article={article} {...props} />
      ))}
    </ul>
  );
}

/** What has been handed out for practising, and the plays that still can be. */
export function TacticsView(props: ViewProps) {
  const { workspace, language, t, open, query, clearFilters, saved } = props;
  const { actor, plays, assignments, teams, people } = workspace;
  if (!workspace.capabilities.coachStudio) return null;
  const canAssign = canAssignClubPlays(workspace);
  const fits = textFilter(language, query);
  const book = plays.map(play => ({ ...play, ...play.copy?.[language] }));
  const shown = book.filter(play => fits(play.title, play.description));
  const handed = assignments
    .flatMap(assignment => {
      const play = book.find(item => item.id === assignment.playId);
      const team = assignment.targetType === "team" ? teams.find(item => item.id === assignment.targetId) : undefined;
      const person =
        assignment.targetType === "person" ? people.find(item => item.id === assignment.targetId) : undefined;
      return fits(play?.title, team?.name, person?.name, assignment.instructions)
        ? [{ assignment, play, team, person }]
        : [];
    })
    .sort((a, b) => b.assignment.updatedAt.localeCompare(a.assignment.updatedAt));
  const studio = actor.owner ? "/admin/coach" : "/members/coach";
  if (!shown.length && !handed.length)
    return query ? (
      <Empty
        title={t("Keine Taktik passt dazu.", "No play fits.")}
        action={<Action onClick={clearFilters}>{t("Alle zeigen", "Show all")}</Action>}
      />
    ) : (
      <Empty
        title={t("Noch keine Taktik gezeichnet.", "No play has been drawn yet.")}
        action={
          canAssign && (
            <ActionLink tone="primary" href={studio}>
              {t("Coach Studio öffnen", "Open Coach Studio")}
            </ActionLink>
          )
        }
      >
        {t(
          "Zeichne sie im Coach Studio. Danach kannst du sie hier einem Team oder einer Person geben.",
          "Draw it in Coach Studio. Then you can hand it to a team or to one person here.",
        )}
      </Empty>
    );
  return (
    <>
      {handed.length > 0 && (
        <section className={styles.section}>
          <h2>{t("Zum Üben zugewiesen", "Handed out to practise")}</h2>
          <ul className={styles.plays}>
            {handed.map(({ assignment, play, team, person }) => (
              <li key={assignment.id} data-saved={saved === assignment.id || undefined}>
                <div>
                  <h3>{play ? <a href={play.href}>{play.title}</a> : t("Taktik", "Play")}</h3>
                  <p className={styles.playFor}>
                    {team ? <TeamTag team={team} /> : <span>{person?.name}</span>}
                    {assignment.access === "edit" && <span>{t("darf mitzeichnen", "may draw along")}</span>}
                  </p>
                  {assignment.instructions && <p>{assignment.instructions}</p>}
                </div>
                {canAssign && (
                  <IconAction
                    icon={Pencil}
                    label={t("Zuweisung ändern", "Edit the assignment")}
                    onClick={() => open({ kind: "assignments", item: assignment })}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {shown.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>{t("Eure Taktiken", "Your plays")}</h2>
            {canAssign && (
              <a href={studio} className="club-member-more-link">
                {t("Coach Studio öffnen", "Open Coach Studio")}
              </a>
            )}
          </div>
          <ul className={styles.plays}>
            {shown.map(play => (
              <li key={play.id}>
                <div>
                  <h3>
                    <a href={play.href}>{play.title}</a>
                  </h3>
                  {play.description && <p>{play.description}</p>}
                </div>
                {canAssign && play.canAssign && (
                  <Action onClick={() => open({ kind: "assignments", playId: play.id })}>
                    {t("Zuweisen", "Assign")}
                    <span className="club-member-sr">: {play.title}</span>
                  </Action>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
