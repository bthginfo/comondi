"use client";

import Link from "next/link";
import { X } from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { closeTopLayer } from "@/components/admin/sheet-gesture";
import { useClubMailbox } from "@/components/club/messages/club-mailbox";
import { clubEvents, upcomingEvents, type ClubEvent } from "@/lib/club/agenda";
import { DEFAULT_CLUB_APPEARANCE, type ClubHomeBlock } from "@/lib/club/appearance-model";
import { CLUB_TIME_ZONE, clubFormat } from "@/lib/club/clock";
import {
  deliverAnswer,
  heldAnswersKey,
  readHeldAnswers,
  worthRetrying,
  type AnswerOnItsWay,
} from "@/lib/club/held-answers";
import { clubMoment } from "@/lib/club/moment";
import type { ClubPerson, ClubRsvp, ClubTraining, ClubWorkspace } from "@/lib/club/model";
import { firstName } from "@/lib/club/names";
import { clubRecordHref } from "@/lib/club/records";
import { teamSquad } from "@/lib/club/roster";
import { tapGuard } from "@/lib/club/taps";
import { clubTransition, floodFrom, tick, type ClubMotion } from "../club-motion";
import { useClubScheme } from "../club-scheme";
import { useWideClub } from "../club-viewport";
import { MemberHomeGrid, memberCoverSource, memberThemeStyle, memberWelcomeTitle } from "./member-appearance";
import {
  EventRow,
  MatchCard,
  MatchList,
  MemberCalendar,
  memberTeamStyle,
  responseText,
  type CalendarLook,
  type EventContext,
} from "./member-calendar";
import { dayStage, EventScreen, turnoutText } from "./member-day";
import { MemberMessages } from "./member-messages";
import {
  memberLabels,
  memberViewHref,
  memberViews,
  MemberDock,
  MemberRail,
  type MemberNavigationProps,
  type MemberView,
} from "./member-navigation";
import { NewsList, sortedNews, TacticList } from "./member-news";
import { MemberOnboarding, memberTourSteps, memberTourStorageKey } from "./member-onboarding";
import { MemberProfile, useMemberProfile, type ProfileUpdate } from "./member-profile";
import { MemberScreen, MemberScreenProvider, MemberSection, paintBrowser } from "./member-screen";
import { MemberSettings } from "./member-settings";
import {
  MemberAvatar,
  MemberBrand,
  MemberEmpty,
  MemberRequestError,
  MemberShirt,
  MemberTimeZoneProvider,
  MemberUnsentProvider,
  memberRequest,
  memberWrite,
} from "./member-shared";
import { MemberTeams } from "./member-team";

const messages = {
  de: {
    refresh: "Gesichert. Lade die Ansicht neu, um den aktuellen Stand zu sehen.",
    conflict: "Jemand hat das inzwischen geändert. Lade neu, bevor du weiter sicherst.",
    responseClosed: "Das Training hat schon begonnen. Deine Antwort zählt nicht mehr.",
    responseLate: "Eine Antwort kam nicht mehr rechtzeitig an. Sag deinem Team direkt Bescheid.",
    invalid: "Prüfe deine Eingaben und versuch es noch einmal.",
    forbidden: "Dafür reicht dein Zugang nicht.",
    limit: "Das war gerade zu oft. Warte kurz und versuch es noch einmal.",
    error: "Das hat nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.",
  },
  en: {
    refresh: "Saved. Reload to see the latest state.",
    conflict: "Someone has changed this in the meantime. Reload before you save again.",
    responseClosed: "This training has already started. Your reply no longer counts.",
    responseLate: "A reply didn’t arrive in time. Let your team know directly.",
    invalid: "Check your details and try again.",
    forbidden: "Your account can’t do this.",
    limit: "That was too often. Wait a moment and try again.",
    error: "That didn’t work. Check your connection and try again.",
  },
} as const;
type Notice = keyof typeof messages.de;

function errorNotice(error: unknown): Notice {
  const status = error instanceof MemberRequestError ? error.status : 0;
  if (status === 409) return "conflict";
  if (status === 403 || status === 404) return "forbidden";
  if (status === 429) return "limit";
  if (status === 400 || status === 413 || status === 422) return "invalid";
  return "error";
}

