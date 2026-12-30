"use client";

import { Camera, Check, LogOut } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useConfirmed } from "@/components/admin/admin-kit";
import type { ClubPerson, ClubTeam } from "@/lib/club/model";
import { memberTeamStyle } from "./member-calendar";
import { MemberScreen } from "./member-screen";
import { MemberAvatar, MemberEmpty, MemberShirt, type MemberLanguage } from "./member-shared";

export type ProfileUpdate = Pick<ClubPerson, "revision" | "name" | "position" | "jersey" | "bio">;

function fields(person: ClubPerson) {
  return {
    name: person.name,
    position: person.position,
    jersey: person.jersey === null ? "" : String(person.jersey),
    bio: person.bio,
  };
}
type Fields = ReturnType<typeof fields>;
const same = (a: Fields, b: Fields) =>
  a.name === b.name && a.position === b.position && a.jersey === b.jersey && a.bio === b.bio;

const photoTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];

type ProfileOptions = {
  person?: ClubPerson;
  pendingKey: string | null;
  onSave: (person: ClubPerson, update: ProfileUpdate) => Promise<ClubPerson | undefined>;
  onUpload: (person: ClubPerson, file: File) => Promise<ClubPerson | undefined>;
};

/** Typed changes live in the portal, so they are still there after a look at the calendar. Nothing saves by itself. */
export function useMemberProfile({ person, pendingKey, onSave, onUpload }: ProfileOptions) {
  const start = () => (person ? { id: person.id, revision: person.revision, ...fields(person) } : undefined);
  const [base, setBase] = useState(start);
  const [draft, setDraft] = useState<Fields | undefined>(() => person && fields(person));
  const [fileIssue, setFileIssue] = useState(false);
  const [saved, confirmSaved] = useConfirmed();
  if (person && base?.id !== person.id) {
    setBase({ id: person.id, revision: person.revision, ...fields(person) });
    setDraft(fields(person));
  }
  const dirty = Boolean(base && draft && !same(base, draft));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || !base || !draft || !dirty || pendingKey) return;
    const next = await onSave(person, {
      revision: base.revision,
      name: draft.name.trim(),
      position: draft.position.trim(),
      jersey: draft.jersey === "" ? null : Number(draft.jersey),
      bio: draft.bio.trim(),
    });
    if (!next) return;
    setDraft(fields(next));
    setBase({ id: next.id, revision: next.revision, ...fields(next) });
    confirmSaved();
  }

  async function upload(file?: File) {
    setFileIssue(false);
    if (!file || !person || !base || pendingKey) return;
    if (!photoTypes.includes(file.type) || file.size < 1 || file.size > 3 * 1024 * 1024) {
      setFileIssue(true);
      return;
    }
    const next = await onUpload(person, file);
    if (!next) return;
    const updated = fields(next);
    if (!dirty) {
      setDraft(updated);
      setBase({ id: next.id, revision: next.revision, ...updated });
    } else if (same(updated, base)) {
      // The photo raised the revision; what is being typed still belongs to the same values.
      setBase({ ...base, revision: next.revision });
    }
  }

  return {
    draft,
    dirty,
    saved,
    fileIssue,
    edit: (key: keyof Fields, value: string) => setDraft(current => current && { ...current, [key]: value }),
    save,
    upload,
  };
}

