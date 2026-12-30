"use client";

import { Check, Copy as CopyIcon, Link2, Send, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clubFormat } from "@/lib/club/clock";
import { CLUB_ROLES, type ClubInvite, type ClubRole, type ClubTeam, type ClubWorkspace } from "@/lib/club/model";
import { firstName } from "@/lib/club/names";
import { ClubDialog, ClubDialogBody, ClubDialogFoot, useChanged } from "../club-dialog";
import { MemberShirt, useMemberTimeZone } from "../member/member-shared";
import { roleLabels, roleNotes, type Invitation, type InviteFields, type Language, type Text } from "./club-admin-data";
import type { FormContext } from "./club-admin-forms";
import { Action, DialogForm, Field, Notice, paint, Problem, Toggle } from "./club-admin-ui";
import styles from "./club-admin.module.css";

/** Teams as shirts that are switched on and off. Somebody can belong to twenty of them. */
export function TeamChoices({
  teams,
  selected,
  onChange,
  label,
  t,
}: {
  teams: ClubTeam[];
  selected: string[];
  onChange: (ids: string[]) => void;
  label?: string;
  t: Text;
}) {
  if (!teams.length) return null;
  return (
    <fieldset className={styles.choices} data-wide>
      <legend>{label ?? t("Teams", "Teams")}</legend>
      <div>
        {teams.map(team => {
          const chosen = selected.includes(team.id);
          return (
            <label key={team.id} className={styles.teamChoice} data-chosen={chosen || undefined} {...paint(team)}>
              <input
                type="checkbox"
                className="club-member-sr"
                checked={chosen}
                disabled={selected.length >= 20 && !chosen}
                onChange={() => onChange(chosen ? selected.filter(id => id !== team.id) : [...selected, team.id])}
              />
              <MemberShirt />
              <span>{team.name}</span>
              {chosen && <Check size={16} strokeWidth={2.25} aria-hidden="true" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** One of four roles, and what it allows in one sentence. */
export function RoleChoice({ value, onChange, t }: { value: ClubRole; onChange: (role: ClubRole) => void; t: Text }) {
  return (
    <fieldset className={styles.choices} data-wide>
      <legend>{t("Rolle", "Role")}</legend>
      <div className={"club-member-segments " + styles.roles}>
        {CLUB_ROLES.map(role => (
          <button key={role} type="button" aria-pressed={role === value} onClick={() => onChange(role)}>
            {t(...roleLabels[role])}
          </button>
        ))}
      </div>
      <p aria-live="polite">{t(...roleNotes[value])}</p>
    </fieldset>
  );
}

export function InviteForm({
  workspace,
  invite,
  previous,
  initialTeamIds,
  initialRole,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: FormContext & {
  workspace: ClubWorkspace;
  invite: (fields: InviteFields) => void;
  previous?: ClubInvite;
  initialTeamIds?: string[];
  initialRole?: ClubRole;
}) {
  const known = previous ? workspace.people.find(person => person.id === previous.id) : undefined;
  const [name, setName] = useState(previous?.name ?? "");
  const [email, setEmail] = useState(previous?.email ?? "");
  const [role, setRole] = useState<ClubRole>(previous?.role ?? initialRole ?? "member");
  const [teamIds, setTeamIds] = useState(() =>
    (initialTeamIds ?? known?.teamIds ?? []).filter(id => workspace.teams.some(team => team.id === id)),
  );
  const [deliver, setDeliver] = useState(false);
  const dirty = useChanged([name, email, role, [...teamIds].sort(), deliver]);
  return (
    <ClubDialog
      title={
        previous
          ? t(`Neuer Link für ${firstName(previous.name)}`, `A new link for ${firstName(previous.name)}`)
          : t("Wen lädst du ein?", "Who are you inviting?")
      }
      intro={previous ? t("Der bisherige Link gilt dann nicht mehr.", "The previous link stops working.") : undefined}
      language={language}
      busy={busy}
      dirty={dirty}
      help="club-invite"
      onClose={close}
    >
      <DialogForm
        submit={() => {
          if (!busy) invite({ name: name.trim(), email: email.trim(), role, teamIds, deliver });
        }}
        foot={
          <Action tone="primary" type="submit" icon={deliver ? Send : Link2} busy={busy} disabled={busy}>
            {deliver ? t("Einladung senden", "Send the invitation") : t("Einladung erstellen", "Create the invitation")}
          </Action>
        }
      >
        <fieldset disabled={busy} className={styles.formGrid}>
          <Field label={t("Name", "Name")}>
            <input
              value={name}
              onChange={event => setName(event.target.value)}
              required
              maxLength={120}
              autoFocus={!previous}
              autoComplete="off"
            />
          </Field>
          <Field label={t("E-Mail", "Email")}>
            <input
              value={email}
              onChange={event => setEmail(event.target.value)}
              type="email"
              required
              maxLength={254}
              autoComplete="off"
              readOnly={Boolean(previous)}
            />
          </Field>
          <RoleChoice value={role} onChange={setRole} t={t} />
          <TeamChoices teams={workspace.teams} selected={teamIds} onChange={setTeamIds} t={t} />
          {workspace.mailAvailable && (
            <Toggle
              label={t("Auch per E-Mail senden", "Send it by email as well")}
              detail={t("Link und QR-Code bekommst du in jedem Fall.", "You get the link and the QR code either way.")}
              checked={deliver}
              onChange={setDeliver}
            />
          )}
        </fieldset>
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
      </DialogForm>
    </ClubDialog>
  );
}

/** The code is drawn in the browser; the link never leaves this page. The library comes with the first invitation. */
function useQrCode(text: string) {
  const [path, setPath] = useState("");
  useEffect(() => {
    let current = true;
    void import("@/lib/flyers/qr").then(({ qrMatrix, qrPath }) => {
      const matrix = qrMatrix({ kind: "url", url: text });
      if (current && matrix) setPath(qrPath(matrix).d);
    });
    return () => {
      current = false;
    };
  }, [text]);
  return path;
}

/** The invitation, ready to be scanned on the edge of the pitch or sent with whatever the club already uses. */
export function InviteResult({
  result,
  brandName,
  again,
  close,
  language,
  t,
}: {
  result: Invitation;
  brandName: string;
  /** On to the next one, for whoever stands in front of a whole team. */
  again?: () => void;
  close: () => void;
  language: Language;
  t: Text;
}) {
  const zone = useMemberTimeZone();
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const link = new URL(result.link, window.location.origin).href;
  const path = useQrCode(link);
  const { invite, delivery } = result;
  const name = firstName(invite.name);
  const shares = typeof navigator.share === "function";
  const until = clubFormat(invite.expiresAt, language, { weekday: "long", day: "numeric", month: "long" }, zone);
  const message = t(
    `Hallo ${name}, hier kommst du in den Mitgliederbereich von ${brandName}. Der Link gilt bis ${until}.`,
    `Hi ${name}, this link takes you into the member area of ${brandName}. It is valid until ${until}.`,
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      field.current?.focus();
      field.current?.select();
    }
  }
  return (
    <ClubDialog
      title={t(`Zeig ${name} diesen Code`, `Show ${name} this code`)}
      intro={t(
        "Mit der Handykamera scannen, Passwort wählen, fertig.",
        "Scan it with the phone’s camera, choose a password, done.",
      )}
      language={language}
      once
      onClose={close}
    >
      <ClubDialogBody className={styles.invite}>
        <svg
          viewBox="-0.06 -0.06 1.12 1.12"
          className={styles.qr}
          role="img"
          aria-label={t(`QR-Code mit dem Link für ${name}`, `QR code with the link for ${name}`)}
        >
          <path d={path} />
        </svg>
        {delivery !== "link" && (
          <Notice
            error={delivery !== "sent"}
            message={
              delivery === "sent"
                ? t(`Die E-Mail an ${invite.email} ist unterwegs.`, `The email to ${invite.email} is on its way.`)
                : t(
                    "Die E-Mail ging nicht raus. Schick den Link bitte selbst.",
                    "The email didn’t go out. Please send the link yourself.",
                  )
            }
          />
        )}
        <div className={styles.inviteWays}>
          {shares && (
            <Action
              tone="primary"
              icon={Share2}
              onClick={() =>
                void navigator.share({ title: brandName, text: message, url: link }).catch(() => undefined)
              }
            >
              {t("Link verschicken", "Send the link")}
            </Action>
          )}
          <Action tone={shares ? "secondary" : "primary"} icon={copied ? Check : CopyIcon} onClick={() => void copy()}>
            {copied ? t("Kopiert", "Copied") : t("Link kopieren", "Copy the link")}
          </Action>
        </div>
        <input
          ref={field}
          className={styles.inviteLink}
          value={link}
          readOnly
          type="url"
          spellCheck={false}
          aria-label={t("Einladungslink", "Invitation link")}
          onFocus={event => event.currentTarget.select()}
        />
        <p className="club-member-muted">
          {t(
            `Der Link gilt bis ${until} und nur für ${name}. Er steht nur jetzt hier; später kannst du einen neuen erstellen.`,
            `The link is valid until ${until} and only for ${name}. It is shown only now; you can create a new one later.`,
          )}
        </p>
      </ClubDialogBody>
      <ClubDialogFoot>
        {again && (
          <Action tone="quiet" onClick={again}>
            {t("Noch jemanden einladen", "Invite someone else")}
          </Action>
        )}
        <Action onClick={close}>{t("Fertig", "Done")}</Action>
      </ClubDialogFoot>
    </ClubDialog>
  );
}