/**
 * Where the member is. Entries open over the view they were found in, so the way back leads there; the address only
 * names the entry (`/members#training-<id>`), which also works as a link in a message.
 */
type Place = { view: MemberView; event?: { kind: ClubEvent["kind"]; id: string }; talk?: string };
const placeHref = ({ view, event, talk }: Place) =>
  event ? `/members#${event.kind}-${event.id}` : memberViewHref(view) + (talk ? "/" + encodeURIComponent(talk) : "");

function readPlace(coachStudio: boolean, previous?: Place): Place {
  let fragment = "";
  try {
    fragment = decodeURIComponent(window.location.hash.slice(1));
  } catch {
    /* A damaged address opens the first screen. */
  }
  const entry = /^(training|match)-([\w-]{1,80})$/u.exec(fragment);
  if (entry)
    return {
      view: previous?.view ?? "calendar",
      event: { kind: entry[1] as ClubEvent["kind"], id: entry[2] },
    };
  const [name, ...rest] = fragment.split("/");
  if (!memberViews.includes(name as MemberView) || (name === "tactics" && !coachStudio)) return { view: "overview" };
  return { view: name as MemberView, talk: name === "messages" ? rest.join("/") || undefined : undefined };
}

function signedOut(error: unknown) {
  if (!(error instanceof MemberRequestError) || error.status !== 401) return false;
  window.location.replace("/members/login");
  return true;
}

/** The answer is on the screen at once; the squad number follows if the member belongs to the squad. */
function withAnswer(workspace: ClubWorkspace, trainingId: string, response: ClubRsvp | null): ClubWorkspace {
  const own = workspace.people.find(person => person.id === workspace.actor.id);
  return {
    ...workspace,
    trainings: workspace.trainings.map(training => {
      if (training.id !== trainingId) return training;
      const counted = training.going !== undefined && own?.teamIds.includes(training.teamId);
      const change = Number(response === "yes") - Number(training.response === "yes");
      return { ...training, response, ...(counted ? { going: training.going! + change } : {}) };
    }),
  };
}

type Answer = AnswerOnItsWay & {
  running: boolean;
  /** An attempt did not get through; the next one follows. */
  failed: boolean;
  startsAt: string;
};

/** Coming back to an app that stayed open for a while: what it shows may be from yesterday. */
const STALE_AFTER = 5 * 60_000;

