"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Mail, Smartphone } from "lucide-react";
import type { BusinessSettings } from "@/lib/business/settings";
import { useAdminLanguage } from "../admin-language";
import { StateLine } from "../admin-kit";
import { Button, IconButton, api, errorMessage } from "../admin-ui";
import { Area, AreaHead, Segments, UndoHint, useMedia, useUndo } from "../area/area";
import { SaveBar } from "../area/setting-parts";
import { useSiteContent } from "../area/site-context";
import { PaperFields, type GroupId } from "./fields";
import { Letter, type LetterView, type LetterWidth } from "./letter";
import { MiniSheet } from "./mini-sheet";
import { Paper } from "./paper";
import {
  changedParts,
  missingSender,
  sheetKinds,
  sheetNames,
  type LetterKind,
  type Place,
  type SheetKind,
} from "./sheets";
import styles from "./papers.module.css";

const API = "/api/admin/business-documents";
/** Fields beside the sheet above this width, below it otherwise. */
const STACKED = "(max-width: 940px)";
const homes: Record<Place, GroupId> = {
  logo: "look",
  brand: "look",
  accent: "look",
  sender: "sender",
  iban: "sender",
  closing: "end",
  footer: "end",
  subject: "text",
  message: "text",
};
type Drawn = { from: BusinessSettings; bytes?: Uint8Array; letter?: LetterView };
const input = ({ revision, ...settings }: BusinessSettings) => settings;

/**
 * Letterhead and automatic messages. The sheet itself is the main thing: it lies large on the table, a click on one of
 * its parts leads to the field, and every change shows on it.
 */
