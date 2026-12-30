"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Copy, Palette, Trash2 } from "lucide-react";
import type { CampaignDraft, Design, NewsletterCommand, Workspace } from "@/lib/newsletter/model";
import type { MediaAsset } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { ApiError, Button, Modal, errorMessage } from "../admin-ui";
import { Area, AreaHead, MoreMenu, Segments } from "../area/area";
import { SidePanel } from "../area/side-panel";
import { countWord, spokenTime } from "../area/words";
import { MediaPicker, type MediaActions } from "../media-manager";
import { IssueLook } from "./issue-look";
import { IssuePhone } from "./issue-phone";
import { blockNames, gapsOf, newIssue, readersOf, signature, untouched, type Spot } from "./issues";
import { LetterPaper, type PaperFocus } from "./letter-paper";
import { ReadersChoice } from "./readers-choice";
import { SendPath, type PathStep, type Work } from "./send-path";
import styles from "./newsletter.module.css";

/** When a test was sent, and what stood in it. Known as long as this window is open. */
const tests = new Map<string, { signature: string; at: string }>();

/** Writing an issue: the letter in the middle, the same mail on a phone beside it, the way to the readers below. */
export function IssueEditor({
  data,
  draft,
  dirty,
  site,
  media,
  onUpload,
  onDraft,
  run,
  reload,
  say,
  onBack,
  onCopy,
  onRemove,
  onLast,
  onSetup,
  onReaders,
}: {
  data: Workspace;
  draft: CampaignDraft;
  /** Something in it is not on the server yet. */
  dirty: boolean;
  /** The colours of the website, for "Aussehen". */
  site: Design;
  media: MediaAsset[];
  onUpload?: MediaActions["onUpload"];
  /** Keeps the draft in this window; null when it is to be read as the server has it. */
  onDraft: (draft: CampaignDraft | null) => void;
  run: (command: NewsletterCommand) => Promise<Workspace>;
  reload: () => Promise<Workspace | null>;
  say: (text: string, action?: () => void, error?: boolean, label?: string) => void;
  onBack: () => void;
  onCopy: (draft: CampaignDraft) => void;
  onRemove: () => void;
  /** Begins with the words of the last issue, if there is one. */
  onLast?: () => void;
  onSetup: () => void;
  onReaders: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [view, setView] = useState<"write" | "read">("write");
  const [panel, setPanel] = useState<"look" | "readers" | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [focus, setFocus] = useState<PaperFocus | null>(null);
  const [asking, setAsking] = useState(false);
  const [work, setWork] = useState<Work | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmed, setConfirmed] = useState<{ groups: string; count: number } | null>(null);
  const subject = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLInputElement>(null);
  const now = useRef(draft);
  now.current = draft;

  const stored = data.campaigns.find(issue => issue.id === draft.id);
  const readers = readersOf(data.subscribers, draft.groupIds);
  const count = readers.length;
  const groups = [...draft.groupIds].sort().join(" ");
  const agreed = confirmed?.groups === groups && confirmed.count === count && count > 0;
  const gaps = gapsOf(draft, data.brand.origin).filter(gap => gap.needed);
  const fresh = untouched(draft);
  const last = tests.get(draft.id);
  const tested = last && last.signature === signature(draft) ? last : undefined;
  const change = (part: Partial<CampaignDraft>) => onDraft({ ...now.current, ...part });

  const jump = useCallback((spot: Spot) => {
    setView("write");
    // The letter may have been hidden behind the phone a moment ago.
    requestAnimationFrame(() => {
      const field = spot === "subject" ? subject.current : spot === "preview" ? preview.current : null;
      if (field) field.focus();
      else setFocus(current => ({ spot, id: (current?.id ?? 0) + 1 }));
    });
  }, []);
  useEffect(() => {
    if (untouched(now.current)) subject.current?.focus({ preventScroll: true });
  }, []);

  /** The issue as the server has it, saved first if something is new; null when that did not work. */
  async function onServer(): Promise<CampaignDraft | null> {
    const sent = now.current;
    if (!dirty) return sent;
    if (!sent.subject.trim()) {
      jump("subject");
      say(t("Geben Sie der Ausgabe einen Betreff."), undefined, true);
      return null;
    }
    try {
      const next = await run({ action: "campaign", campaign: sent });
      const revision = next.campaigns.find(issue => issue.id === sent.id)?.revision ?? sent.revision;
      // Words typed in the meantime stay, on top of the new version, and so does a space somebody writes on after.
      const written = now.current;
      const same = signature(written) === signature(sent) && written.subject === written.subject.trim();
      onDraft(same ? null : { ...written, revision });
      return { ...sent, revision };
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      const latest = await reload();
      const other = latest?.campaigns.find(issue => issue.id === sent.id);
      if (!latest || other?.revision === sent.revision) throw error;
      if (other && other.status !== "draft")
        say(
          t("Diese Ausgabe ist inzwischen verschickt."),
          () => {
            onDraft(null);
            onCopy(now.current);
          },
          true,
          t("Meine Fassung als neue Ausgabe behalten"),
        );
      else {
        const groupIds = now.current.groupIds.filter(id => latest.groups.some(group => group.id === id));
        onDraft({ ...now.current, groupIds, revision: other?.revision ?? 0 });
        say(
          t("Diese Ausgabe wurde inzwischen in einem anderen Fenster geändert."),
          () => void steps.current("save"),
          true,
          t("Meine Fassung sichern"),
        );
      }
      return null;
    }
  }
  async function doing(kind: Work, action: (issue: CampaignDraft) => Promise<unknown> | void) {
    if (work) return;
    setWork(kind);
    try {
      const issue = await onServer();
      if (issue) await action(issue);
    } catch (error) {
      say(errorMessage(error, t), undefined, true);
    } finally {
      setWork(null);
    }
  }
  function step(kind: Work) {
    if (kind === "save")
      return doing("save", () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 1600);
      });
    if (kind === "readers") return setPanel("readers");
    if (gaps.length) return jump(gaps[0].spot);
    if (!data.mailReady || (kind === "send" && !data.settings.enabled)) return onSetup();
    if (kind === "send") return agreed ? setAsking(true) : setPanel("readers");
    return doing("test", async issue => {
      await run({ action: "test", id: issue.id, revision: issue.revision });
      tests.set(issue.id, { signature: signature(issue), at: new Date().toISOString() });
      say(t("Der Test ist unterwegs an {email}.", { email: data.brand.email }));
    });
  }
  const steps = useRef(step);
  steps.current = step;
  const unsaved = useRef(dirty);
  unsaved.current = dirty;

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "s" || !(event.metaKey || event.ctrlKey) || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (unsaved.current) void steps.current("save");
    };
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  }, []);
  async function send() {
    setWork("send");
    try {
      const issue = await onServer();
      if (!issue) return;
      // What happens next, also when the sending did not start, stands on the page of the released issue.
      await run({ action: "queue", id: issue.id, revision: issue.revision, confirmedCount: count });
    } catch (error) {
      setConfirmed(null);
      say(errorMessage(error, t), undefined, true);
      void reload();
    } finally {
      setAsking(false);
      setWork(null);
    }
  }

  const people = (number: number) =>
    number === 1 ? t("einen Menschen") : t("{count} Menschen", { count: countWord(number, language).toLowerCase() });
  const to = draft.groupIds.length
    ? data.groups
        .filter(group => draft.groupIds.includes(group.id))
        .map(group => group.name)
        .join(", ")
    : t("Alle, die mitlesen");
  const path: PathStep[] = [
    {
      id: "test",
      label: t("Test an mich"),
      short: t("Test"),
      note: tested
        ? t("Gesendet {time}", { time: spokenTime(tested.at, language) })
        : gaps.length
          ? t("Es fehlt noch etwas")
          : !data.mailReady
            ? t("Erst den Versand einrichten")
            : last
              ? t("Seitdem geändert")
              : t("an {email}", { email: data.brand.email }),
      done: Boolean(tested),
    },
    {
      id: "readers",
      label: t("Empfänger ansehen"),
      short: t("Empfänger"),
      note: agreed
        ? t("Angesehen und bestätigt")
        : count === 0
          ? t("Noch niemand")
          : count === 1
            ? t("Eine Adresse")
            : t("{count} Adressen", { count: countWord(count, language) }),
      done: agreed,
    },
    {
      id: "send",
      label: t("Senden"),
      short: t("Senden"),
      note: !data.settings.enabled
        ? t("Newsletter ist aus")
        : agreed
          ? t("an {people}", { people: people(count) })
          : t("Danach"),
      done: false,
    },
  ];

  return (
    <Area wide className={styles.editor}>
      <div className={styles.bar}>
        <button type="button" className={styles.back} onClick={onBack}>
          <ChevronLeft size={18} strokeWidth={1.9} aria-hidden="true" />
          {t("Alle Ausgaben")}
        </button>
        <div>
          <Button variant="quiet" aria-expanded={panel === "look"} onClick={() => setPanel("look")}>
            <Palette size={17} strokeWidth={1.7} aria-hidden="true" />
            {t("Aussehen")}
          </Button>
          <MoreMenu
            label={t("Mehr zu dieser Ausgabe")}
            items={[
              { label: t("Als neue Ausgabe kopieren"), icon: Copy, onSelect: () => onCopy(draft) },
              { label: t("Entwurf löschen"), icon: Trash2, danger: true, separated: true, onSelect: onRemove },
            ]}
          />
        </div>
      </div>
      <AreaHead
        title={
          count
            ? t("Diese Ausgabe geht an {people}.", { people: people(count) })
            : t("Diese Ausgabe hat noch keine Leser.")
        }
      >
        {fresh ? (
          onLast && (
            <p>
              {t("Noch steht nichts darin.")}{" "}
              <button type="button" onClick={onLast}>
                {t("Mit der letzten Ausgabe beginnen")}
              </button>
            </p>
          )
        ) : gaps.length > 0 ? (
          <p className={styles.said}>
            {gaps.slice(0, 3).map((gap, index) => (
              <button key={gap.spot + index} type="button" onClick={() => jump(gap.spot)}>
                {t(gap.text)}
              </button>
            ))}
          </p>
        ) : (
          stored && <p>{t("Zuletzt gesichert {time}.", { time: spokenTime(stored.updatedAt, language) })}</p>
        )}
      </AreaHead>
      <Segments
        className={styles.switch}
        label={t("Ansicht")}
        value={view}
        options={[
          { value: "write", label: t("Schreiben") },
          { value: "read", label: t("Ansehen") },
        ]}
        onChange={setView}
      />
      <div className={styles.work} data-view={view}>
        <div className={styles.writing} data-help="newsletter-editor">
          <div className={styles.compose}>
            <div>
              {/* The same German word names a switch that is on. */}
              <span>{language === "en" ? "To" : t("An")}</span>
              <button type="button" onClick={() => setPanel("readers")}>
                {to}
              </button>
            </div>
            <label>
              <span>{t("Betreff")}</span>
              <input
                ref={subject}
                className={styles.subject}
                value={draft.subject}
                maxLength={150}
                placeholder={t("Worum geht es?")}
                onChange={event => change({ subject: event.target.value })}
              />
            </label>
            <label>
              <span>{t("Vorschau")}</span>
              <input
                ref={preview}
                value={draft.preview}
                maxLength={175}
                placeholder={t("Steht im Postfach hinter dem Betreff")}
                onChange={event => change({ preview: event.target.value })}
              />
            </label>
          </div>
          <LetterPaper
            draft={draft}
            brand={data.brand}
            focus={focus}
            onChange={onDraft}
            onChoosePicture={setPicking}
            onRemoved={(block, index) =>
              say(t("{0} entfernt.", { 0: t(blockNames[block.type]) }), () => {
                const blocks = [...now.current.blocks];
                blocks.splice(index, 0, block);
                change({ blocks });
              })
            }
          />
        </div>
        <aside className={styles.side} aria-label={t("Die Mail am Handy")}>
          <IssuePhone draft={draft} brand={data.brand} onPick={jump} />
        </aside>
      </div>
      <SendPath
        steps={path}
        dirty={dirty}
        saved={saved}
        work={work}
        onStep={id => void step(id)}
        onSave={() => void step("save")}
        onDiscard={() => {
          const before = now.current;
          // An issue the server has never seen begins again as an empty sheet at the same address.
          onDraft(stored ? null : { ...newIssue(site), id: draft.id });
          say(t("Verworfen."), () => onDraft(before));
        }}
      />
      {panel === "look" && (
        <IssueLook
          design={draft.design}
          site={site}
          onChange={design => change({ design })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "readers" && (
        <SidePanel title={t("Wer diese Ausgabe bekommt")} onClose={() => setPanel(null)}>
          <ReadersChoice
            data={data}
            draft={draft}
            busy={work === "readers"}
            onChange={change}
            onConfirm={() =>
              void doing("readers", () => {
                setConfirmed({ groups, count });
                setPanel(null);
              })
            }
            onReaders={onReaders}
          />
        </SidePanel>
      )}
      {picking && (
        <MediaPicker
          media={media.filter(asset => !/\.svg(\?|$)/i.test(asset.url))}
          onUpload={onUpload ?? (() => Promise.reject(new Error(t("Hochladen geht im Bereich „Medien“."))))}
          motifs={false}
          onSelect={asset => {
            change({
              blocks: now.current.blocks.map(block =>
                block.id === picking && block.type === "image"
                  ? { ...block, src: asset.url, alt: asset.alt || block.alt }
                  : block,
              ),
            });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
      {asking && (
        <Modal
          title={count === 1 ? t("An eine Adresse senden?") : t("An {count} Adressen senden?", { count })}
          busy={work === "send"}
          onClose={() => setAsking(false)}
          footer={
            <>
              <Button disabled={work === "send"} onClick={() => setAsking(false)}>
                {t("Noch nicht")}
              </Button>
              <Button variant="live" busy={work === "send"} onClick={() => void send()}>
                {t("Jetzt senden")}
              </Button>
            </>
          }
        >
          <p>
            {t("„{subject}“ geht sofort hinaus. Was verschickt ist, lässt sich nicht zurückholen.", {
              subject: draft.subject.trim(),
            })}
          </p>
          {!tested && <p>{t("Einen Test dieser Fassung haben Sie sich noch nicht geschickt.")}</p>}
        </Modal>
      )}
    </Area>
  );
}
