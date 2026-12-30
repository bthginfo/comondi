"use client";

import { ArrowDown, ArrowUp, Check, Upload } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  CLUB_LAYOUTS,
  CLUB_THEMES,
  DEFAULT_CLUB_APPEARANCE,
  type ClubAppearance,
  type ClubAppearanceInput,
  type ClubHomeBlock,
  type ClubLayout,
  type ClubTheme,
} from "@/lib/club/appearance-model";
import { clubFormat } from "@/lib/club/clock";
import type { ClubWorkspace } from "@/lib/club/model";
import { equal } from "@/lib/publication-changes";
import { memberCoverSource, memberThemeStyle, memberWelcomeTitle } from "../member/member-appearance";
import { StageCover } from "../member/member-screen";
import { clubTime, MemberCrest, MemberPoster, MemberShirt, useMemberTimeZone } from "../member/member-shared";
import { AdminScreen } from "./club-admin-frame";
import { ClubRequestError, clubRequest, requestProblem, type Copy, type Language, type Text } from "./club-admin-data";
import { Action, Field, Notice, paint, Segments } from "./club-admin-ui";
import base from "./club-admin.module.css";
import styles from "./club-appearance-panel.module.css";

const themeLabels: Record<ClubTheme, Copy> = {
  pitch: ["Rasen", "Pitch"],
  coast: ["Küste", "Coast"],
  dusk: ["Abendlicht", "Dusk"],
  sand: ["Asche", "Cinder"],
};
const layoutLabels: Record<ClubLayout, Copy> = {
  balanced: ["Zwei Spalten", "Two columns"],
  focus: ["Erstes groß", "First one large"],
  stack: ["Eine Spalte", "One column"],
};
/** The headings under which the sections stand on the start page of a member. */
const sections: Record<ClubHomeBlock, Copy> = {
  training: ["Als Nächstes", "Coming up"],
  news: ["Neues aus dem Verein", "News from the club"],
  fixtures: ["Zuletzt gespielt", "Latest results"],
  tactics: ["Spielzüge für dich", "Plays for you"],
  teams: ["Teams", "Teams"],
};
const imageChoices = [
  { mode: "default", label: ["Spielfeldlinien", "Field markings"] },
  { mode: "none", label: ["Nur Farbe", "Colour only"] },
  { mode: "upload", label: ["Eigenes Foto", "Own photo"] },
] as const;
const photoTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
/** How long the button confirms what it has done, as in the CMS. */
const CONFIRMED = 1600;
type Feedback = { conflict?: boolean; message: Copy };

function editableAppearance(value: ClubAppearance): ClubAppearanceInput {
  const { imageVersion: _imageVersion, ...input } = value;
  return input;
}

function availableSections(home: ClubAppearanceInput["home"], coachStudio: boolean) {
  return coachStudio ? home : home.filter(block => block.id !== "tactics");
}