export function MemberPortal({
  initial,
  timeZone = CLUB_TIME_ZONE,
  logo,
}: {
  initial: ClubWorkspace;
  timeZone?: string;
  logo?: string;
}) {
  const { language } = useAdminLanguage();
  const { scheme } = useClubScheme();
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const [workspace, setWorkspace] = useState(initial);
  const [place, setPlace] = useState<Place>({ view: "overview" });
  const [look, setLook] = useState<CalendarLook>({ mode: "agenda", scope: "mine" });
  const [teamId, setTeamId] = useState<string>();
  const [now, setNow] = useState(Date.now);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [unsent, setUnsent] = useState<ReadonlySet<string>>(new Set());
  const [spoken, setSpoken] = useState("");
  const [focus, setFocus] = useState<string>();
  const [avatarStamp, setAvatarStamp] = useState(0);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const activeWrite = useRef<string | null>(null);
  const answers = useRef(new Map<string, Answer>());
  const [taps] = useState(() => tapGuard());
  const loadedAt = useRef(0);
  const main = useRef<HTMLElement>(null);
  const placeNow = useRef(place);
  const openedHere = useRef(false);
  const scrolls = useRef(new Map<string, number>());
  const scrollTo = useRef(0);
  const tourReturn = useRef<Place>({ view: "overview" });

  const { brandName, actor, teams, people, trainings, matches, plays, assignments, capabilities } = workspace;
  const { coachStudio } = capabilities;
  const appearance = workspace.appearance ?? DEFAULT_CLUB_APPEARANCE;
  const person = people.find(entry => entry.id === actor.id);
  const memberName = person?.name || actor.name;
  const welcome = memberWelcomeTitle(appearance.copy[language].title, memberName, language);
  const enabled = new Set(appearance.home.filter(block => block.enabled).map(block => block.id));
  const events = useMemo(() => clubEvents({ trainings, matches }), [trainings, matches]);
  const event = place.event && events.find(entry => entry.kind === place.event!.kind && entry.id === place.event!.id);
  const view: MemberView = place.view === "tactics" && !coachStudio ? "overview" : place.view;
  const tour = memberTourSteps(coachStudio);
  const wide = useWideClub();
  const mailbox = useClubMailbox({
    owner: false,
    ownName: memberName,
    teamNames: teams.map(team => team.name),
    language,
    open: view === "messages" && !event,
  });
  const { freshen } = mailbox;
  const heldKey = heldAnswersKey(actor.id);
  const room = view === "messages" && !place.event && Boolean(place.talk) && !wide;

  /* ---------- Places ---------- */

  const show = useCallback((next: Place, kind: ClubMotion, scroll = 0) => {
    scrolls.current.set(placeHref(placeNow.current), window.scrollY);
    placeNow.current = next;
    scrollTo.current = scroll;
    setNotice(null);
    if (next.view !== "overview" || next.event) setFocus(undefined);
    clubTransition(kind, () => setPlace(next));
    requestAnimationFrame(() => {
      // An open conversation already has the cursor in its own line.
      if (!(document.activeElement instanceof HTMLTextAreaElement)) main.current?.focus({ preventScroll: true });
    });
  }, []);

  function go(next: Place, kind: ClubMotion = "club-view") {
    if (placeHref(next) === placeHref(placeNow.current)) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    history.pushState(null, "", placeHref(next));
    openedHere.current = Boolean(next.event || next.talk);
    show(next, kind);
  }
  const goView = (next: MemberView) => go({ view: next });
  const openEvent = (entry: ClubEvent) => go({ view, event: { kind: entry.kind, id: entry.id } }, "club-open");
  const write = (personId: string) => go({ view: "messages", talk: "person:" + personId }, "club-open");
  /** Back to where the entry or the conversation was opened, or to its list if the visit began here. */
  function back() {
    if (openedHere.current) history.back();
    else {
      history.replaceState(null, "", memberViewHref(view));
      show({ view }, "club-close");
    }
  }
  function openTalk(talk: string | undefined) {
    if (!wide) return talk ? go({ view: "messages", talk }, "club-open") : back();
    // Next to the list a conversation is a choice, not a new page.
    const next: Place = { view: "messages", talk };
    history.replaceState(null, "", placeHref(next));
    placeNow.current = next;
    setPlace(next);
  }

  useEffect(() => {
    const first = readPlace(coachStudio);
    placeNow.current = first;
    setPlace(first);
    const follow = ({ type }: Event) => {
      const previous = placeNow.current;
      // One step back closes one thing: the dialog first, and it asks if something is typed in it.
      if (type === "popstate" && closeTopLayer()) {
        history.pushState(null, "", placeHref(previous));
        return;
      }
      const next = readPlace(coachStudio, previous);
      if (placeHref(next) === placeHref(previous)) return;
      openedHere.current = false;
      const closed = (previous.event && !next.event) || (previous.talk && !next.talk);
      show(next, closed ? "club-close" : "club-view", scrolls.current.get(placeHref(next)) ?? 0);
    };
    window.addEventListener("hashchange", follow);
    window.addEventListener("popstate", follow);
    return () => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("popstate", follow);
    };
  }, [coachStudio, show]);

  // Runs with the change of the page, so a transition already photographs the new view at its place.
  const address = placeHref(place);
  const settled = useRef(address);
  useLayoutEffect(() => {
    if (settled.current === address) return;
    settled.current = address;
    window.scrollTo({ top: scrollTo.current, behavior: "instant" });
  }, [address]);

  /* ---------- Data ---------- */

  const refresh = useCallback(async () => {
    const next = await memberRequest<{ workspace: ClubWorkspace }>("/workspace?mode=member");
    if (!next.workspace) throw new MemberRequestError(500);
    loadedAt.current = Date.now();
    // An answer that is still on its way is newer than what the server just sent.
    setWorkspace(
      [...answers.current].reduce((state, [id, { wanted }]) => withAnswer(state, id, wanted), next.workspace),
    );
    return next.workspace;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    loadedAt.current = Date.now();
  }, []);
  useEffect(() => {
    const returned = () => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      freshen(60_000);
      if (Date.now() - loadedAt.current > STALE_AFTER && !activeWrite.current)
        void refresh().catch(() => {
          /* offline: the last state stays */
        });
    };
    document.addEventListener("visibilitychange", returned);
    return () => document.removeEventListener("visibilitychange", returned);
  }, [refresh, freshen]);

  /** Whatever has not arrived stays on the device as well, so it survives closing the app. */
  const shareAnswers = useCallback(() => {
    const waiting = [...answers.current].filter(([, answer]) => answer.failed);
    try {
      if (waiting.length)
        localStorage.setItem(
          heldKey,
          JSON.stringify(
            Object.fromEntries(waiting.map(([id, { wanted, startsAt }]) => [id, { response: wanted, startsAt }])),
          ),
        );
      else localStorage.removeItem(heldKey);
    } catch {
      /* Without storage the answer waits as long as the app is open. */
    }
    setUnsent(new Set(waiting.map(([id]) => id)));
  }, [heldKey]);

  const sendAnswer = useCallback(
    async (trainingId: string) => {
      const answer = answers.current.get(trainingId);
      if (!answer || answer.running) return;
      answer.running = true;
      try {
        await deliverAnswer(answer, response =>
          memberWrite(`/trainings/${encodeURIComponent(trainingId)}/rsvp`, "POST", { response }),
        );
        answers.current.delete(trainingId);
        shareAnswers();
      } catch (error) {
        answer.running = false;
        const { status, wait } = error instanceof MemberRequestError ? error : { status: 0, wait: 0 };
        const again = status === 401 || worthRetrying(status);
        if (again && Date.parse(answer.startsAt) > Date.now()) {
          answer.failed = true;
          shareAnswers();
          if (!signedOut(error)) window.setTimeout(() => void sendAnswer(trainingId), Math.max(15, wait) * 1000);
          return;
        }
        answers.current.delete(trainingId);
        shareAnswers();
        setWorkspace(current => withAnswer(current, trainingId, answer.sent));
        setNow(Date.now());
        setSpoken("");
        setNotice(again ? "responseLate" : status === 409 ? "responseClosed" : errorNotice(error));
        if (answer.unsure)
          void refresh().catch(() => {
            /* offline: what the server has shows with the next visit */
          });
        return;
      }
      if (!answers.current.size)
        await refresh().catch(() => {
          /* The answer is stored. The numbers follow with the next visit. */
        });
    },
    [refresh, shareAnswers],
  );

  // Answers from the last visit that never got through, and everything that waits for the connection.
  useEffect(() => {
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(heldKey);
    } catch {
      /* nothing was kept */
    }
    const { held, late } = readHeldAnswers(kept, Date.now());
    for (const [id, { response, startsAt }] of Object.entries(held)) {
      const training = initial.trainings.find(entry => entry.id === id);
      if (training && !answers.current.has(id))
        answers.current.set(id, {
          wanted: response,
          sent: training.response ?? null,
          running: false,
          failed: true,
          startsAt,
        });
    }
    if (late) setNotice("responseLate");
    if (kept) {
      setWorkspace(current =>
        [...answers.current].reduce((state, [id, { wanted }]) => withAnswer(state, id, wanted), current),
      );
      shareAnswers();
    }
    const send = () => {
      for (const id of answers.current.keys()) void sendAnswer(id);
    };
    send();
    window.addEventListener("online", send);
    return () => window.removeEventListener("online", send);
  }, [heldKey, initial, sendAnswer, shareAnswers]);

  function rsvp(training: ClubTraining, response: ClubRsvp | null, from?: DOMRect) {
    // After the first tap another button stands under the finger. The second half of a double tap must not hit it.
    if (!taps(training.id)) return false;
    const answer: Answer = answers.current.get(training.id) ?? {
      wanted: training.response ?? null,
      sent: training.response ?? null,
      running: false,
      failed: false,
      startsAt: training.startsAt,
    };
    answer.wanted = response;
    answers.current.set(training.id, answer);
    const next = withAnswer(workspace, training.id, response).trainings.find(entry => entry.id === training.id)!;
    setNotice(null);
    setSpoken(
      response
        ? [responseText(response, language) + ".", turnoutText(next, language)].join(" ").trim()
        : t("Antwort zurückgenommen.", "Reply taken back."),
    );
    tick();
    const change = () => {
      if (from && !place.event) setFocus(training.id);
      setWorkspace(current => withAnswer(current, training.id, response));
    };
    if (from) {
      floodFrom(from, main.current?.querySelector(".club-member-stage"));
      clubTransition("club-answer", change);
    } else change();
    void sendAnswer(training.id);
    return true;
  }

  async function commit(key: string, action: () => Promise<void>) {
    if (activeWrite.current) return undefined;
    activeWrite.current = key;
    setPendingKey(key);
    setNotice(null);
    let committed = false;
    try {
      await action();
      committed = true;
      return await refresh();
    } catch (error) {
      if (!signedOut(error)) setNotice(committed ? "refresh" : errorNotice(error));
      return undefined;
    } finally {
      activeWrite.current = null;
      setPendingKey(null);
    }
  }

  async function saveProfile(entry: ClubPerson, update: ProfileUpdate) {
    const next = await commit("profile", () => memberWrite(`/people/${encodeURIComponent(entry.id)}`, "PATCH", update));
    return next?.people.find(row => row.id === entry.id);
  }

  async function uploadAvatar(entry: ClubPerson, file: File) {
    const next = await commit("avatar", async () => {
      const body = new FormData();
      body.set("file", file);
      const result = await memberRequest<{ ok?: boolean }>(`/avatar/${encodeURIComponent(entry.id)}`, {
        method: "POST",
        body,
      });
      if (result.ok !== true) throw new MemberRequestError(500);
    });
    if (next) setAvatarStamp(value => value + 1);
    return next?.people.find(row => row.id === entry.id);
  }

  async function logout() {
    if (activeWrite.current) return;
    activeWrite.current = "logout";
    setPendingKey("logout");
    setNotice(null);
    try {
      await memberWrite("/logout", "POST", {});
      window.location.replace("/members/login");
    } catch (error) {
      if (!signedOut(error)) setNotice(errorNotice(error));
      activeWrite.current = null;
      setPendingKey(null);
    }
  }

  const profile = useMemberProfile({ person, pendingKey, onSave: saveProfile, onUpload: uploadAvatar });

  /* ---------- Tour ---------- */

  useEffect(() => {
    try {
      if (localStorage.getItem(memberTourStorageKey) === "done") return;
    } catch {
      /* The tour still works if storage is disabled. */
    }
    tourReturn.current = readPlace(coachStudio);
    setTourStep(0);
    placeNow.current = { view: "overview" };
    setPlace({ view: "overview" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [coachStudio]);

  function showTourStep(index: number) {
    const step = tour[index];
    if (!step) return;
    setTourStep(index);
    placeNow.current = { view: step.view };
    scrollTo.current = 0;
    setPlace({ view: step.view });
    setNotice(null);
  }

  function restartTour() {
    tourReturn.current = place;
    showTourStep(0);
  }

  function finishTour(openSettings: boolean) {
    try {
      localStorage.setItem(memberTourStorageKey, "done");
    } catch {
      /* The current tour still closes. */
    }
    const destination: Place = openSettings ? { view: "settings" } : tourReturn.current;
    setTourStep(null);
    placeNow.current = destination;
    scrollTo.current = 0;
    setPlace(destination);
    const href = placeHref(destination);
    if (window.location.pathname + window.location.hash !== href) history.pushState(null, "", href);
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }

  /* ---------- Screens ---------- */

  const context: EventContext = {
    teams,
    teamIds: actor.teamIds,
    now,
    language,
    onRsvp: rsvp,
    onOpen: openEvent,
  };
  const coachFor = (id: string) => {
    const coach = teams
      .find(team => team.id === id)
      ?.managerIds.filter(entry => entry !== actor.id)
      .flatMap(entry => people.filter(row => row.id === entry && row.status === "active"))[0];
    return coach && { name: firstName(coach.name), onWrite: () => write(coach.id) };
  };
  /** Whoever runs the team gets from the poster straight to the names behind the numbers. */
  const manageHref = (kind: ClubEvent["kind"], entry: { id: string; teamId: string }) => {
    const runs =
      actor.role === "admin" ||
      actor.role === "board" ||
      teams.some(team => team.id === entry.teamId && team.managerIds.includes(actor.id));
    return capabilities.manage && runs
      ? clubRecordHref(false, { kind: kind === "training" ? "trainings" : "matches", id: entry.id })
      : undefined;
  };
  const link = (target: MemberView, label: string) => (
    <a
      href={memberViewHref(target)}
      className="club-member-more-link"
      onClick={(click: MouseEvent) => {
        if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
        click.preventDefault();
        goView(target);
      }}
    >
      {label}
    </a>
  );

  function overview() {
    // Switched off in the design of the member area means: not on the first screen, also not on the stage.
    const shown = events.filter(entry => enabled.has(entry.kind === "training" ? "training" : "fixtures"));
    const moment = clubMoment(shown, { teamIds: actor.teamIds, now, timeZone, focus });
    const { title, stage, tone, greets } = dayStage({
      moment,
      teams,
      teamIds: actor.teamIds,
      now,
      language,
      zone: timeZone,
      welcome,
      onRsvp: rsvp,
      onDetails: training => go({ view, event: { kind: "training", id: training.id } }, "club-open"),
      coachFor,
    });
    const staged = moment.kind === "training" ? moment.training : moment.kind === "quiet" ? undefined : moment.match;
    const manage = staged && manageHref(moment.kind === "training" ? "training" : "match", staged);
    const own = shown.some(entry => actor.teamIds.includes(entry.teamId));
    const ahead = upcomingEvents(shown, now).filter(
      entry => entry.id !== staged?.id && (!own || actor.teamIds.includes(entry.teamId)),
    );
    const soon = ahead.filter(entry => Date.parse(entry.startsAt) < now + 10 * 86_400_000);
    const next = (soon.length > 2 ? soon : ahead.slice(0, 3)).slice(0, 5);
    const byTime = [...matches].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
    const results = byTime.filter(
      match => match.status === "final" && match.id !== staged?.id && (!own || actor.teamIds.includes(match.teamId)),
    );
    const news = sortedNews(workspace.news);

    const block = (id: ClubHomeBlock): ReactNode => {
      if (id === "training")
        return (
          <MemberSection
            title={t("Als Nächstes", "Coming up")}
            action={next.length > 0 && link("calendar", t("Alle Termine", "All dates"))}
          >
            {next.length ? (
              <div className="club-member-next">
                {next.map(entry => (
                  <EventRow key={entry.kind + entry.id} event={entry} day {...context} />
                ))}
              </div>
            ) : (
              <MemberEmpty
                title={staged ? t("Sonst steht nichts an", "Nothing else planned") : t("Keine Termine", "No dates")}
                description={t(
                  "Neue Trainings und Spiele deiner Teams erscheinen hier von selbst.",
                  "New trainings and matches of your teams appear here on their own.",
                )}
              />
            )}
          </MemberSection>
        );
      if (id === "news")
        return news.length ? (
          <MemberSection
            title={t("Neues aus dem Verein", "News from the club")}
            action={news.length > 2 && link("news", t("Alle", "All"))}
          >
            <NewsList items={news.slice(0, 2)} teams={teams} now={now} language={language} preview />
          </MemberSection>
        ) : null;
      if (id === "fixtures") {
        const upcoming = enabled.has("training")
          ? []
          : byTime.filter(
              match => match.status === "scheduled" && Date.parse(match.startsAt) > now && match.id !== staged?.id,
            );
        const list = [...upcoming.slice(-1), ...results.slice(0, upcoming.length ? 1 : 2)];
        return list.length ? (
          <MemberSection
            title={upcoming.length ? t("Spiele", "Matches") : t("Zuletzt gespielt", "Latest results")}
            action={link("scores", t("Alle Spiele", "All matches"))}
          >
            <div className="club-member-matches">
              {list.map(match => (
                <MatchCard
                  key={match.id}
                  match={match}
                  team={teams.find(team => team.id === match.teamId)}
                  language={language}
                  now={now}
                  onOpen={openEvent}
                />
              ))}
            </div>
          </MemberSection>
        ) : null;
      }
      if (id === "tactics")
        return coachStudio && plays.length ? (
          <MemberSection
            title={t("Spielzüge für dich", "Plays for you")}
            action={plays.length > 2 && link("tactics", t("Alle", "All"))}
          >
            <TacticList plays={plays.slice(0, 2)} assignments={assignments} actor={actor} language={language} preview />
          </MemberSection>
        ) : null;
      return teams.length ? (
        <MemberSection title={t("Teams", "Teams")}>
          <ul className="club-member-team-links" role="list">
            {teams.slice(0, 6).map(team => {
              const squad = teamSquad(people, team.id).length;
              return (
                <li key={team.id} data-team-paint style={memberTeamStyle(team.color)}>
                  <a
                    href={memberViewHref("teams")}
                    onClick={click => {
                      if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                      click.preventDefault();
                      setTeamId(team.id);
                      goView("teams");
                    }}
                  >
                    <MemberShirt />
                    <strong>{team.name}</strong>
                    <span>{squad === 1 ? t("1 Person", "1 person") : squad + t(" Personen", " people")}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </MemberSection>
      ) : null;
    };
    const blocks = appearance.home.flatMap(({ id, enabled: on }) => {
      const node = on ? block(id) : null;
      return node ? [{ id, node }] : [];
    });
    const { subtitle } = appearance.copy[language];
    return (
      <MemberScreen
        view="overview"
        size="day"
        tone={tone}
        title={title}
        stage={
          <>
            <p className="club-member-greeting" data-greeted={greets}>
              {!greets && welcome}
              <span>{clubFormat(now, language, { weekday: "long", day: "numeric", month: "long" }, timeZone)}</span>
            </p>
            {stage}
            {(manage || (capabilities.manage && !actor.teamIds.length)) && (
              <Link href={manage ?? "/members/manage"} className="club-member-button club-member-stage-manage">
                {manage && moment.kind === "training"
                  ? t("Wer kommt?", "Who’s coming?")
                  : manage && moment.kind === "match" && Date.parse(moment.match.startsAt) <= now
                    ? t("Ergebnis eintragen", "Enter the result")
                    : t("Verein verwalten", "Manage the club")}
              </Link>
            )}
          </>
        }
      >
        {subtitle.trim() && <p className="club-member-welcome">{subtitle}</p>}
        {blocks.length > 0 && (
          <MemberHomeGrid
            layout={appearance.layout}
            blocks={blocks.map(entry => entry.id)}
            render={id => blocks.find(entry => entry.id === id)?.node}
          />
        )}
      </MemberScreen>
    );
  }

  function screen() {
    if (event)
      return (
        <EventScreen
          event={event}
          {...context}
          onBack={back}
          backLabel={memberLabels[view][language]}
          coachFor={coachFor}
          manageHref={manageHref(event.kind, event)}
        />
      );
    if (view === "calendar" || place.event)
      return <MemberCalendar trainings={trainings} matches={matches} look={look} onLook={setLook} {...context} />;
    if (view === "messages")
      return (
        <MemberMessages
          mailbox={mailbox}
          talk={place.talk}
          onTalk={openTalk}
          onBack={back}
          workspace={workspace}
          logo={logo}
          now={now}
          language={language}
        />
      );
    if (view === "teams")
      return (
        <MemberTeams
          workspace={workspace}
          now={now}
          language={language}
          chosen={teamId}
          onChoose={setTeamId}
          onOpen={openEvent}
          onWrite={write}
        />
      );
    if (view === "scores")
      return <MatchList now={now} matches={matches} teams={teams} language={language} onOpen={openEvent} />;
    if (view === "news")
      return (
        <MemberScreen view="news" title={t("Neues aus dem Verein", "News from the club")}>
          <NewsList items={sortedNews(workspace.news)} teams={teams} now={now} language={language} />
        </MemberScreen>
      );
    if (view === "tactics")
      return (
        <MemberScreen view="tactics" title={t("Spielzüge für dich", "Plays for you")}>
          <TacticList plays={plays} assignments={assignments} actor={actor} language={language} />
        </MemberScreen>
      );
    if (view === "profile")
      return (
        <MemberProfile
          person={person}
          profile={profile}
          teams={teams}
          language={language}
          pendingKey={pendingKey}
          stamp={avatarStamp}
          onLogout={() => void logout()}
        />
      );
    if (view === "settings")
      return (
        <MemberScreen
          view="settings"
          title={t("Einstellungen", "Settings")}
          intro={t("Gelten nur auf diesem Gerät.", "Only for this device.")}
        >
          <MemberSettings language={language} onRestartTour={restartTour} />
        </MemberScreen>
      );
    return overview();
  }

  const navigation: MemberNavigationProps = {
    view,
    inside: Boolean(event),
    language,
    coachStudio,
    unread: mailbox.unread,
    tools: { manage: capabilities.manage, studio: coachStudio && capabilities.assign, design: capabilities.design },
    profile: (
      <>
        <MemberAvatar person={person} name={memberName} stamp={avatarStamp} size={36} />
        <span>{memberName}</span>
      </>
    ),
    busy: pendingKey !== null,
    onNavigate: goView,
    onLogout: () => void logout(),
  };
  const home = (click: MouseEvent<HTMLAnchorElement>) => {
    if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    click.preventDefault();
    goView("overview");
  };
  const placeName = event
    ? event.kind === "training"
      ? event.value.title
      : t("Spiel gegen ", "Match vs ") + event.value.opponent
    : view === "overview"
      ? ""
      : memberLabels[view][language];
  useEffect(() => {
    document.title = (mailbox.unread ? `(${mailbox.unread}) ` : "") + (placeName ? placeName + ", " : "") + brandName;
  }, [placeName, brandName, mailbox.unread]);
  const coverImage = memberCoverSource(appearance);
  const screenContext = useMemo(
    () => ({
      header: (
        <>
          <MemberBrand
            brandName={brandName}
            logo={logo}
            subtitle={view === "overview" ? welcome : undefined}
            onClick={home}
          />
          <a
            href={memberViewHref("profile")}
            className="club-member-me"
            aria-label={t("Dein Profil", "Your profile")}
            onClick={click => {
              if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
              click.preventDefault();
              goView("profile");
            }}
          >
            <MemberAvatar person={person} name={memberName} stamp={avatarStamp} size={40} />
          </a>
        </>
      ),
      cover: { image: coverImage, lines: appearance.imageMode === "default" },
      onStage: paintBrowser,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- navigation functions read refs and may stay the same
    [brandName, logo, view, welcome, language, person, memberName, avatarStamp, coverImage, appearance.imageMode],
  );

  return (
    <MemberTimeZoneProvider value={timeZone}>
      <div
        className="club-member club-member-portal club-tokens"
        lang={language}
        data-scheme={scheme}
        data-theme={appearance.theme}
        data-room={room || undefined}
        style={memberThemeStyle(appearance.theme)}
      >
        <a
          href="#club-member-content"
          className="club-member-skip"
          onClick={click => {
            click.preventDefault();
            main.current?.focus();
          }}
        >
          {t("Zum Inhalt", "Skip to content")}
        </a>
        <MemberRail {...navigation} brand={<MemberBrand brandName={brandName} logo={logo} onClick={home} />} />
        <main
          id="club-member-content"
          ref={main}
          tabIndex={-1}
          className="club-member-main"
          data-view={event ? "event" : view}
        >
          <MemberUnsentProvider value={unsent}>
            <MemberScreenProvider value={screenContext}>
              {/* Every screen is a new one, so the stage always travels from the old to the new. */}
              <Fragment key={event ? event.kind + event.id : room ? "talk" : view}>{screen()}</Fragment>
            </MemberScreenProvider>
          </MemberUnsentProvider>
        </main>
        <MemberDock {...navigation} />
        <p className="club-member-sr" role="status">
          {spoken}
        </p>
        {notice && (
          <div className="club-member-alert" role="alert">
            <span>{messages[language][notice]}</span>
            {(notice === "refresh" || notice === "conflict") && (
              <button type="button" className="club-member-button" onClick={() => window.location.reload()}>
                {t("Neu laden", "Reload")}
              </button>
            )}
            <button
              type="button"
              className="club-member-icon-button"
              aria-label={t("Meldung schließen", "Dismiss message")}
              onClick={() => setNotice(null)}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        {tourStep !== null && (
          <MemberOnboarding
            index={tourStep}
            steps={tour}
            language={language}
            onStep={showTourStep}
            onSkip={() => finishTour(false)}
            onDone={() => finishTour(true)}
          />
        )}
      </div>
    </MemberTimeZoneProvider>
  );
}
