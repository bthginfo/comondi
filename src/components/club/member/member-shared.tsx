"use client";

import {
  createContext,
  useContext,
  useState,
  ViewTransition,
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { CLUB_TIME_ZONE, clockTime, clubFormat, dayKey } from "@/lib/club/clock";
import type { ClubPerson } from "@/lib/club/model";
import { clubMonogram, personInitials } from "@/lib/club/names";
import { setPoster, shirtText, type PosterRow } from "@/lib/club/poster";
import { signInWait } from "@/lib/sign-in-wait";
import "../club-font";
import "../club-tokens.css";
import "../club-motion.css";
import "./member.css";

export type MemberLanguage = "de" | "en";

/** All dates in the member area follow the club's clock (src/lib/club/clock.ts), wherever the phone is. */
const TimeZone = createContext(CLUB_TIME_ZONE);
export const MemberTimeZoneProvider = TimeZone.Provider;
export const useMemberTimeZone = () => useContext(TimeZone);

/** Trainings whose answer is still on this device only (src/lib/club/held-answers.ts). */
const Unsent = createContext<ReadonlySet<string>>(new Set());
export const MemberUnsentProvider = Unsent.Provider;
export const useUnsentAnswer = (trainingId: string | undefined) => useContext(Unsent).has(trainingId ?? "");

/** Inside the CMS photos are read with the session of the CMS, not with one of a member. */
const PhotoScope = createContext("");
export const MemberPhotoScopeProvider = PhotoScope.Provider;

export function clubDate(
  value: string | number,
  language: MemberLanguage,
  options: Intl.DateTimeFormatOptions,
  timeZone = CLUB_TIME_ZONE,
) {
  return clubFormat(value, language, options, timeZone);
}
export const clubDayKey = (value: string | number, timeZone = CLUB_TIME_ZONE) => dayKey(value, timeZone);
export const clubTime = (value: string, language: MemberLanguage, timeZone = CLUB_TIME_ZONE) =>
  clockTime(value, language, timeZone);

export class MemberRequestError extends Error {
  constructor(
    readonly status: number,
    /** Seconds until the next attempt after too many of them. */
    readonly wait = 0,
  ) {
    super(`Club request failed (${status})`);
    this.name = "MemberRequestError";
  }
}

export async function memberRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/club${path}`, { cache: "no-store", credentials: "same-origin", ...options });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value || typeof value !== "object")
    throw new MemberRequestError(response.status, signInWait(response.status, value));
  return value as T;
}

export async function memberWrite(path: string, method: "POST" | "PATCH", body: unknown) {
  const result = await memberRequest<{ ok?: boolean }>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (result.ok !== true) throw new MemberRequestError(500);
}

/** The crest of the club: its logo from the website, or a shield with its initials. */
export function MemberCrest({ name, logo, size = 40 }: { name: string; logo?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (logo && !failed)
    return (
      <span className="club-member-logo" style={{ height: size, maxWidth: size * 2.4 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the club's own logo, already the right size */}
        <img src={logo} alt="" height={size} onError={() => setFailed(true)} />
      </span>
    );
  const letters = clubMonogram(name);
  return (
    <svg className="club-member-crest" width={size} height={size * 1.12} viewBox="0 0 50 56" aria-hidden="true">
      <path d="M3 3.5c7.6 2.4 14.9 2.4 22-.9 7.1 3.3 14.4 3.3 22 .9v25.2C47 41.4 38 49.6 25 54 12 49.6 3 41.4 3 28.7Z" />
      <text x="25" y={letters.length > 2 ? 34 : 36} textAnchor="middle" fontSize={letters.length > 2 ? 21 : 27}>
        {letters}
      </text>
    </svg>
  );
}

export function MemberBrand({
  href = "/members",
  brandName,
  subtitle,
  logo,
  onClick,
}: {
  href?: string;
  brandName: string;
  subtitle?: string;
  logo?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <Link href={href} className="club-member-brand" onClick={onClick}>
      <MemberCrest name={brandName} logo={logo} size={36} />
      <span className="club-member-brand-text">
        <strong>{brandName}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </Link>
  );
}

/**
 * Lines set from edge to edge (src/lib/club/poster.ts). Goes into a heading; the lines read as one sentence.
 * `mark` gives a line with this text a name for view transitions, so the time of an entry can travel.
 */
export function MemberPoster({ rows, mark }: { rows: readonly PosterRow[]; mark?: { text: string; name: string } }) {
  const lines = setPoster(rows);
  const marked = mark ? lines.findIndex(line => line.text === mark.text) : -1;
  return (
    <span className="club-member-poster">
      {lines.map((line, index) => {
        const row = (
          <span
            key={index}
            style={
              {
                "--size": line.size,
                "--shift": line.shift,
                "--gap": line.gap,
                fontStretch: line.stretch + "%",
              } as CSSProperties
            }
          >
            {line.text}{" "}
          </span>
        );
        return mark && index === marked ? (
          <ViewTransition key={index} name={mark.name} default="none" share="club-event">
            {row}
          </ViewTransition>
        ) : (
          row
        );
      })}
    </span>
  );
}

export function MemberLanguageToggle({ onChange }: { onChange?: () => void }) {
  const { language, setLanguage, hasProvider } = useAdminLanguage();
  if (!hasProvider) return null;
  function choose(next: MemberLanguage) {
    if (next === language) return;
    setLanguage(next);
    onChange?.();
  }
  return (
    <div
      role="group"
      className="club-member-segments"
      aria-label={language === "en" ? "Interface language" : "Oberflächensprache"}
    >
      <button type="button" lang="de" aria-pressed={language === "de"} onClick={() => choose("de")}>
        Deutsch
      </button>
      <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => choose("en")}>
        English
      </button>
    </div>
  );
}

export function MemberAvatar({
  person,
  name,
  size = 40,
  stamp = 0,
  lazy = false,
}: {
  person?: Pick<ClubPerson, "id" | "avatar" | "revision">;
  name: string;
  size?: number;
  stamp?: number;
  lazy?: boolean;
}) {
  const scope = useContext(PhotoScope);
  const source = person?.avatar
    ? `/api/club/avatar/${encodeURIComponent(person.id)}?v=${person.revision}.${stamp}${scope && "&scope=" + scope}`
    : "";
  const [failed, setFailed] = useState("");
  const photo = Boolean(source) && failed !== source;
  // The initials are drawn by the style sheet, so nobody hears, copies or searches "JR" next to the name.
  return (
    <span
      className="club-member-avatar"
      aria-hidden="true"
      data-initials={photo ? undefined : personInitials(name)}
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) }}
    >
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- a private photo behind the club session
        <img
          src={source}
          width={size}
          height={size}
          alt=""
          loading={lazy ? "lazy" : undefined}
          decoding="async"
          onError={() => setFailed(source)}
        />
      )}
    </span>
  );
}

/** A shirt in the colour of the team with a number or the short name of the team on it. */
export function MemberShirt({ text = "" }: { text?: string }) {
  const chest = shirtText(text);
  const cut = "M34 7c5 8 27 8 32 0l28 12-9 25-8-4v53H23V40l-8 4-9-25Z";
  return (
    <svg className="club-member-shirt" viewBox="0 0 100 100" aria-hidden="true">
      <path className="club-member-shirt-edge" d={cut} />
      <path className="club-member-shirt-cloth" d={cut} />
      {chest && (
        <text
          x="50"
          y={60 + chest.size * 0.35}
          textAnchor="middle"
          fontSize={chest.size}
          style={{ fontStretch: chest.stretch + "%" }}
        >
          {chest.text}
        </text>
      )}
    </svg>
  );
}

export function MemberEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="club-member-empty">
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}