async function saveAppearance(draft: ClubAppearanceInput, photo: File | null, owner: boolean) {
  if (!photo) return clubRequest<{ appearance: ClubAppearance }>("/appearance", owner, "PUT", draft);
  const form = new FormData();
  form.set("settings", JSON.stringify(draft));
  form.set("file", photo);
  const response = await fetch("/api/club/appearance", {
    method: "PUT",
    body: form,
    cache: "no-store",
    credentials: "same-origin",
    headers: owner ? { "x-club-workspace": "cms" } : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok)
    throw new ClubRequestError(response.status, typeof payload?.error === "string" ? payload.error : "");
  if (!payload?.appearance) throw new ClubRequestError(502);
  return payload as { appearance: ClubAppearance };
}

function Choice({
  name,
  value,
  checked,
  onChange,
  label,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  /** A small piece of the stage with this choice. */
  children: ReactNode;
}) {
  return (
    <label className={styles.choice} data-chosen={checked || undefined}>
      <input type="radio" className="club-member-sr" name={name} value={value} checked={checked} onChange={onChange} />
      {children}
      <span>
        {label}
        {checked && <Check size={16} strokeWidth={2.25} aria-hidden="true" />}
      </span>
    </label>
  );
}

/** The start page of a member as it will look: the poster, the question and the sections with what is in them. */
function Preview({
  draft,
  cover,
  workspace,
  now,
  logo,
  language,
  t,
  phone,
}: {
  draft: ClubAppearanceInput;
  cover?: string;
  workspace: ClubWorkspace;
  now: number;
  logo?: string;
  language: Language;
  t: Text;
  phone: boolean;
}) {
  const zone = useMemberTimeZone();
  const { teams, trainings, matches, plays, news } = workspace;
  const { title, subtitle } = draft.copy[language];
  const training = trainings
    .filter(entry => Date.parse(entry.startsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const time = training ? clubTime(training.startsAt, language, zone) : language === "en" ? "6:30 pm" : "18:30";
  const played = matches
    .filter(entry => entry.status === "final" && entry.ourScore !== null)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 2);
  const article = news.find(entry => entry.published);
  const play = plays[0];
  const lines: Record<ClubHomeBlock, ReactNode> = {
    training: trainings
      .filter(entry => entry !== training && Date.parse(entry.startsAt) > now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 2)
      .map(entry => (
        <p key={entry.id}>
          <b>{clubTime(entry.startsAt, language, zone)}</b> {entry.title}
        </p>
      )),
    news: article && <p>{(language === "en" && article.titleEn) || article.title}</p>,
    fixtures: played.map(entry => (
      <p key={entry.id}>
        <b>
          {entry.home ? entry.ourScore : entry.theirScore}:{entry.home ? entry.theirScore : entry.ourScore}
        </b>{" "}
        {t("gegen", "vs")} {entry.opponent}
      </p>
    )),
    tactics: play && <p>{play.copy?.[language]?.title || play.title}</p>,
    teams: teams.length > 0 && (
      <div className={styles.shirts}>
        {teams.slice(0, 5).map(team => (
          <span key={team.id} {...paint(team)}>
            <MemberShirt />
          </span>
        ))}
      </div>
    ),
  };
  const shown = availableSections(draft.home, workspace.capabilities.coachStudio).filter(block => block.enabled);
  const middle = Math.ceil(shown.length / 2);
  const columns =
    !phone && draft.layout === "balanced" && shown.length > 1 ? [shown.slice(0, middle), shown.slice(middle)] : [shown];
  return (
    <div
      className={styles.device + " club-tokens"}
      data-phone={phone || undefined}
      data-scheme="light"
      lang={language}
      style={memberThemeStyle(draft.theme)}
    >
      <div className={"club-member-stage " + styles.stage}>
        <StageCover
          cover={{ image: draft.imageMode === "upload" ? cover : undefined, lines: draft.imageMode !== "none" }}
        />
        <div className={styles.brand}>
          <MemberCrest name={workspace.brandName} logo={logo} size={22} />
          <strong>{workspace.brandName}</strong>
        </div>
        <div className={styles.day}>
          <MemberPoster
            rows={[
              { text: t("Training", "Training"), size: 20 },
              { text: time, size: 38 },
              { text: t("Bist du", "Are you"), size: 23 },
              { text: t("dabei?", "coming?"), size: 28 },
            ]}
          />
          <div className={styles.answer}>
            {!phone && (
              <p>
                <strong>{memberWelcomeTitle(title, workspace.actor.name, language)}</strong>
                {clubFormat(now, language, { weekday: "long", day: "numeric", month: "long" }, zone)}
              </p>
            )}
            <span data-yes>{t("Ja", "Yes")}</span>
            <span>{t("Nein", "No")}</span>
          </div>
        </div>
      </div>
      <div className={styles.paper} data-layout={phone ? "stack" : draft.layout}>
        {subtitle.trim() && <p className={styles.welcome}>{subtitle}</p>}
        {columns.map((entries, index) => (
          <div key={index}>
            {entries.map(({ id }) => {
              const content = lines[id];
              return (
                <section key={id}>
                  <strong>{t(...sections[id])}</strong>
                  {content && (!Array.isArray(content) || content.length > 0) ? content : <i aria-hidden="true" />}
                </section>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ClubAppearancePanel({
  workspace,
  language,
  now,
  logo,
  t,
  onSaved,
}: {
  workspace: ClubWorkspace;
  language: Language;
  now: number;
  logo?: string;
  t: Text;
  onSaved: (appearance: ClubAppearance) => void;
}) {
  const current = workspace.appearance ?? DEFAULT_CLUB_APPEARANCE;
  const [saved, setSaved] = useState(current);
  const [draft, setDraft] = useState(() => editableAppearance(current));
  const [copyLanguage, setCopyLanguage] = useState<Language>(language);
  const [device, setDevice] = useState<"phone" | "computer">("phone");
  const [photo, setPhoto] = useState<File | null>(null);
  const [localCover, setLocalCover] = useState<string>();
  const [busy, setBusy] = useState<"save" | "reload" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formId = useId();
  const hasPhoto = Boolean(photo || saved.imageVersion);
  const dirty = (draft.imageMode === "upload" && Boolean(photo)) || !equal(draft, editableAppearance(saved));
  const cover =
    localCover ?? memberCoverSource({ imageMode: "upload", imageVersion: saved.imageVersion }, workspace.actor.owner);
  const previewText: Text = (de, en) => (copyLanguage === "de" ? de : en);
  const order = availableSections(draft.home, workspace.capabilities.coachStudio);

  useEffect(() => {
    if (!photo) {
      setLocalCover(undefined);
      return;
    }
    const url = URL.createObjectURL(photo);
    setLocalCover(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (current.revision === saved.revision || dirty || busy) return;
    setSaved(current);
    setDraft(editableAppearance(current));
  }, [busy, current, dirty, saved.revision]);

  useEffect(() => {
    setCopyLanguage(language);
  }, [language]);

  useEffect(() => {
    if (!confirmed) return;
    const timer = window.setTimeout(() => setConfirmed(false), CONFIRMED);
    return () => window.clearTimeout(timer);
  }, [confirmed]);

  useEffect(() => {
    if (!dirty) return;
    function keepDraft(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", keepDraft);
    return () => window.removeEventListener("beforeunload", keepDraft);
  }, [dirty]);

  function change<K extends keyof ClubAppearanceInput>(key: K, value: ClubAppearanceInput[K]) {
    setDraft(previous => ({ ...previous, [key]: value }));
    setConfirmed(false);
    setFeedback(previous => (previous?.conflict ? previous : null));
  }

  function moveSection(index: number, offset: -1 | 1, button: HTMLButtonElement) {
    const from = order[index];
    const to = order[index + offset];
    if (!from || !to) return;
    change(
      "home",
      draft.home.map(block => (block.id === from.id ? to : block.id === to.id ? from : block)),
    );
    requestAnimationFrame(() => {
      if (!button.disabled) button.focus();
      else button.closest("li")?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    });
  }

  function selectPhoto(file?: File) {
    if (!file) return;
    if (!photoTypes.has(file.type) || file.size > 3 * 1024 * 1024 || file.size === 0) {
      setFeedback({
        message: ["Nimm ein JPEG, PNG, WebP oder AVIF bis 3 MB.", "Use a JPEG, PNG, WebP or AVIF of up to 3 MB."],
      });
      return;
    }
    setPhoto(file);
    change("imageMode", "upload");
  }

  function resetTo(appearance: ClubAppearance) {
    setSaved(appearance);
    setDraft(editableAppearance(appearance));
    setPhoto(null);
    setFeedback(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !dirty || !workspace.capabilities.design || (draft.imageMode === "upload" && !hasPhoto)) return;
    setBusy("save");
    setFeedback(null);
    try {
      const { appearance } = await saveAppearance(
        draft,
        draft.imageMode === "upload" ? photo : null,
        workspace.actor.owner,
      );
      if (!appearance) throw new ClubRequestError(502);
      resetTo(appearance);
      onSaved(appearance);
      setConfirmed(true);
    } catch (error) {
      if (error instanceof ClubRequestError && error.status === 409) {
        setFeedback({
          conflict: true,
          message: [
            "Jemand anderes hat die Darstellung inzwischen geändert. Lade den aktuellen Stand, um weiterzumachen.",
            "Somebody else has changed the appearance. Load the latest version to go on.",
          ],
        });
      } else if (error instanceof ClubRequestError && [400, 413].includes(error.status) && photo) {
        setFeedback({
          message: [
            "Das Foto ließ sich nicht speichern. Nimm ein anderes bis 3 MB.",
            "The photo could not be saved. Use a different one of up to 3 MB.",
          ],
        });
      } else {
        setFeedback({ message: requestProblem(error) });
      }
    } finally {
      setBusy(null);
    }
  }

  async function reload() {
    if (busy) return;
    setBusy("reload");
    try {
      const result = await clubRequest<{ workspace: ClubWorkspace }>("/workspace?mode=manage", workspace.actor.owner);
      const appearance = result.workspace.appearance ?? DEFAULT_CLUB_APPEARANCE;
      resetTo(appearance);
      onSaved(appearance);
    } catch (error) {
      setFeedback({ conflict: true, message: requestProblem(error) });
    } finally {
      setBusy(null);
    }
  }

  if (!workspace.capabilities.design) return null;
  const copy = (field: "title" | "subtitle", value: string) =>
    change("copy", { ...draft.copy, [copyLanguage]: { ...draft.copy[copyLanguage], [field]: value } });
  return (
    <AdminScreen title={t("Das sehen die Mitglieder zuerst", "What members see first")}>
      <form className={styles.form} onSubmit={submit}>
        <aside className={styles.preview} aria-label={t("Vorschau der Startseite", "Preview of the start page")}>
          <Preview
            draft={draft}
            cover={cover}
            workspace={workspace}
            now={now}
            logo={logo}
            language={copyLanguage}
            t={previewText}
            phone={device === "phone"}
          />
          <Segments
            label={t("Vorschau auf", "Preview on")}
            value={device}
            options={[
              { value: "phone", label: t("Handy", "Phone") },
              { value: "computer", label: t("Computer", "Computer") },
            ]}
            onChange={setDevice}
          />
        </aside>

        <div className={styles.settings}>
          <section className={base.section}>
            <h2>{t("Vereinsfarbe", "Club colour")}</h2>
            <fieldset className={styles.choices} aria-label={t("Vereinsfarbe", "Club colour")} disabled={Boolean(busy)}>
              {CLUB_THEMES.map(theme => (
                <Choice
                  key={theme}
                  name={formId + "-theme"}
                  value={theme}
                  checked={draft.theme === theme}
                  onChange={() => change("theme", theme)}
                  label={t(...themeLabels[theme])}
                >
                  <span
                    className={styles.swatch + " club-tokens"}
                    data-scheme="light"
                    style={memberThemeStyle(theme)}
                    aria-hidden="true"
                  >
                    18:30
                    <i />
                  </span>
                </Choice>
              ))}
            </fieldset>
          </section>

          <section className={base.section}>
            <h2>{t("Hinter dem Plakat", "Behind the poster")}</h2>
            <fieldset
              className={styles.choices}
              aria-label={t("Hinter dem Plakat", "Behind the poster")}
              disabled={Boolean(busy)}
            >
              {imageChoices.map(({ mode, label }) => (
                <Choice
                  key={mode}
                  name={formId + "-image"}
                  value={mode}
                  checked={draft.imageMode === mode}
                  onChange={() => {
                    change("imageMode", mode);
                    if (mode === "upload" && !hasPhoto) fileInput.current?.click();
                  }}
                  label={t(label[0], label[1])}
                >
                  <span
                    className={"club-member-stage club-tokens " + styles.backdrop}
                    data-scheme="light"
                    style={memberThemeStyle(draft.theme)}
                    aria-hidden="true"
                  >
                    {mode === "upload" && !cover ? (
                      <Upload size={20} strokeWidth={1.75} />
                    ) : (
                      <StageCover cover={{ image: mode === "upload" ? cover : undefined, lines: mode === "default" }} />
                    )}
                  </span>
                </Choice>
              ))}
            </fieldset>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              hidden
              onChange={event => {
                selectPhoto(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            {draft.imageMode === "upload" && (
              <div className={styles.upload}>
                <Action icon={Upload} disabled={Boolean(busy)} onClick={() => fileInput.current?.click()}>
                  {hasPhoto ? t("Anderes Foto", "Another photo") : t("Foto auswählen", "Choose a photo")}
                </Action>
                <p className="club-member-muted">
                  {t(
                    "Es wird in der Vereinsfarbe gedruckt, damit die Schrift darauf immer lesbar bleibt. JPEG, PNG, WebP oder AVIF bis 3 MB.",
                    "It is printed in the club colour, so the letters on it always stay readable. JPEG, PNG, WebP or AVIF of up to 3 MB.",
                  )}
                </p>
              </div>
            )}
          </section>

          <section className={base.section}>
            <h2>{t("Darunter", "Below it")}</h2>
            <ol className={styles.order} aria-label={t("Reihenfolge der Abschnitte", "Order of the sections")}>
              {order.map(({ id, enabled }, index) => {
                const name = t(...sections[id]);
                return (
                  <li key={id} data-off={!enabled || undefined}>
                    <label className={styles.show}>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={enabled}
                        disabled={Boolean(busy)}
                        onChange={event =>
                          change(
                            "home",
                            draft.home.map(block =>
                              block.id === id ? { ...block, enabled: event.target.checked } : block,
                            ),
                          )
                        }
                      />
                      <span>{name}</span>
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(busy) || index === 0}
                      title={t("Nach oben", "Move up")}
                      aria-label={t(`„${name}“ nach oben`, `Move “${name}” up`)}
                      onClick={event => moveSection(index, -1, event.currentTarget)}
                    >
                      <ArrowUp size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busy) || index === order.length - 1}
                      title={t("Nach unten", "Move down")}
                      aria-label={t(`„${name}“ nach unten`, `Move “${name}” down`)}
                      onClick={event => moveSection(index, 1, event.currentTarget)}
                    >
                      <ArrowDown size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className={styles.layout}>
              <h3 id={formId + "-layout"}>{t("Auf großen Bildschirmen", "On large screens")}</h3>
              <Segments
                label={t("Auf großen Bildschirmen", "On large screens")}
                value={draft.layout}
                options={CLUB_LAYOUTS.map(layout => ({ value: layout, label: t(...layoutLabels[layout]) }))}
                onChange={layout => {
                  if (busy) return;
                  change("layout", layout);
                  setDevice("computer");
                }}
              />
            </div>
          </section>

          <section className={base.section}>
            <div className={base.sectionHead}>
              <h2>{t("Begrüßung", "Welcome")}</h2>
              <Segments
                label={t("Sprache der Begrüßung", "Language of the welcome")}
                value={copyLanguage}
                options={[
                  { value: "de", label: "Deutsch" },
                  { value: "en", label: "English" },
                ]}
                onChange={setCopyLanguage}
              />
            </div>
            <fieldset className={base.formGrid} disabled={Boolean(busy)} lang={copyLanguage}>
              <Field
                label={t("Anrede", "Greeting")}
                hint={t(
                  "{name} wird zum Vornamen. Am Handy steht die Anrede an Tagen ohne Termin.",
                  "{name} becomes the first name. Phones show the greeting on days without an entry.",
                )}
                wide
              >
                <input
                  maxLength={100}
                  value={draft.copy[copyLanguage].title}
                  placeholder={previewText("Hallo, {name}.", "Hi, {name}.")}
                  onChange={event => copy("title", event.target.value)}
                />
              </Field>
              <Field label={t("Ein Satz an alle", "A sentence to everybody")} wide>
                <textarea
                  maxLength={200}
                  rows={2}
                  value={draft.copy[copyLanguage].subtitle}
                  onChange={event => copy("subtitle", event.target.value)}
                />
              </Field>
            </fieldset>
          </section>
        </div>

        <div className={styles.foot} data-open={dirty || confirmed || Boolean(feedback) || undefined}>
          {feedback && (
            <Notice error message={t(...feedback.message)}>
              {feedback.conflict && (
                <Action disabled={Boolean(busy)} onClick={() => void reload()}>
                  {t("Aktuellen Stand laden", "Load the latest version")}
                </Action>
              )}
            </Notice>
          )}
          <div>
            <Action
              tone="quiet"
              disabled={!dirty || Boolean(busy)}
              onClick={() => {
                resetTo(saved);
              }}
            >
              {t("Verwerfen", "Discard")}
            </Action>
            <Action
              tone="primary"
              type="submit"
              icon={confirmed ? Check : undefined}
              busy={busy === "save"}
              disabled={!dirty || Boolean(busy) || feedback?.conflict || (draft.imageMode === "upload" && !hasPhoto)}
            >
              {confirmed ? t("Gespeichert", "Saved") : t("Speichern", "Save")}
            </Action>
          </div>
          <p className="club-member-sr" role="status">
            {confirmed ? t("Gespeichert. Die Mitglieder sehen es ab jetzt.", "Saved. Members see it from now on.") : ""}
          </p>
        </div>
      </form>
    </AdminScreen>
  );
}