/** Your own shirt on the stage, underneath the four things the team knows about you. */
export function MemberProfile({
  person,
  profile,
  teams,
  language,
  pendingKey,
  stamp,
  onLogout,
}: {
  person?: ClubPerson;
  profile: ReturnType<typeof useMemberProfile>;
  teams: ClubTeam[];
  language: MemberLanguage;
  pendingKey: string | null;
  stamp: number;
  onLogout: () => void;
}) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const fileInput = useRef<HTMLInputElement>(null);
  const logout = (
    <button type="button" className="club-member-button" disabled={pendingKey !== null} onClick={onLogout}>
      <LogOut size={18} aria-hidden="true" />
      {t("Abmelden", "Sign out")}
    </button>
  );
  const { draft, dirty, saved, edit } = profile;
  if (!person || !draft)
    return (
      <MemberScreen view="profile" title={t("Profil", "Profile")}>
        <MemberEmpty
          title={t("Dein Profil fehlt gerade", "Your profile is missing")}
          description={t(
            "Melde dich ab und wieder an, dann lädt es neu.",
            "Sign out and in again to load it once more.",
          )}
          action={logout}
        />
      </MemberScreen>
    );
  const locked = pendingKey === "profile" || pendingKey === "avatar";
  const memberships = teams.filter(team => person.teamIds.includes(team.id));
  const roleAndTeam = [memberships.map(team => team.name).join(", "), draft.position].filter(Boolean).join(", ");
  return (
    <MemberScreen
      view="profile"
      title={draft.name || person.name}
      intro={roleAndTeam || undefined}
      stage={
        <div className="club-member-own-shirt" data-team-paint style={memberTeamStyle(memberships[0]?.color)}>
          <MemberShirt text={draft.jersey} />
        </div>
      }
    >
      <form className="club-member-form" onSubmit={profile.save}>
        <div className="club-member-photo">
          <MemberAvatar person={person} name={person.name} size={72} stamp={stamp} />
          <div>
            <input
              ref={fileInput}
              type="file"
              accept={photoTypes.join(",")}
              hidden
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void profile.upload(file);
              }}
            />
            <button
              type="button"
              className="club-member-button"
              disabled={pendingKey !== null}
              onClick={() => fileInput.current?.click()}
            >
              <Camera size={18} aria-hidden="true" />
              {pendingKey === "avatar"
                ? t("Wird hochgeladen …", "Uploading…")
                : person.avatar
                  ? t("Foto ändern", "Change photo")
                  : t("Foto hinzufügen", "Add a photo")}
            </button>
            <small>{t("JPEG, PNG, WebP oder AVIF bis 3 MB", "JPEG, PNG, WebP or AVIF, up to 3 MB")}</small>
          </div>
          {profile.fileIssue && (
            <p role="alert" className="club-member-problem">
              {t(
                "Dieses Bild geht nicht. Nimm JPEG, PNG, WebP oder AVIF mit höchstens 3 MB.",
                "This image doesn’t work. Use JPEG, PNG, WebP or AVIF with at most 3 MB.",
              )}
            </p>
          )}
        </div>
        <label>
          {t("Name", "Name")}
          <input
            autoComplete="name"
            required
            maxLength={120}
            disabled={locked}
            value={draft.name}
            onChange={event => edit("name", event.target.value)}
          />
        </label>
        <div className="club-member-form-row">
          <label>
            {t("Position", "Position")}
            <input
              maxLength={240}
              disabled={locked}
              value={draft.position}
              onChange={event => edit("position", event.target.value)}
            />
          </label>
          <label>
            {t("Rückennummer", "Shirt number")}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              step={1}
              disabled={locked}
              value={draft.jersey}
              onChange={event => edit("jersey", event.target.value)}
            />
          </label>
        </div>
        <label>
          {t("Über mich", "About me")}
          <textarea
            rows={3}
            maxLength={800}
            disabled={locked}
            value={draft.bio}
            onChange={event => edit("bio", event.target.value)}
          />
        </label>
        <p className="club-member-muted">
          {t(
            "Das sehen nur angemeldete Leute aus deinem Verein.",
            "Only signed-in people from your club can see this.",
          )}
        </p>
        <button
          type="submit"
          className="club-member-button club-member-button-primary"
          data-done={saved || undefined}
          disabled={!saved && (!dirty || pendingKey !== null)}
        >
          {saved && <Check size={18} aria-hidden="true" />}
          <span aria-live="polite">
            {saved
              ? t("Gesichert", "Saved")
              : pendingKey === "profile"
                ? t("Wird gesichert …", "Saving…")
                : t("Sichern", "Save")}
          </span>
        </button>
      </form>
      <div className="club-member-sheet-foot">
        {person.email && (
          <p>
            {t("Angemeldet als ", "Signed in as ")}
            {person.email}
          </p>
        )}
        {logout}
      </div>
    </MemberScreen>
  );
}
