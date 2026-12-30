"use client";

import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { clubFormat } from "@/lib/club/clock";
import { clubTimelineItems } from "@/lib/club/fixtures";
import type { ClubMatch, ClubWorkspace } from "@/lib/club/model";
import { ClubDialog, useChanged } from "../club-dialog";
import { MemberShirt, useMemberTimeZone } from "../member/member-shared";
import type { SaveResource } from "./club-admin-data";
import type { FormContext } from "./club-admin-forms";
import { Action, DialogForm, paint, Problem, Toggle } from "./club-admin-ui";
import styles from "./club-admin-result.module.css";

const LIMIT = 999;

/** One side of the scoreboard: the name, a number as large as a hand, and two buttons for the thumb. */
function Side({
  name,
  own,
  value,
  onChange,
  labels,
}: {
  name: string;
  own?: Parameters<typeof paint>[0];
  value: number;
  onChange: (value: number) => void;
  labels: { score: string; more: string; less: string };
}) {
  const id = useId();
  const [typed, setTyped] = useState<string>();
  const set = (next: number) => {
    setTyped(undefined);
    onChange(Math.max(0, Math.min(LIMIT, next)));
  };
  return (
    <div className={styles.side} {...paint(own)}>
      <label htmlFor={id}>
        {own && <MemberShirt />}
        <span>{name}</span>
        <span className="club-member-sr">, {labels.score}</span>
      </label>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={3}
        data-digits={String(value).length}
        value={typed ?? String(value)}
        onFocus={event => event.currentTarget.select()}
        onChange={event => {
          const text = event.target.value.replace(/\D/gu, "").slice(0, 3);
          setTyped(text);
          onChange(Number(text));
        }}
        onBlur={() => setTyped(undefined)}
        onKeyDown={event => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          set(value + (event.key === "ArrowUp" ? 1 : -1));
        }}
      />
      <div>
        <button type="button" aria-label={labels.less} disabled={value === 0} onClick={() => set(value - 1)}>
          <Minus size={26} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <button type="button" aria-label={labels.more} disabled={value === LIMIT} onClick={() => set(value + 1)}>
          <Plus size={26} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** "Wie ging es aus?": two numbers, one switch for the website, one button that repeats what will be saved. */
export function ResultDialog({
  match,
  publish,
  workspace,
  save,
  edit,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: FormContext & {
  match: ClubMatch;
  /** The result is known already; it is only about the website. */
  publish?: boolean;
  workspace: ClubWorkspace;
  save: SaveResource;
  /** Time, place or opponent are wrong: on to the whole form. */
  edit: () => void;
}) {
  const zone = useMemberTimeZone();
  const team = workspace.teams.find(entry => entry.id === match.teamId);
  const name = team?.name ?? t("Unser Team", "Our team");
  const [ours, setOurs] = useState(match.ourScore ?? 0);
  const [theirs, setTheirs] = useState(match.theirScore ?? 0);
  const [shown, setShown] = useState(publish || match.public);
  const dirty = useChanged([ours, theirs, shown]);
  const known = match.status === "final";
  const store = (fields: Partial<ClubMatch>) => {
    const { id: _id, revision: _revision, ...rest } = match;
    save("matches", { ...rest, ...fields }, match);
  };
  const [line] = clubTimelineItems(
    [
      {
        id: match.id,
        team: name,
        opponent: match.opponent,
        startsAt: match.startsAt,
        venue: match.venue,
        home: match.home,
        status: "final",
        ourScore: ours,
        theirScore: theirs,
      },
    ],
    { mode: "results", limit: 1 },
    language,
    undefined,
    zone,
  );
  // No word for the points: the club may play football, handball or chess.
  const labels = (side: string) => ({
    score: t("Ergebnis", "score"),
    more: t(`Eins mehr für ${side}`, `One more for ${side}`),
    less: t(`Eins weniger für ${side}`, `One less for ${side}`),
  });
  const own = (
    <Side key="own" name={name} own={team ?? { color: "" }} value={ours} onChange={setOurs} labels={labels(name)} />
  );
  const other = (
    <Side key="other" name={match.opponent} value={theirs} onChange={setTheirs} labels={labels(match.opponent)} />
  );
  const score = match.home ? `${ours}:${theirs}` : `${theirs}:${ours}`;
  return (
    <ClubDialog
      title={publish ? t("Auf die Website damit?", "Put it on the website?") : t("Wie ging es aus?", "How did it end?")}
      intro={clubFormat(match.startsAt, language, { weekday: "long", day: "numeric", month: "long" }, zone)}
      language={language}
      busy={busy}
      dirty={dirty}
      help="club-result"
      onClose={close}
    >
      <DialogForm
        submit={() => {
          if (!busy) store({ status: "final", ourScore: ours, theirScore: theirs, public: shown });
        }}
        foot={
          <Action tone="primary" type="submit" className={styles.submit} busy={busy} disabled={busy}>
            {known ? t(`${score} speichern`, `Save ${score}`) : t(`${score} eintragen`, `Enter ${score}`)}
          </Action>
        }
      >
        <fieldset disabled={busy} className={styles.board}>
          {match.home ? [own, other] : [other, own]}
          <span className={styles.colon} aria-hidden="true">
            :
          </span>
        </fieldset>
        <Toggle
          label={t("Auf der Website zeigen", "Show on the website")}
          checked={shown}
          onChange={setShown}
          disabled={busy}
        />
        <div className={styles.site} data-shown={shown || undefined} aria-hidden={!shown || undefined}>
          <span>{line?.meta}</span>
          <div>
            <strong>{line?.title}</strong>
            <p>{line?.text}</p>
          </div>
        </div>
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
        {!known && (
          <div className={styles.other}>
            <button
              type="button"
              disabled={busy}
              onClick={() => store({ status: "cancelled", ourScore: null, theirScore: null })}
            >
              {t("Das Spiel ist ausgefallen", "The match was cancelled")}
            </button>
            <button type="button" disabled={busy} onClick={edit}>
              {t("Termin ändern", "Change the date")}
            </button>
          </div>
        )}
      </DialogForm>
    </ClubDialog>
  );
}
