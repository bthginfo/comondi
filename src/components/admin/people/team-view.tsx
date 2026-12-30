"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Eye, KeyRound, LockKeyhole, LockKeyholeOpen, Package, PenLine, Plus, TicketCheck } from "lucide-react";
import type { StaffRole } from "@/lib/auth-session";
import { activityLabels, staffRoleLabels, type AdminActivity, type StaffView } from "@/lib/team/model";
import { useAdminLanguage } from "../admin-language";
import { StateLine } from "../admin-kit";
import { Button, api, errorMessage } from "../admin-ui";
import { Area, AreaHead, MoreMenu, UndoHint, useMedia, useUndo, type MenuEntry } from "../area/area";
import { useSiteContent } from "../area/site-context";
import { SidePanel } from "../area/side-panel";
import { countWord, dayGroup, shortTime, spokenTime } from "../area/words";
import { AccessSlip } from "./access-slip";
import { NewAccess } from "./new-access";
import { RoleView, type AreasFor } from "./role-view";
import { calledName, initials, lastWork, taskSentences, viewSentences } from "./words";
import styles from "./people.module.css";

type TeamData = { accounts: StaffView[]; activity: AdminActivity[] };
type Panel = { kind: "new"; role: StaffRole } | { kind: "reset" | "issued" | "look"; login: string };

/** Below this width the drawing no longer stands beside the list; it comes up as a sheet. */
const NARROW = "(max-width: 940px)";
const roles = Object.keys(staffRoleLabels) as StaffRole[];
const roleIcons = { editor: PenLine, shop: Package };
/** The row of the person who is reading this. */
const OWNER = "";
/** What the last visit showed, so the list stands there at once; it is read again every time. */
let known: TeamData | undefined;

/**
 * Who works along: one line per person, and beside the list the rail of the CMS exactly as that person sees it.
 */
