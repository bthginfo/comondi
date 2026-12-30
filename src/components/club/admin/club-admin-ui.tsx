"use client";

import { LoaderCircle, Plus, Search, X, type LucideIcon } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { dayNoon } from "@/lib/club/clock";
import type { ClubPerson, ClubTeam } from "@/lib/club/model";
import { wordStretch } from "@/lib/club/poster";
import { clubRecordHref, type ClubRecordRef } from "@/lib/club/records";
import { ClubDialogBody, ClubDialogFoot } from "../club-dialog";
import { memberTeamStyle } from "../member/member-calendar";
import { clubDate, MemberAvatar, MemberShirt } from "../member/member-shared";
import { isClubWide, type Copy, type Language, type Text, type ViewProps } from "./club-admin-data";
import styles from "./club-admin.module.css";

/** The small parts of the club administration. Buttons and faces are the ones of the member area. */

type Tone = "primary" | "secondary" | "quiet" | "danger" | "stage";
const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
const buttonClass = (tone: Tone, className?: string) =>
  join(
    "club-member-button",
    tone === "primary" && "club-member-button-primary",
    styles.button,
    tone === "quiet" && styles.quiet,
    tone === "danger" && styles.danger,
    tone === "stage" && styles.stageButton,
    className,
  );

export function Action({
  tone = "secondary",
  icon: Icon,
  busy = false,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; icon?: LucideIcon; busy?: boolean }) {
  return (
    <button type="button" className={buttonClass(tone, className)} aria-busy={busy || undefined} {...props}>
      {busy ? (
        <LoaderCircle className={styles.spin} size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
      {children}
    </button>
  );
}

export function ActionLink({
  tone = "secondary",
  icon: Icon,
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone; icon?: LucideIcon }) {
  return (
    <a className={buttonClass(tone, className)} {...props}>
      {Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
      {children}
    </a>
  );
}

export function IconAction({
  icon: Icon,
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      className={join("club-member-icon-button", styles.iconButton, className)}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/** Opens the page of an entry without loading anything: the workspace already holds it. Set by the shell. */
const Records = createContext<{ owner: boolean; open: (record: ClubRecordRef) => void }>({
  owner: false,
  open: () => undefined,
});
export const RecordProvider = Records.Provider;

/** A click that means this tab. Everything else (new tab, new window) stays with the browser. */
export const plainClick = (event: MouseEvent) =>
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented);

export function RecordLink({
  kind,
  id,
  ...props
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & ClubRecordRef) {
  const { owner, open } = useContext(Records);
  return (
    <a
      href={clubRecordHref(owner, { kind, id })}
      onClick={event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        open({ kind, id });
      }}
      {...props}
    />
  );
}

/** The one thing somebody is told, with the way on next to it. */
export function Notice({ message, error, children }: { message: string; error?: boolean; children?: ReactNode }) {
  return (
    <div className={styles.notice} data-error={error || undefined} role={error ? "alert" : "status"}>
      <p>{message}</p>
      {children}
    </div>
  );
}

/** What went wrong inside a dialog. Whoever changed the same entry elsewhere wins, so the way on is to load it. */
export function Problem({
  problem,
  reload,
  busy,
  t,
}: {
  problem: Copy | null;
  reload?: () => void;
  busy: boolean;
  t: Text;
}) {
  if (!problem) return null;
  return (
    <Notice error message={t(...problem)}>
      {reload && (
        <Action onClick={reload} disabled={busy}>
          {t("Aktuellen Stand laden", "Load the latest version")}
        </Action>
      )}
    </Notice>
  );
}

export function SearchField({
  value,
  onChange,
  label,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  t: Text;
}) {
  const input = useRef<HTMLInputElement>(null);
  const text = label ?? t("Suchen", "Search");
  // "/" leads into the search, as everywhere in the CMS.
  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const { target } = event;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable], dialog")) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  return (
    <div className={styles.search}>
      <Search size={18} strokeWidth={1.75} aria-hidden="true" />
      <input
        ref={input}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        placeholder={text}
        aria-label={text}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Escape" || !value) return;
          event.stopPropagation();
          onChange("");
        }}
      />
      {value && (
        <button
          type="button"
          aria-label={t("Suche leeren", "Clear the search")}
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <X size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  wide,
  children,
}: {
  label: ReactNode;
  hint?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={styles.field} data-wide={wide || undefined}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Toggle({
  label,
  detail,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={styles.toggle} data-wide>
      <span>
        <strong>{label}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
      />
    </label>
  );
}

/** A few answers of which one holds. */
export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" className={join("club-member-segments", styles.segments)} aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** The attributes that give everything inside the colours of a team. */
export const paint = (team: Pick<ClubTeam, "color"> | undefined) => ({
  "data-team-paint": "",
  style: memberTeamStyle(team?.color),
});

/** The small shirt that stands for a team wherever its name is short on room. */
export function TeamTag({ team, short, children }: { team?: ClubTeam; short?: boolean; children?: ReactNode }) {
  if (!team) return null;
  return (
    <span className={styles.teamTag} {...paint(team)}>
      <MemberShirt />
      <span>
        {short ? team.shortName || team.name : team.name}
        {children}
      </span>
    </span>
  );
}

/** The face of a person, wherever the photo is read from. */
export function ClubAvatar({
  person,
  size = 40,
}: {
  person: Pick<ClubPerson, "id" | "name" | "avatar" | "revision">;
  size?: number;
}) {
  return <MemberAvatar person={person} name={person.name} size={size} lazy />;
}

/** One day as a block: the weekday and a large number, today on the club colour. `index` counts like dayIndex. */
export function DateBadge({ index, today, language }: { index: number; today: number; language: Language }) {
  const noon = dayNoon(index);
  return (
    <span
      className={join("club-member-day-date", styles.date)}
      data-today={index === today || undefined}
      aria-hidden="true"
    >
      {index === today
        ? language === "en"
          ? "Today"
          : "Heute"
        : clubDate(noon, language, { weekday: "short" }, "UTC").replace(".", "")}
      <strong>{clubDate(noon, language, { day: "numeric" }, "UTC").replace(".", "")}</strong>
    </span>
  );
}

/** A title in a narrow column: long words get narrower letters before they break. */
export function FitTitle({ children, room, lang }: { children: string; room: number; lang?: Language }) {
  const stretch = wordStretch(children, room);
  return (
    <strong lang={lang} style={stretch ? ({ fontStretch: stretch + "%" } as CSSProperties) : undefined}>
      {children}
    </strong>
  );
}

/** Nothing here yet, and what to do about it. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** Trainings and matches belong to a team, so without one the team comes first. */
export function TeamFirst({
  workspace,
  t,
  open,
  children,
}: Pick<ViewProps, "workspace" | "t" | "open"> & { children: ReactNode }) {
  if (!isClubWide(workspace.actor))
    return (
      <Empty title={t("Du leitest noch kein Team.", "You don’t lead a team yet.")}>
        {t(
          "Sobald dir dein Verein eines zuordnet, geht es hier weiter.",
          "As soon as your club assigns one to you, things continue here.",
        )}
      </Empty>
    );
  return (
    <Empty
      title={t("Zuerst braucht der Verein ein Team.", "The club needs a team first.")}
      action={
        <Action tone="primary" icon={Plus} onClick={() => open({ kind: "teams" })}>
          {t("Team anlegen", "Add a team")}
        </Action>
      }
    >
      {children}
    </Empty>
  );
}

/** Everything a dialog of the administration has in common below its title. */
export function DialogForm({ submit, children, foot }: { submit: () => void; children: ReactNode; foot: ReactNode }) {
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        submit();
      }}
    >
      <ClubDialogBody>{children}</ClubDialogBody>
      <ClubDialogFoot>{foot}</ClubDialogFoot>
    </form>
  );
}
