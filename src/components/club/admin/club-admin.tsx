"use client";

import { Plus, UserPlus, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { closeTopLayer } from "@/components/admin/sheet-gesture";
import { clubFormat } from "@/lib/club/clock";
import type { ClubPerson, ClubTraining, ClubWorkspace } from "@/lib/club/model";
import { clubManagementHref, clubRecordHref, clubRecordRef, type ClubRecordRef } from "@/lib/club/records";
import { areaTitle } from "@/lib/club/week";
import { clubTransition, type ClubMotion } from "../club-motion";
import { useWideClub } from "../club-viewport";
import { useClubMailbox } from "../messages/club-mailbox";
import { messageName } from "../messages/club-messages";
import {
  canAssignClubPlays,
  clubView,
  clubViews,
  isClubAdmin,
  isClubWide,
  managesTeam,
  viewLabels,
  type ClubDialog,
  type ClubView,
  type Copy,
  type EditDialog,
  type ViewProps,
} from "./club-admin-data";
import { attendanceQuestion, AttendanceSheet, ConfirmSheet, LeadsSheet, TeamRosterSheet } from "./club-admin-details";
import { EditForm } from "./club-admin-forms";
import { AdminFrame, AdminScreen, type AdminLook } from "./club-admin-frame";
import { InviteForm, InviteResult } from "./club-admin-invite";
import { FixturesExport, FixturesView } from "./club-admin-matches";
import { ClubAdminMessages } from "./club-admin-messages";
import { NewsView, TacticsView } from "./club-admin-news";
import { PEOPLE_FILTERS, PeopleView } from "./club-admin-people";
import { ResultDialog } from "./club-admin-result";
import { useClubStore } from "./club-admin-store";
import { TeamsView } from "./club-admin-teams";
import { TrainingsView } from "./club-admin-trainings";
import { Action, paint, RecordProvider, SearchField } from "./club-admin-ui";
import { OverviewView } from "./club-admin-week";
import { ClubAppearancePanel } from "./club-appearance-panel";
import { ClubRecordDetail } from "./club-record-detail";
import styles from "./club-admin.module.css";

const areas = {
  people: PeopleView,
  teams: TeamsView,
  trainings: TrainingsView,
  fixtures: FixturesView,
  news: NewsView,
  tactics: TacticsView,
};
type Area = keyof typeof areas;
const isArea = (view: ClubView): view is Area => Object.hasOwn(areas, view);
/** From here on a list needs a search. */
const SEARCHABLE = 8;
/** Up to here the teams fit into a row of shirts above a list. */
const SHIRTS = 8;

/** Where somebody is. The address carries all of it, so every place can be bookmarked and shared. */
type Place = { view: ClubView; team: string; talk?: string; record?: ClubRecordRef };
const viewOf = (record: ClubRecordRef): ClubView => (record.kind === "matches" ? "fixtures" : record.kind);

function placeHref(owner: boolean, { view, team, talk, record }: Place) {
  if (record) return clubRecordHref(owner, record);
  const params = new URLSearchParams();
  if (view !== "overview") params.set("view", view);
  if (team) params.set("team", team);
  if (talk) params.set("talk", talk);
  return clubManagementHref(owner) + (params.size ? "?" + params : "");
}

const canDesign = (workspace: ClubWorkspace) => workspace.capabilities.design && isClubAdmin(workspace.actor);
const canSeeTactics = ({ capabilities, plays }: ClubWorkspace) =>
  capabilities.coachStudio && (capabilities.assign || plays.length > 0);
const visibleViews = (workspace: ClubWorkspace) =>
  clubViews.filter(
    view =>
      (view !== "appearance" || canDesign(workspace)) &&
      (view !== "tactics" || canSeeTactics(workspace)) &&
      (view !== "messages" || workspace.capabilities.manage),
  );
const visibleView = (value: string | null | undefined, workspace: ClubWorkspace): ClubView => {
  const view = clubView(value);
  return visibleViews(workspace).includes(view) ? view : "overview";
};

/** Coach Studio links here with a play in the address: the dialog for assigning it opens at once. */
function linkedAssignment(view: ClubView, id: string | null | undefined, workspace: ClubWorkspace): ClubDialog | null {
  return view === "tactics" &&
    id &&
    canAssignClubPlays(workspace) &&
    workspace.plays.some(play => play.id === id && play.canAssign)
    ? { kind: "assignments", playId: id }
    : null;
}

export function ClubAdmin({
  initial,
  initialView,
  initialTeam = "",
  initialTalk,
  initialPlayId,
  initialDetail,
  loadedAt,
  ...look
}: AdminLook & {
  initial: ClubWorkspace;
  initialView?: string;
  initialTeam?: string;
  initialTalk?: string;
  initialPlayId?: string;
  initialDetail?: ClubRecordRef;
  /** The time on the server, so the first picture is the same there and here. */
  loadedAt: number;
}) {
  const { language } = useAdminLanguage();
  const t = (de: string, en: string) => (language === "de" ? de : en);
  const store = useClubStore(initial);
  const { workspace, dialog, problem, busy, saved, open, owner, freshen } = store;
  const { actor, capabilities, teams, people, brandName } = workspace;
  const [place, setPlace] = useState<Place>(() => {
    if (initialDetail) return { view: viewOf(initialDetail), team: "", record: initialDetail };
    const first = visibleView(initialView, initial);
    return { view: first, team: initialTeam, talk: first === "messages" ? initialTalk : undefined };
  });
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(loadedAt);
  const placeNow = useRef(place);
  const openedHere = useRef(false);
  const scrolls = useRef(new Map<string, number>());
  const scrollTo = useRef(0);
  const wide = useWideClub();
  const views = visibleViews(workspace);
  const { record, talk, team: teamId } = place;
  const view = views.includes(place.view) ? place.view : "overview";
  const room = view === "messages" && Boolean(talk) && !wide;
  const mailbox = useClubMailbox({
    owner,
    ownName: messageName(owner ? "cms-owner" : undefined, actor.name, t),
    teamNames: teams.map(team => team.name),
    language,
    open: view === "messages",
  });

  /* ---------- Places ---------- */

  const show = useCallback((next: Place, kind: ClubMotion, scroll = 0) => {
    placeNow.current = next;
    scrollTo.current = scroll;
    clubTransition(kind, () => {
      setPlace(next);
      setQuery("");
    });
  }, []);
  const leave = () => scrolls.current.set(placeHref(owner, placeNow.current), window.scrollY);

  function go(next: Place, kind: ClubMotion = "club-view") {
    const href = placeHref(owner, next);
    if (href === placeHref(owner, placeNow.current)) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    leave();
    history.pushState(null, "", href);
    openedHere.current = Boolean(next.record || next.talk);
    open(null);
    show(next, kind);
    freshen(60_000);
  }
  const navigate = (next: ClubView, team = "") => {
    if (views.includes(next)) go({ view: next, team });
  };
  const openRecord = (next: ClubRecordRef) => go({ view: viewOf(next), team: "", record: next }, "club-open");
  const openTalk = (next: string | undefined) => {
    if (!wide) return next ? go({ view: "messages", team: "", talk: next }, "club-open") : back();
    // Next to the list a conversation is a choice, not a new page.
    const chosen: Place = { view: "messages", team: "", talk: next };
    if (placeNow.current.view !== "messages") return go(chosen);
    history.replaceState(null, "", placeHref(owner, chosen));
    placeNow.current = chosen;
    setPlace(chosen);
  };
  /** Back to where the entry was opened, or to its list if the visit began here. */
  function back() {
    if (openedHere.current) return history.back();
    const list: Place = { view, team: "" };
    history.replaceState(null, "", placeHref(owner, list));
    show(list, "club-close");
  }
  function filterTeam(team: string) {
    const next = { ...placeNow.current, team };
    history.replaceState(null, "", placeHref(owner, next));
    placeNow.current = next;
    setPlace(next);
  }

  useEffect(() => {
    const read = (): Place => {
      const { pathname, search } = window.location;
      const [, kind = "", id = ""] =
        pathname.slice(clubManagementHref(owner).length).match(/^\/([^/]+)\/([^/]+)$/u) ?? [];
      const opened = clubRecordRef(kind, decodeURIComponent(id));
      if (opened) return { view: viewOf(opened), team: "", record: opened };
      const params = new URLSearchParams(search);
      const next = visibleView(params.get("view"), initial);
      return {
        view: next,
        team: params.get("team") ?? "",
        talk: (next === "messages" && params.get("talk")) || undefined,
      };
    };
    const follow = () => {
      const previous = placeNow.current;
      // One step back closes one thing: the dialog first, and it asks if something is typed in it.
      if (closeTopLayer()) {
        history.pushState(null, "", placeHref(owner, previous));
        return;
      }
      const next = read();
      const href = placeHref(owner, next);
      if (href === placeHref(owner, previous)) return;
      scrolls.current.set(placeHref(owner, previous), window.scrollY);
      openedHere.current = false;
      open(null);
      const closed = (previous.record && !next.record) || (previous.talk && !next.talk);
      show(next, closed ? "club-close" : "club-view", scrolls.current.get(href) ?? 0);
    };
    const first = read();
    placeNow.current = first;
    setPlace(first);
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the address of the first visit counts
  }, [initial, owner, show]);
  useEffect(() => {
    const linked = linkedAssignment(visibleView(initialView, initial), initialPlayId, initial);
    if (linked) open(linked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the link that led here
  }, []);

  // Runs with the change of the page, so a transition already photographs the new view at its place.
  const address = placeHref(owner, { ...place, team: "" });
  const settled = useRef(address);
  useLayoutEffect(() => {
    if (settled.current === address) return;
    settled.current = address;
    window.scrollTo({ top: scrollTo.current, behavior: "instant" });
    // An open conversation already has the cursor in its own line.
    if (!(document.activeElement instanceof HTMLTextAreaElement))
      document.getElementById("club-admin-content")?.focus({ preventScroll: true });
  }, [address]);

  /* ---------- Time ---------- */

  const { freshen: freshenMail } = mailbox;
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const returned = () => {
      if (document.visibilityState !== "visible") return;
      tick();
      freshen(5 * 60_000);
      freshenMail(60_000);
    };
    tick();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", returned);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", returned);
    };
  }, [freshen, freshenMail]);

  // Whatever was saved lights up where it stands. Is it nowhere on this page, a line at the bottom leads to it.
  const [elsewhere, setElsewhere] = useState<ClubRecordRef>();
  useEffect(() => {
    if (!saved) return;
    const entry = document.querySelector('#club-admin-content [data-saved="true"]');
    entry?.scrollIntoView({ block: "nearest", behavior: "instant" });
    const { matches, trainings } = workspace;
    const kind = trainings.some(item => item.id === saved)
      ? "trainings"
      : matches.some(item => item.id === saved)
        ? "matches"
        : undefined;
    setElsewhere(!entry && kind && placeNow.current.record?.id !== saved ? { kind, id: saved } : undefined);
  }, [saved, workspace]);
  useEffect(() => {
    if (!elsewhere) return;
    const timer = window.setTimeout(() => setElsewhere(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [elsewhere]);

  const name = (kind: ClubRecordRef["kind"], id: string) => {
    if (kind === "teams") return teams.find(item => item.id === id)?.name;
    if (kind === "people") return people.find(item => item.id === id)?.name;
    if (kind === "trainings") return workspace.trainings.find(item => item.id === id)?.title;
    const match = workspace.matches.find(item => item.id === id);
    return match && t("Spiel gegen ", "Match v ") + match.opponent;
  };
  const label = (record && name(record.kind, record.id)) || t(...viewLabels[view]);
  useEffect(() => {
    document.title = (mailbox.unread ? `(${mailbox.unread}) ` : "") + label + ", " + brandName;
  }, [label, brandName, mailbox.unread]);

  /* ---------- What can be done ---------- */

  const manages = teams.some(team => managesTeam(actor, team.id));
  const canAssign = canAssignClubPlays(workspace);

  function removeItem({ kind, item }: EditDialog) {
    if (!item || kind === "people") return;
    const play = "playId" in item ? workspace.plays.find(entry => entry.id === item.playId) : undefined;
    const subject =
      "name" in item
        ? item.name
        : "title" in item
          ? item.title
          : "opponent" in item
            ? t("Spiel gegen ", "Match v ") + item.opponent
            : (play?.copy?.[language].title ?? play?.title ?? t("Zuweisung", "Assignment"));
    open({ kind: "remove", resource: kind, id: item.id, revision: item.revision, label: subject });
  }

  /** Opens the conversation with the question already written; sending it stays with the coach. */
  function ask(person: ClubPerson, training: ClubTraining) {
    const next = "person:" + person.id;
    if (!mailbox.drafts.get(next))
      mailbox.drafts.set(next, attendanceQuestion(person, training, now, language, look.timeZone));
    open(null);
    openTalk(next);
  }

  function savedElsewhere(entry: ClubRecordRef) {
    const item = [...workspace.trainings, ...workspace.matches].find(other => other.id === entry.id);
    if (!item) return undefined;
    const day = clubFormat(item.startsAt, language, { weekday: "long", day: "numeric", month: "long" }, look.timeZone);
    return {
      message: t(`Gespeichert für ${day}.`, `Saved for ${day}.`),
      action: (
        <Action
          onClick={() => {
            setElsewhere(undefined);
            openRecord(entry);
          }}
        >
          {t("Ansehen", "View")}
        </Action>
      ),
    };
  }

  type Primary = { icon: LucideIcon; label: Copy; dialog: ClubDialog; when: boolean };
  const primary: Partial<Record<ClubView, Primary>> = {
    people: {
      icon: UserPlus,
      label: ["Einladen", "Invite"],
      dialog: { kind: "invite" },
      when: capabilities.invite && workspace.people.length + workspace.invites.length > 0,
    },
    teams: {
      icon: Plus,
      label: ["Team anlegen", "Add a team"],
      dialog: { kind: "teams" },
      when: capabilities.manage && teams.length > 0,
    },
    trainings: {
      icon: Plus,
      label: ["Training eintragen", "Add a training"],
      dialog: { kind: "trainings" },
      when: capabilities.manage && manages && workspace.trainings.length > 0,
    },
    fixtures: {
      icon: Plus,
      label: ["Spiel eintragen", "Add a match"],
      dialog: { kind: "matches" },
      when: capabilities.manage && manages && workspace.matches.length > 0,
    },
    news: {
      icon: Plus,
      label: ["Neuigkeit schreiben", "Write news"],
      dialog: { kind: "news" },
      when: capabilities.news && (isClubWide(actor) || manages) && workspace.news.length > 0,
    },
    tactics: {
      icon: Plus,
      label: ["Taktik zuweisen", "Assign a play"],
      dialog: { kind: "assignments" },
      when: canAssign && workspace.plays.some(play => play.canAssign),
    },
  };

  const props: ViewProps = {
    workspace,
    language,
    now,
    t,
    query,
    teamId,
    saved,
    open,
    navigate,
    clearFilters: () => {
      setQuery("");
      filterTeam("");
    },
  };
  const answers = { workspace, language, now, t, busy, respond: store.respond, ask };

  /** Search and teams above a list, as soon as it is long enough to need them. */
  function filters(area: Area) {
    const rows = {
      people: people.length,
      teams: teams.length,
      trainings: workspace.trainings.length,
      fixtures: workspace.matches.length,
      news: workspace.news.length,
      tactics: workspace.plays.length + workspace.assignments.length,
    }[area];
    const searches = rows > SEARCHABLE || query !== "";
    const chooses = area !== "teams" && area !== "tactics" && (teams.length > 1 || teamId !== "") && rows > 0;
    if (!searches && !chooses) return null;
    const loose =
      area === "people" && people.some(person => !person.teamIds.some(id => teams.some(team => team.id === id)));
    const extra: { value: string; label: string }[] = [
      ...(loose ? [{ value: PEOPLE_FILTERS.loose, label: t("Ohne Team", "Without a team") }] : []),
      ...(area === "people" && workspace.invites.length
        ? [{ value: PEOPLE_FILTERS.invited, label: t("Eingeladen", "Invited") }]
        : []),
    ];
    return (
      <div className={styles.filters}>
        {searches && (
          <SearchField
            value={query}
            onChange={setQuery}
            label={
              area === "people"
                ? t("Name, Team oder Rolle", "Name, team or role")
                : area === "teams"
                  ? t("Team oder Name", "Team or name")
                  : area === "fixtures"
                    ? t("Gegner oder Ort", "Opponent or venue")
                    : t("Suchen", "Search")
            }
            t={t}
          />
        )}
        {chooses && teams.length > SHIRTS && (
          <select
            value={teamId}
            className={styles.teamSelect}
            aria-label={t("Team wählen", "Choose a team")}
            onChange={event => filterTeam(event.target.value)}
          >
            <option value="">{t("Alle Teams", "All teams")}</option>
            {teams.map(team => (
              <option value={team.id} key={team.id}>
                {team.name}
              </option>
            ))}
            {extra.map(entry => (
              <option value={entry.value} key={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        )}
        {chooses && teams.length <= SHIRTS && (
          <div className="club-member-filter" role="group" aria-label={t("Team wählen", "Choose a team")}>
            <button type="button" aria-pressed={!teamId} onClick={() => filterTeam("")}>
              {t("Alle", "All")}
            </button>
            {teams.map(team => (
              <button
                key={team.id}
                type="button"
                aria-pressed={team.id === teamId}
                onClick={() => filterTeam(team.id === teamId ? "" : team.id)}
              >
                <i aria-hidden="true" {...paint(team)} />
                {team.shortName || team.name}
              </button>
            ))}
            {extra.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === teamId}
                onClick={() => filterTeam(value === teamId ? "" : value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  function screen(): ReactNode {
    if (record)
      return (
        <ClubRecordDetail
          {...props}
          record={record}
          back={back}
          answers={answers}
          onWrite={person => openTalk("person:" + person.id)}
        />
      );
    if (view === "messages")
      return (
        <ClubAdminMessages
          workspace={workspace}
          mailbox={mailbox}
          talk={talk}
          onTalk={openTalk}
          onBack={back}
          wide={wide}
          logo={look.logo}
          now={now}
          language={language}
          t={t}
        />
      );
    if (view === "appearance")
      return (
        <ClubAppearancePanel
          workspace={workspace}
          language={language}
          now={now}
          logo={look.logo}
          t={t}
          onSaved={store.setAppearance}
        />
      );
    if (!isArea(view)) return <OverviewView {...props} />;
    const View = areas[view];
    const action = primary[view];
    return (
      <AdminScreen
        title={areaTitle(view, workspace, { now, language, timeZone: look.timeZone })}
        actions={
          <>
            {view === "fixtures" && isClubWide(actor) && workspace.matches.length > 0 && (
              <FixturesExport owner={owner} language={language} t={t} />
            )}
            {action?.when && (
              <Action
                tone="primary"
                icon={action.icon}
                disabled={busy}
                data-help="club-add"
                onClick={() => open(action.dialog)}
              >
                {t(...action.label)}
              </Action>
            )}
          </>
        }
      >
        {filters(view)}
        <View {...props} />
      </AdminScreen>
    );
  }

  /* ---------- Dialogs ---------- */

  const modal = {
    t,
    language,
    now,
    busy,
    problem: problem?.copy ?? null,
    close: () => open(null),
    reload: problem?.reload
      ? () => void store.refresh(dialog?.kind !== "roster" && dialog?.kind !== "attendance")
      : undefined,
  };

  function overlay(): ReactNode {
    if (!dialog) return null;
    switch (dialog.kind) {
      case "invite":
        return (
          <InviteForm
            key={dialog.previous?.id ?? "new"}
            {...modal}
            workspace={workspace}
            invite={store.invite}
            previous={dialog.previous}
            initialTeamIds={dialog.teamIds}
            initialRole={dialog.role}
          />
        );
      case "invited":
        return (
          <InviteResult
            key={dialog.result.link}
            result={dialog.result}
            brandName={brandName}
            again={capabilities.invite ? () => open({ kind: "invite" }) : undefined}
            close={() => open(null)}
            language={language}
            t={t}
          />
        );
      case "attendance": {
        const training = workspace.trainings.find(item => item.id === dialog.id);
        return training && <AttendanceSheet key={training.id} training={training} {...answers} {...modal} />;
      }
      case "leads": {
        const team = teams.find(item => item.id === dialog.id);
        return (
          team && (
            <LeadsSheet
              key={team.id + team.revision}
              team={team}
              workspace={workspace}
              save={store.save}
              open={open}
              {...modal}
            />
          )
        );
      }
      case "roster": {
        const team = teams.find(item => item.id === dialog.id);
        return (
          team && (
            <TeamRosterSheet
              key={team.id}
              team={team}
              workspace={workspace}
              update={store.updateMembership}
              {...modal}
            />
          )
        );
      }
      case "revoke":
        return (
          <ConfirmSheet
            kind="revoke"
            subject={dialog.invite.name + ", " + dialog.invite.email}
            confirm={() =>
              store.remove("/invites/" + encodeURIComponent(dialog.invite.id), {}, [
                "Einladung zurückgezogen.",
                "Invitation withdrawn.",
              ])
            }
            {...modal}
          />
        );
      case "reset":
        return (
          <ConfirmSheet
            kind="reset"
            subject={dialog.person.name}
            confirm={() => store.resetAccess(dialog.person)}
            {...modal}
          />
        );
      case "remove": {
        if (dialog.resource === "assignments" && !canAssign) return null;
        const archive = dialog.resource === "teams";
        return (
          <ConfirmSheet
            kind={archive ? "archive" : "delete"}
            subject={dialog.label}
            confirm={() =>
              store.remove(
                "/" + dialog.resource + "/" + encodeURIComponent(dialog.id),
                { revision: dialog.revision },
                archive ? ["Team archiviert.", "Team archived."] : ["Gelöscht.", "Deleted."],
                () => {
                  // Its own page is gone with it.
                  if (placeNow.current.record?.id !== dialog.id) return;
                  const list: Place = { view, team: "" };
                  history.replaceState(null, "", placeHref(owner, list));
                  show(list, "club-close");
                },
              )
            }
            {...modal}
          />
        );
      }
      default: {
        if (dialog.kind === "assignments" && !canAssign) return null;
        if (dialog.kind === "matches" && dialog.item && dialog.finish) {
          const match = dialog.item;
          return (
            <ResultDialog
              key={match.id + match.revision}
              match={match}
              publish={dialog.publish}
              workspace={workspace}
              save={store.save}
              edit={() => open({ kind: "matches", item: match })}
              {...modal}
            />
          );
        }
        return (
          <EditForm
            key={dialog.kind + (dialog.item?.id ?? "new")}
            dialog={dialog}
            workspace={workspace}
            save={store.save}
            remove={dialog.item && dialog.kind !== "people" ? () => removeItem(dialog) : undefined}
            {...modal}
          />
        );
      }
    }
  }

  return (
    <RecordProvider value={{ owner, open: openRecord }}>
      <AdminFrame
        workspace={workspace}
        look={look}
        place={record ? record.kind + record.id : room ? "talk" : view}
        view={view}
        inside={Boolean(record || talk)}
        views={views}
        owner={owner}
        wide={isClubWide(actor)}
        unread={mailbox.unread}
        room={room}
        busy={busy}
        language={language}
        t={t}
        onNavigate={next => navigate(next)}
        onRefresh={() => void store.refresh()}
        spoken={store.spoken ? t(...store.spoken) : ""}
        alert={
          problem && !dialog
            ? {
                message: t(...problem.copy),
                action: problem.reload && (
                  <Action disabled={busy} onClick={() => void store.refresh()}>
                    {t("Neu laden", "Refresh")}
                  </Action>
                ),
              }
            : undefined
        }
        onDismiss={store.dismiss}
        notice={elsewhere && !dialog && !problem ? savedElsewhere(elsewhere) : undefined}
        overlay={overlay()}
      >
        {screen()}
      </AdminFrame>
    </RecordProvider>
  );
}