export function TeamPanel({ areasFor }: { areasFor?: AreasFor }) {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent()?.content.config.name ?? "";
  const narrow = useMedia(NARROW);
  const [data, setData] = useState(known);
  const [failure, setFailure] = useState("");
  const [chosen, setChosen] = useState<string>();
  const [task, setTask] = useState<StaffRole>("editor");
  const [panel, setPanel] = useState<Panel>();
  // New passwords stay readable until the page is left; the server only keeps their hashes.
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { entry: hint, show, close } = useUndo();
  const alive = useRef(true);

  async function load() {
    try {
      const next = await api<TeamData>("/api/admin/team");
      known = next;
      if (!alive.current) return;
      setData(next);
      setFailure("");
    } catch (reason) {
      if (alive.current) setFailure(errorMessage(reason, t));
    }
  }
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once when the page opens
  }, []);

  const accounts = data?.accounts ?? [];
  const find = (login: string) => accounts.find(account => account.login === login);
  const selected = chosen === OWNER ? undefined : (chosen && find(chosen)) || accounts[0];

  async function change(account: StaffView, action: "enable" | "disable" | "reset") {
    setBusy(true);
    try {
      const result = await api<{ account: StaffView; password?: string }>("/api/admin/team", {
        method: "PATCH",
        body: JSON.stringify({ login: account.login, version: account.version, action }),
      });
      setData(
        current =>
          current && {
            ...current,
            accounts: current.accounts.map(item => (item.login === result.account.login ? result.account : item)),
          },
      );
      if (result.password) {
        setPasswords(current => ({ ...current, [account.login]: result.password! }));
        setPanel({ kind: "issued", login: account.login });
      } else if (action !== "reset")
        show(
          t(
            action === "disable" ? "{name} ist gesperrt und überall abgemeldet." : "{name} kann sich wieder anmelden.",
            { name: account.name },
          ),
          () => void change(result.account, action === "disable" ? "enable" : "disable"),
        );
    } catch (reason) {
      show(errorMessage(reason, t), undefined, true);
    } finally {
      setBusy(false);
      void load();
    }
  }

  function choose(login: string) {
    setChosen(login);
    if (narrow && areasFor) setPanel({ kind: "look", login });
  }

  const entries = (account: StaffView): (MenuEntry | false)[] => [
    narrow &&
      Boolean(areasFor) && {
        label: t("Ansicht zeigen"),
        icon: Eye,
        onSelect: () => choose(account.login),
      },
    Boolean(passwords[account.login]) && {
      label: t("Zugangsdaten zeigen"),
      icon: TicketCheck,
      onSelect: () => setPanel({ kind: "issued", login: account.login }),
    },
    account.enabled && {
      label: t("Neues Passwort …"),
      icon: KeyRound,
      onSelect: () => setPanel({ kind: "reset", login: account.login }),
    },
    account.enabled
      ? { label: t("Sperren"), icon: LockKeyhole, disabled: busy, onSelect: () => void change(account, "disable") }
      : {
          label: t("Wieder freigeben"),
          icon: LockKeyholeOpen,
          disabled: busy,
          onSelect: () => void change(account, "enable"),
        },
  ];

  /** The drawing of one person's CMS with what belongs to it, beside the list or in a sheet. */
  function look(account: StaffView | undefined, role: StaffRole | "owner", name: string) {
    const closed = account?.enabled === false;
    const works = account ? data!.activity.filter(entry => entry.actor === account.name).slice(0, 3) : [];
    return (
      <div className={styles.look}>
        {areasFor && <RoleView role={role} areasFor={areasFor} closed={closed} />}
        <p>
          {closed
            ? t("{name} kann sich nicht anmelden. Was schon im Entwurf steht, bleibt.", { name })
            : t(viewSentences[role], { name })}
        </p>
        {account && !closed && (
          <p className={styles.otherTask}>
            {t("Andere Aufgabe? Sperren Sie diesen Zugang und legen Sie einen neuen an.")}
          </p>
        )}
        {closed && (
          <Button disabled={busy} onClick={() => void change(account, "enable")}>
            {t("Wieder freigeben")}
          </Button>
        )}
        {works.length > 0 && (
          <ul className={styles.works}>
            {works.map(entry => (
              <li key={entry.id}>
                <span>{t(activityLabels[entry.action])}</span>
                <time dateTime={entry.at}>{spokenTime(entry.at, language)}</time>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const working = accounts.filter(account => account.enabled);
  const locked = accounts.length - working.length;
  const title = !data
    ? t("Team & Zugänge")
    : !accounts.length
      ? t("Bisher arbeiten nur Sie hier.")
      : !working.length
        ? t("Im Moment arbeiten nur Sie hier.")
        : working.length === 1
          ? t("{name} arbeitet mit.", { name: working[0].name })
          : t("{count} Menschen arbeiten mit.", { count: countWord(working.length, language) });
  const opened = panel && panel.kind !== "new" ? find(panel.login) : undefined;
  const person = opened ?? selected;

  return (
    <Area>
      <AreaHead
        title={title}
        actions={
          accounts.length > 0 && (
            <Button variant="primary" onClick={() => setPanel({ kind: "new", role: "editor" })}>
              <Plus size={17} aria-hidden="true" />
              {t("Zugang anlegen")}
            </Button>
          )
        }
      >
        {data && !accounts.length && (
          <p>{t("Wer mitarbeitet, bekommt einen eigenen Zugang und sieht nur, was zur Aufgabe gehört.")}</p>
        )}
        {locked > 0 && working.length > 0 && (
          <p>
            {locked === 1
              ? t("Ein weiterer Zugang ist gesperrt.")
              : t("{count} weitere Zugänge sind gesperrt.", { count: countWord(locked, language) })}
          </p>
        )}
      </AreaHead>
      {failure && (
        <div className={styles.failure} role="alert">
          <StateLine tone="problem">{failure}</StateLine>
          <Button size="small" onClick={() => void load()}>
            {t("Noch einmal")}
          </Button>
        </div>
      )}
      {!data && !failure && <Waiting />}
      {data && (
        <div className={styles.layout}>
          <div className={styles.list}>
            {accounts.length > 0 ? (
              <ul className={styles.people}>
                <Person
                  face={site.trim().slice(0, 1).toLocaleUpperCase("de") || "W"}
                  owner
                  name={t("Sie")}
                  current={!narrow && !selected}
                  onChoose={() => choose(OWNER)}
                >
                  {t("Inhaber-Zugang. Alles, auch das Veröffentlichen.")}
                </Person>
                {accounts.map(account => {
                  const last = lastWork(account, data.activity);
                  return (
                    <Person
                      key={account.login}
                      face={initials(account.name)}
                      name={account.name}
                      closed={!account.enabled}
                      current={!narrow && account.login === selected?.login}
                      onChoose={() => choose(account.login)}
                      menu={
                        <MoreMenu
                          label={t("Zugang von {name}", { name: account.name })}
                          items={entries(account).map(entry => entry || undefined)}
                        />
                      }
                    >
                      {account.enabled ? (
                        <>
                          {t(taskSentences[account.role])}
                          {last && " " + t("Zuletzt {time}.", { time: spokenTime(last.at, language) })}
                        </>
                      ) : (
                        t("Gesperrt, kann sich nicht anmelden.")
                      )}
                    </Person>
                  );
                })}
              </ul>
            ) : (
              <>
                <ul className={styles.people}>
                  {roles.map(role => {
                    const Icon = roleIcons[role];
                    return (
                      <Person
                        key={role}
                        face={<Icon size={20} strokeWidth={1.7} />}
                        name={t(staffRoleLabels[role])}
                        current={role === task}
                        onChoose={() => setTask(role)}
                      >
                        {t(taskSentences[role])}
                      </Person>
                    );
                  })}
                </ul>
                <Button
                  variant="primary"
                  className={styles.begin}
                  onClick={() => setPanel({ kind: "new", role: task })}
                >
                  <Plus size={17} aria-hidden="true" />
                  {t(task === "editor" ? "Zugang für die Redaktion anlegen" : "Zugang für das Shop-Team anlegen")}
                </Button>
              </>
            )}
            {data.activity.length > 0 && <History data={data} />}
          </div>
          {!accounts.length ? (
            <aside className={styles.beside} aria-label={t("Ansicht im CMS")}>
              {look(undefined, task, t("diese Person"))}
            </aside>
          ) : (
            !narrow &&
            areasFor && (
              <aside className={styles.beside} aria-label={t("Ansicht im CMS")}>
                {selected ? look(selected, selected.role, calledName(selected.name)) : look(undefined, "owner", "")}
              </aside>
            )
          )}
        </div>
      )}
      {panel?.kind === "new" && (
        <SidePanel title={t("Neuer Zugang")} onClose={() => setPanel(undefined)}>
          <NewAccess
            start={panel.role}
            areasFor={areasFor}
            onCreated={(account, password) => {
              setPasswords(current => ({ ...current, [account.login]: password }));
              setData(
                current =>
                  current && {
                    ...current,
                    accounts: [...current.accounts, account].sort((a, b) => a.name.localeCompare(b.name, "de")),
                  },
              );
              setChosen(account.login);
              setPanel({ kind: "issued", login: account.login });
              void load();
            }}
          />
        </SidePanel>
      )}
      {panel?.kind === "issued" && opened && passwords[opened.login] && (
        <SidePanel title={t("Zugang für {name}", { name: opened.name })} onClose={() => setPanel(undefined)}>
          <AccessSlip account={opened} password={passwords[opened.login]} onDone={() => setPanel(undefined)} />
        </SidePanel>
      )}
      {panel?.kind === "reset" && opened && (
        <SidePanel title={t("Neues Passwort für {name}", { name: opened.name })} onClose={() => setPanel(undefined)}>
          <div className={styles.form}>
            <p>
              {t(
                "Das bisherige Passwort gilt sofort nicht mehr, und {name} wird überall abgemeldet. War die Anmeldung in zwei Schritten eingerichtet, ist sie danach ausgeschaltet.",
                { name: calledName(opened.name) },
              )}
            </p>
            <div className={styles.steps}>
              <Button variant="primary" busy={busy} onClick={() => void change(opened, "reset")}>
                {t("Neues Passwort erstellen")}
              </Button>
              <Button variant="quiet" onClick={() => setPanel(undefined)}>
                {t("Abbrechen")}
              </Button>
            </div>
          </div>
        </SidePanel>
      )}
      {panel?.kind === "look" && narrow && (
        <SidePanel
          title={panel.login === OWNER ? t("Ihre Ansicht") : (person?.name ?? "")}
          onClose={() => setPanel(undefined)}
        >
          {panel.login === OWNER
            ? look(undefined, "owner", "")
            : person && look(person, person.role, calledName(person.name))}
        </SidePanel>
      )}
      <UndoHint entry={hint} onClose={close} />
    </Area>
  );
}

/** One line of the list. The whole line chooses the person, the menu at its end acts. */
function Person({
  face,
  name,
  owner,
  closed,
  current,
  menu,
  onChoose,
  children,
}: {
  face: ReactNode;
  name: string;
  owner?: boolean;
  closed?: boolean;
  current: boolean;
  menu?: ReactNode;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <li className={styles.person} data-current={current || undefined} data-closed={closed || undefined}>
      <button type="button" className={styles.choose} aria-pressed={current} onClick={onChoose}>
        <span className={styles.face} data-owner={owner || undefined} aria-hidden="true">
          {closed ? <LockKeyhole size={18} strokeWidth={1.7} /> : face}
        </span>
        <span className={styles.words}>
          <strong>{name}</strong>
          <span>{children}</span>
        </span>
      </button>
      {menu}
    </li>
  );
}

/** What happened lately, day by day. The server keeps successful changes only. */
function History({ data }: { data: TeamData }) {
  const { t, language } = useAdminLanguage();
  const [all, setAll] = useState(false);
  const shown = all ? data.activity : data.activity.slice(0, 8);
  let day = "";
  return (
    <details className={`cms-details ${styles.history}`}>
      <summary>{t("Was zuletzt geschah")}</summary>
      <ol>
        {shown.map(entry => {
          const group = dayGroup(entry.at, language);
          const head = group === day ? null : <strong>{group}</strong>;
          day = group;
          const whose =
            entry.action.startsWith("account.") && data.accounts.find(account => account.login === entry.target)?.name;
          return (
            <li key={entry.id}>
              {head}
              <span>
                {t(activityLabels[entry.action])}
                {whose && `: ${whose}`}
              </span>
              <span>
                {entry.actor === "Inhaber" ? t("Sie") : entry.actor},{" "}
                <time dateTime={entry.at}>{shortTime(entry.at, language)}</time>
              </span>
            </li>
          );
        })}
      </ol>
      {shown.length < data.activity.length && (
        <Button variant="quiet" onClick={() => setAll(true)}>
          {t("Alle zeigen")}
        </Button>
      )}
    </details>
  );
}

/** The list in its shape while it is on the way. */
const Waiting = () => (
  <div className={`cms-skeleton ${styles.waiting}`} aria-hidden="true">
    {[62, 48, 55].flatMap(width => [
      <span key={"face" + width} className={styles.waitingFace} />,
      <span key={"line" + width} style={{ width: `${width}%` }} />,
    ])}
  </div>
);