export function BusinessStudio({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const { t } = useAdminLanguage();
  const site = useSiteContent()?.content.config;
  const stacked = useMedia(STACKED);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [saved, setSaved] = useState<BusinessSettings | null>(null);
  const [sheet, setSheet] = useState<SheetKind>("document");
  const [drawn, setDrawn] = useState<Partial<Record<SheetKind, Drawn>>>({});
  const [width, setWidth] = useState<LetterWidth>();
  // Groups somebody opened or closed; beside a document others stand open than beside a message.
  const [folds, setFolds] = useState<Partial<Record<`${"document" | "letter"}-${GroupId}`, boolean>>>({});
  const [active, setActive] = useState<string | null>(null);
  const [failure, setFailure] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState<"idle" | "busy" | "done">("idle");
  const [saveError, setSaveError] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  const [over, setOver] = useState(false);
  const { entry: hint, show, close } = useUndo();
  const fields = useRef<HTMLDivElement>(null);
  const asked = useRef(0);

  const parts = settings && saved ? changedParts(settings, saved) : [];
  const dirty = parts.length > 0;
  const load = useCallback(
    () =>
      api<{ settings: BusinessSettings }>(API).then(
        result => {
          setSettings(result.settings);
          setSaved(result.settings);
          setFailure("");
        },
        reason => setFailure(errorMessage(reason, t)),
      ),
    [t],
  );
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once; another language must not discard changes
  }, []);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  /** The sheet as the server makes it: the PDF itself, or the finished message. */
  const draw = useCallback(async (kind: SheetKind, from: BusinessSettings, signal?: AbortSignal) => {
    asked.current = Date.now();
    const response = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        kind === "document"
          ? { action: "pdf", settings: input(from) }
          : { action: "email", settings: input(from), emailKind: kind },
      ),
      signal,
    });
    if (!response.ok) {
      const answer = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(answer?.error || "Die Vorschau konnte nicht erstellt werden.");
    }
    const result: Drawn =
      kind === "document"
        ? { from, bytes: new Uint8Array(await response.arrayBuffer()) }
        : { from, letter: (await response.json()) as LetterView };
    if (!signal?.aborted) setDrawn(current => ({ ...current, [kind]: result }));
  }, []);
  const current = drawn[sheet];
  const fresh = Boolean(settings) && current?.from === settings;
  useEffect(() => {
    if (!settings || fresh) return;
    const abort = new AbortController();
    // The server draws sixty sheets a minute: a single change shows at once, steady typing once a second.
    const timer = setTimeout(
      () =>
        draw(sheet, settings, abort.signal).then(
          () => setProblem(""),
          reason => {
            if (!abort.signal.aborted) setProblem(errorMessage(reason, t));
          },
        ),
      Math.max(current ? 220 : 0, asked.current + 1050 - Date.now()),
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a finished drawing must not ask for the next one
  }, [settings, sheet, fresh, draw]);

  const colours = useMemo(() => {
    const theme = site?.theme;
    const own = theme && site.designVariant ? Object.values(theme.palettes?.[site.designVariant] ?? {}) : [];
    const all = [theme?.primary, theme?.accent, ...own]
      .filter((value): value is string => typeof value === "string" && /^#[\da-f]{6}$/i.test(value))
      .map(value => value.toLowerCase());
    return [...new Set(all)].slice(0, 6);
  }, [site]);

  const mode = sheet === "document" ? "document" : "letter";
  // Beside the sheet its parts lie open; under it, on a phone, only the first one does.
  const first = mode === "document" ? "look" : "text";
  const isOpen = (group: GroupId) =>
    folds[`${mode}-${group}`] ??
    (group === first || (mode === "document" && !stacked && group !== "details" && group !== "invoices"));
  const fold = (group: GroupId, open: boolean) => setFolds(now => ({ ...now, [`${mode}-${group}`]: open }));
  function go(place: Place) {
    fold(place === "footer" && mode === "letter" ? "details" : homes[place], true);
    // The group opens first; then its field can take the cursor.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const spot = fields.current?.querySelector<HTMLElement>(`[data-place="${place}"]`);
        const control = spot?.querySelector<HTMLElement>("input:not([type=color]), textarea, button");
        if (!spot || !control) return;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        spot.scrollIntoView({ block: stacked ? "center" : "nearest", behavior: calm ? "instant" : "smooth" });
        control.focus({ preventScroll: true });
        spot.dataset.reached = "";
        window.setTimeout(() => delete spot.dataset.reached, 1600);
      }),
    );
  }

  async function save() {
    if (!settings || !dirty || saving === "busy") return;
    const sent = settings;
    setSaving("busy");
    setSaveError("");
    try {
      const { settings: stored } = await api<{ settings: BusinessSettings }>(API, {
        method: "POST",
        body: JSON.stringify({ action: "save", settings: input(sent), baseRevision: sent.revision }),
      });
      setSaved(stored);
      // What was typed in the meantime stays, on top of the new version.
      setSettings(now => (now && now !== sent ? { ...now, revision: stored.revision } : stored));
      setSaving("done");
      window.setTimeout(() => {
        setSaving("idle");
        show(t("Gilt ab jetzt für neue Belege und E-Mails. Was schon verschickt ist, bleibt, wie es war."));
      }, 900);
    } catch (reason) {
      setSaving("idle");
      setSaveError(errorMessage(reason, t));
    }
  }
  async function takeLogo(file: File | undefined) {
    if (!file) return;
    setLogoBusy(true);
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Bitte ein Logo bis 2 MB wählen.");
      const response = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const answer = (await response.json()) as { logoDataUrl?: string; error?: string };
      const logoDataUrl = answer.logoDataUrl;
      if (!response.ok || !logoDataUrl) throw new Error(answer.error || "Das Logo konnte nicht geladen werden.");
      setSettings(now => now && { ...now, design: { ...now.design, logoDataUrl } });
    } catch (reason) {
      show(errorMessage(reason, t), undefined, true);
    } finally {
      setLogoBusy(false);
    }
  }
  function download() {
    const bytes = drawn.document?.bytes;
    if (!bytes) return;
    const address = URL.createObjectURL(new Blob([bytes.slice()], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = address;
    link.download = "gestaltung-vorschau.pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 10_000);
  }

  const missing = settings ? missingSender(settings.profile) : [];
  const letterWidth = width ?? (stacked ? "phone" : "mailbox");
  return (
    <Area className={styles.papers}>
      <AreaHead title={t("So sehen Ihre Belege und E-Mails aus.")}>
        {missing.length > 0 && (
          <p>
            {t("Im Absender fehlt noch: {fields}.", { fields: missing.map(([, label]) => t(label)).join(", ") })}{" "}
            <button type="button" onClick={() => go("sender")}>
              {t("Ergänzen")}
            </button>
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
      {!failure && (
        <div className={styles.desk}>
          <div
            className={styles.strip}
            role="tablist"
            aria-label={t("Blatt wählen")}
            aria-orientation={stacked ? "horizontal" : "vertical"}
          >
            {sheetKinds.map((kind, index) => (
              <button
                key={kind}
                type="button"
                role="tab"
                id={`paper-tab-${kind}`}
                aria-controls="paper-table"
                aria-selected={kind === sheet}
                tabIndex={kind === sheet ? 0 : -1}
                disabled={!settings}
                onClick={() => setSheet(kind)}
                onKeyDown={event => {
                  const step = /^Arrow(Down|Right)$/.test(event.key) ? 1 : /^Arrow(Up|Left)$/.test(event.key) ? -1 : 0;
                  if (!step) return;
                  event.preventDefault();
                  const next = sheetKinds[(index + step + sheetKinds.length) % sheetKinds.length];
                  setSheet(next);
                  document.getElementById(`paper-tab-${next}`)?.focus();
                }}
              >
                {settings ? <MiniSheet kind={kind} design={settings.design} /> : <span className={styles.blank} />}
                <span>{t(sheetNames[kind].short)}</span>
              </button>
            ))}
          </div>
          <section
            id="paper-table"
            className={styles.table}
            role="tabpanel"
            aria-labelledby={`paper-tab-${sheet}`}
            data-kind={mode}
            data-over={over || undefined}
            onDragOver={event => {
              if (![...event.dataTransfer.items].some(item => item.kind === "file")) return;
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
            }}
            onDrop={event => {
              event.preventDefault();
              setOver(false);
              void takeLogo([...event.dataTransfer.files].find(file => file.type.startsWith("image/")));
            }}
          >
            <div className={styles.corner}>
              {sheet === "document" ? (
                <IconButton label={t("Als PDF laden")} disabled={!drawn.document?.bytes} onClick={download}>
                  <Download size={18} strokeWidth={1.7} aria-hidden="true" />
                </IconButton>
              ) : (
                <Segments
                  label={t("Breite der E-Mail")}
                  value={letterWidth}
                  options={[
                    { value: "mailbox", label: t("Im Postfach"), icon: Mail, iconOnly: stacked },
                    { value: "phone", label: t("Am Handy"), icon: Smartphone, iconOnly: stacked },
                  ]}
                  onChange={setWidth}
                />
              )}
            </div>
            {sheet === "document" ? (
              <Paper
                bytes={drawn.document?.bytes ?? null}
                drawn={drawn.document?.from ?? null}
                active={active}
                onPick={go}
              />
            ) : (
              settings && (
                <Letter
                  key={sheet}
                  view={drawn[sheet as LetterKind]?.letter ?? null}
                  settings={settings}
                  width={letterWidth}
                  active={active}
                  onPick={go}
                />
              )
            )}
            <p className={styles.aside} role="status">
              {problem ||
                t(
                  sheet === "document"
                    ? "Beispiel mit Ihren Angaben. Wählen Sie eine Stelle auf dem Blatt, um sie zu ändern."
                    : "Beispiel, es wird nichts verschickt. Wählen Sie eine Stelle in der E-Mail, um sie zu ändern.",
                )}
            </p>
          </section>
          <div
            ref={fields}
            className={styles.column}
            onFocusCapture={event =>
              setActive(event.target.closest<HTMLElement>("[data-place]")?.dataset.place ?? null)
            }
            onBlurCapture={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setActive(null);
            }}
            onKeyDown={event => {
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
                event.preventDefault();
                void save();
              }
            }}
          >
            {settings ? (
              <PaperFields
                sheet={sheet}
                settings={settings}
                change={make => setSettings(now => now && make(now))}
                colours={colours}
                logoBusy={logoBusy}
                onLogo={file => void takeLogo(file)}
                isOpen={isOpen}
                onOpen={fold}
              />
            ) : (
              <span className="cms-skeleton" aria-hidden="true">
                <span style={{ width: "40%" }} />
                <span style={{ height: 40 }} />
                <span style={{ width: "30%" }} />
                <span style={{ height: 40 }} />
                <span style={{ width: "36%" }} />
                <span style={{ height: 40 }} />
              </span>
            )}
          </div>
        </div>
      )}
      <SaveBar
        shown={dirty || saving !== "idle"}
        where={parts.map(part => t(part)).join(", ")}
        busy={saving === "busy"}
        done={saving === "done"}
        error={saveError || undefined}
        onSave={() => void save()}
        onDiscard={() => {
          const before = settings;
          setSettings(saved);
          setSaveError("");
          if (before) show(t("Änderungen verworfen."), () => setSettings(before));
        }}
      />
      <div className={styles.undo} data-raised={dirty || saving !== "idle" || undefined}>
        <UndoHint entry={hint} onClose={close} />
      </div>
    </Area>
  );
}
