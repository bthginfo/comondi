"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Field, Input, Modal, Notice, Textarea, api, errorMessage } from "../admin-ui";
import { validateDeck } from "@/lib/presentations/validate";
import { pptxTitle } from "@/lib/presentations/pptx-title";
import { parseDeck } from "@/lib/presentation-studio/deck-format.mjs";
import { DECK_DESIGNS, type DeckLook } from "@/lib/presentations/looks";
import { startDeckOf } from "@/lib/presentations/start-decks";
import type { AiConnection, PresentationView } from "@/lib/presentations/model";
import { OfflineStudioLink } from "./ai-guide";
import { usePresentationText } from "./i18n";
import { DeckChoice, LookChoice, type DeckId, type StartLooks } from "./start-slides";
import { lookOf, type SlideLook } from "./slide-look";
import styles from "./presentations.module.css";

export type CreateSource = "start" | "blank" | "script" | "pptx" | "ai";
export type CreateRequest = { source: CreateSource };
type GuideParts = { brand: string; short: string; layouts: string[]; icons: string[] };

/**
 * The guide for any AI ("Im Studio": copy, paste into the AI, paste the answer): brand, format, allowed layouts and icons,
 * then what it is about in the person's own words. Title, language and length come from the AI's answer (head block).
 */
export function aiPrompt(parts: GuideParts, brief: { text: string; lang: "de" | "en" }) {
  const de = brief.lang === "de";
  const text = brief.text.trim() || "…";
  return (
    [
      de
        ? `Du erstellst eine Präsentation für ${parts.brand} im Format des Präsentations-Studios. Antworte ausschließlich mit dem Folienskript in einem einzigen Codeblock, ohne Text davor oder danach. Farben, Schriften und Logo setzt das Studio automatisch aus dem Design der Website: keine Farben, Schriftarten, Bildadressen oder HTML angeben.`
        : `You write a presentation for ${parts.brand} in the format of the Presentation Studio. Answer only with the deck script in one single code block, without text before or after it. The studio applies colours, fonts and logo from the website's design: no colours, fonts, image addresses or HTML.`,
      parts.short.trim(),
      (de ? "Erlaubte Layouts: " : "Allowed layouts: ") + parts.layouts.join(", "),
      (de ? "Symbole für icon: " : "Icons for icon: ") + parts.icons.join(", "),
      de
        ? `## Worum es geht\n\n${text}\n\nDer Kopfblock nennt einen passenden Titel (title:) und die Sprache (lang: de oder en – die Sprache meines Textes, wenn ich keine andere nenne). Die Zahl der Folien richtet sich nach Inhalt und Dauer, wenn ich keine nenne. Jede Folie bekommt Sprechernotizen (notes). Headlines sind ganze Sätze.`
        : `## What it is about\n\n${text}\n\nThe head block names a fitting title (title:) and the language (lang: en or de – the language of my text unless I name another). The number of slides follows content and length unless I name one. Every slide gets speaker notes (notes). Headlines are full sentences.`,
    ].join("\n\n") + "\n"
  );
}

/** Deck script and embedded pictures of an offline file from the studio (downloaded, edited elsewhere, brought back). */
export function readOfflineFile(html: string): { script: string; assets: Record<string, string> } | null {
  const deck = /<script type="text\/x-deck" id="deck-script">\n?([\s\S]*?)<\/script>/.exec(html);
  if (!deck) return null;
  const script = deck[1].replace(/<\\(\/script|!--)/gi, "<$1");
  let assets: Record<string, string> = {};
  const data = /<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/.exec(html);
  try {
    const parsed = JSON.parse(data?.[1] ?? "{}");
    if (parsed && typeof parsed.assets === "object")
      assets = Object.fromEntries(
        Object.entries(parsed.assets as Record<string, unknown>).filter(
          ([name, value]) =>
            /^[A-Za-z0-9_-]{1,40}$/.test(name) && typeof value === "string" && /^data:(image|video)\//.test(value),
        ) as [string, string][],
      );
  } catch {
    assets = {};
  }
  return { script, assets };
}

/** The look a script names in its head block; without one it is the brand's stage, dark. */
function ownLook(script = ""): DeckLook {
  const { meta } = parseDeck(script);
  const design = DECK_DESIGNS.find(name => name === meta.design) ?? "classic";
  const palette = typeof meta.palette === "string" ? meta.palette : undefined;
  return { design, palette, mode: meta.mode === "light" ? "light" : "dark" };
}

/** Date in the name of a presentation without a title of its own. */
const today = (locale: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date());

export function CreateDialog({
  request,
  websiteLanguage,
  look,
  looks,
  ai,
  onOpenAgents,
  onClose,
  onCreated,
}: {
  request: CreateRequest;
  websiteLanguage: "de" | "en";
  /** Colours, typeface and name of the website, for the slides to choose from. */
  look: SlideLook;
  /** Palettes and the website's own start deck, once the overview has loaded. */
  looks?: StartLooks;
  ai?: AiConnection;
  onOpenAgents?: () => void;
  onClose: () => void;
  onCreated: (id: string, options: { importFile?: File }) => void;
}) {
  const { t, locale, language } = usePresentationText();
  const [source, setSource] = useState<CreateSource>(request.source);
  const [picked, setDeck] = useState<DeckId | null>(null);
  // null: nobody chose, so the deck keeps the look it is made for.
  const [chosen, setChosen] = useState<DeckLook | null>(null);
  const [title, setTitle] = useState("");
  const [touched, setTouched] = useState(false);
  const [lang, setLang] = useState<"de" | "en">(websiteLanguage);
  // The website's own start deck comes first (also when the overview loads after the dialog opened); it speaks one language.
  const own = lang === websiteLanguage ? looks?.own : null;
  const deck: DeckId = picked && (picked !== "own" || own) ? picked : own ? "own" : "project";
  const [script, setScript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState("");
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState("");
  const [guide, setGuide] = useState<GuideParts | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedExample, setCopiedExample] = useState(-1);
  // The guide speaks the person's language; the presentation takes the language of the brief (head block of the answer).
  const promptLang: "de" | "en" = language === "en" ? "en" : "de";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const checked = useMemo(
    () => ((source === "script" || source === "ai") && script.trim() ? validateDeck(script) : null),
    [script, source],
  );

  useEffect(() => {
    if (touched) return;
    if ((source === "script" || source === "ai") && checked?.title) setTitle(checked.title);
    else if (source === "pptx" && file) setTitle(fileTitle || file.name.replace(/\.pptx$/i, ""));
    else if (source === "ai" && topic.trim()) setTitle(topic.trim().split("\n")[0].slice(0, 120));
    else if (source === "start")
      setTitle(deck === "own" ? (own?.title ?? "") : startDeckOf(deck, lang, look.site, "", looks?.address).title);
    else setTitle(`${t("Präsentation")} ${today(locale)}`);
  }, [source, deck, lang, looks, checked?.title, file, fileTitle, topic, touched]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (source !== "ai" || guide) return;
    api<GuideParts>(`/api/admin/presentations/guide?lang=${promptLang}`)
      .then(setGuide)
      .catch(problem => setError(errorMessage(problem, t)));
  }, [source, promptLang, guide, t]);

  const begins: DeckLook = chosen ??
    (deck === "own" && source === "start" ? ownLook(own?.script) : looks?.look) ?? {
      design: "canvas",
      mode: "light",
    };
  const drawn = useMemo(() => lookOf(look, begins, looks?.all ?? []), [look, looks, JSON.stringify(begins)]); // eslint-disable-line react-hooks/exhaustive-deps

  const prompt = guide ? aiPrompt(guide, { text: topic, lang: promptLang }) : "";
  const site = ai?.site || "Website";
  const examples = [
    t("Erstelle im CMS von {site} eine Präsentation über unser Angebot für Neukunden, etwa 15 Minuten.", { site }),
    t("Erstelle im CMS von {site} aus der angehängten PowerPoint eine Präsentation.", { site }),
    t("Überarbeite im CMS von {site} die Präsentation „…“: kürzere Headlines, am Ende die nächsten Schritte.", {
      site,
    }),
  ];
  async function copyExample(index: number, words: Element | null) {
    try {
      await navigator.clipboard.writeText(examples[index]);
      setCopiedExample(index);
      window.setTimeout(() => setCopiedExample(-1), 2500);
    } catch {
      // The clipboard is out of reach: the marked text is one shortcut away.
      if (words) window.getSelection()?.selectAllChildren(words);
    }
  }
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      promptRef.current?.select();
    }
  }
  async function readFile(input: File | undefined) {
    if (!input) return;
    // A PowerPoint names the presentation: title of its first slide or document title, else the file name (until the title is edited).
    if (source === "pptx") {
      setFile(input);
      setFileTitle("");
      if (!touched) setTitle(input.name.replace(/\.pptx$/i, ""));
      setFileTitle(await pptxTitle(input));
      return;
    }
    if (/\.html?$/i.test(input.name)) {
      // An offline file of the studio: its deck script and the pictures it embeds come back into the CMS.
      if (input.size > 80_000_000) {
        setError(t("Die Datei ist zu groß."));
        return;
      }
      const offline = readOfflineFile(await input.text());
      if (!offline) {
        setError(t("In dieser Datei steht keine Präsentation des Studios."));
        return;
      }
      setScript(offline.script);
      setAssets(offline.assets);
      setError("");
      return;
    }
    if (input.size > 700_000) {
      setError(t("Die Datei ist zu groß für ein Folienskript."));
      return;
    }
    setScript(await input.text());
    setAssets({});
  }

  const ready =
    Boolean(title.trim()) &&
    (source === "start" ||
      source === "blank" ||
      (source === "pptx" && file) ||
      ((source === "script" || source === "ai") && checked?.ok));
  async function create() {
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        title: title.trim(),
        source: source === "pptx" ? "blank" : source,
        lang,
        ...(source === "start" ? { deck } : {}),
        ...((source === "start" || source === "blank") && chosen ? { look: chosen } : {}),
        ...(source === "script" || source === "ai" ? { script } : {}),
      };
      const { presentation } = await api<{ presentation: PresentationView }>("/api/admin/presentations", {
        method: "POST",
        body: JSON.stringify(body),
      });
      // Pictures of an imported offline file: uploaded one by one (each request stays small), only those the deck uses.
      const used = new Set([...script.matchAll(/asset:([A-Za-z0-9_-]{1,40})/g)].map(match => match[1]));
      for (const [name, data] of Object.entries(assets))
        if (used.has(name)) {
          await api("/api/admin/presentations/asset", {
            method: "POST",
            body: JSON.stringify({ id: presentation.id, name, data }),
          }).catch(problem => setError(errorMessage(problem, t)));
        }
      onCreated(presentation.id, source === "pptx" && file ? { importFile: file } : {});
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }

  const sources: [CreateSource, string, string][] = [
    ["start", t("Fertige Folien"), t("Zwölf Vorträge mit Beispielsätzen")],
    ["blank", t("Leer"), t("Nur die erste Folie")],
    ["pptx", t("PowerPoint"), t("Eine vorhandene Datei übernehmen")],
    ["script", t("Text oder Datei"), t("Folienskript oder Datei für unterwegs")],
    ["ai", t("Mit KI"), t("Beschreiben, worum es geht")],
  ];
  const named = source !== "script" && source !== "ai";
  return (
    <Modal
      title={t("Neue Präsentation")}
      onClose={onClose}
      wide
      busy={busy}
      dirty={Boolean(script || topic)}
      help="presentation-new-dialog"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("Abbrechen")}
          </Button>
          <Button
            variant="primary"
            busy={busy}
            disabled={!ready}
            data-help="presentation-create"
            onClick={() => void create()}
          >
            {source === "pptx" ? t("Übernehmen und öffnen") : t("Anlegen und öffnen")}
          </Button>
        </>
      }
    >
      <div className={styles.create}>
        <div
          className={styles.sources}
          role="radiogroup"
          aria-label={t("Womit möchten Sie beginnen?")}
          onKeyDown={event => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            if (!step) return;
            event.preventDefault();
            const at = sources.findIndex(([key]) => key === source);
            const next = (at + step + sources.length) % sources.length;
            setSource(sources[next][0]);
            setError("");
            event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
          }}
        >
          {sources.map(([key, label, note]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={source === key}
              tabIndex={source === key ? 0 : -1}
              data-source={key}
              onClick={() => {
                setSource(key);
                setError("");
              }}
            >
              <strong>{label}</strong>
              <span>{note}</span>
            </button>
          ))}
        </div>
        <div className={styles.createBody}>
          {looks && (source === "start" || source === "blank") && (
            <LookChoice looks={looks} site={look} value={begins} onChange={setChosen} />
          )}
          {source === "start" && (
            <DeckChoice
              address={looks?.address}
              look={drawn}
              lang={lang}
              own={own}
              picture={looks?.cover ?? undefined}
              value={deck}
              onChange={setDeck}
            />
          )}
          {source === "blank" && (
            <p className={styles.hint}>
              {t(
                "Sie beginnen mit der ersten Folie im Aussehen Ihrer Website. Weitere Folien holen Sie im Studio aus der Vorlagenauswahl.",
              )}
            </p>
          )}
          {source === "script" && (
            <>
              <p className={styles.hint}>
                {t(
                  "Fügen Sie das Folienskript ein oder wählen Sie die Datei, die Sie heruntergeladen und unterwegs bearbeitet haben. Ihre Bilder kommen mit.",
                )}
              </p>
              <Field label={t("Folienskript")}>
                <Textarea
                  className={styles.code}
                  value={script}
                  onChange={event => setScript(event.target.value)}
                  placeholder={"---\ntitle: …\nlang: de\n---\nlayout: title\ntitle: …"}
                  spellCheck={false}
                />
              </Field>
              <FilePick
                accept=".md,.txt,.markdown,.html,.htm,text/plain,text/markdown,text/html"
                onFile={input => void readFile(input)}
              >
                {t("Datei wählen (.md, .txt, .html)")}
              </FilePick>
            </>
          )}
          {source === "pptx" && (
            <>
              <p className={styles.hint}>
                {t(
                  "Texte, Listen, Tabellen, Bilder und Notizen kommen mit und erhalten das Aussehen Ihrer Website. Animationen und frei gezeichnete Formen werden einfacher. Sie prüfen das Ergebnis, bevor es gespeichert wird.",
                )}
              </p>
              <FilePick
                accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                onFile={input => void readFile(input)}
                help="presentation-pptx"
              >
                {file ? file.name : t("PowerPoint-Datei wählen")}
              </FilePick>
            </>
          )}
          {source === "ai" && (
            <div className={styles.aiWays}>
              {/* The same three ways, names and order as the studio's dialog "Mit KI erstellen oder überarbeiten". */}
              <section data-way="connected">
                <h3>{t("Verbundene KI")}</h3>
                {ai?.connected ? (
                  <>
                    <p>
                      {t(
                        "Schreiben Sie Ihrer KI im Chat, was Sie brauchen. Die Präsentation liegt danach hier in der Übersicht. Zum Beispiel:",
                      )}
                    </p>
                    <ul className={styles.examples}>
                      {examples.map((text, index) => (
                        <li key={index}>
                          <q>{text}</q>
                          <Button
                            onClick={event => void copyExample(index, event.currentTarget.previousElementSibling)}
                            aria-label={t("Beispiel kopieren")}
                          >
                            {copiedExample === index ? t("Kopiert") : t("Kopieren")}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <p>
                      {t(
                        "Ist Ihre KI mit dem CMS verbunden, füllen Sie hier nichts aus: Sie schreiben im Chat, was Sie brauchen, und die Präsentation liegt in der Übersicht.",
                      )}
                    </p>
                    {ai?.manage && onOpenAgents ? (
                      <div className={styles.inline}>
                        <Button onClick={onOpenAgents} data-help="presentation-ai-connect">
                          {t("KI verbinden")}
                        </Button>
                      </div>
                    ) : (
                      <p>{t("Eine KI verbinden kann die Inhaberin oder der Inhaber der Website.")}</p>
                    )}
                  </>
                )}
              </section>
              <details data-way="studio" open={!ai?.connected}>
                <summary>
                  <h3>{t("Kopieren und einfügen")}</h3>
                  <p>{t("Geht mit jeder KI, auch mit einer internen.")}</p>
                </summary>
                <ol className={styles.steps}>
                  <li>
                    <strong>{t("Worum geht es?")}</strong>
                    <Textarea
                      value={topic}
                      rows={3}
                      onChange={event => setTopic(event.target.value)}
                      aria-label={t("Worum geht es?")}
                      placeholder={t(
                        "Thema, Publikum, Anlass und Länge, zum Beispiel: neues Serviceangebot für Bestandskunden, Kundentermin, etwa 15 Minuten.",
                      )}
                    />
                  </li>
                  <li>
                    <strong>{t("Anleitung kopieren und in Ihre KI einfügen")}</strong>
                    <p>
                      {t("Sie erklärt der KI, wie die Folien aufgebaut sind. Daten aus dem CMS stehen nicht darin.")}
                    </p>
                    <div className={styles.inline}>
                      <Button onClick={() => void copyPrompt()} disabled={!guide} data-help="presentation-ai-copy">
                        {copied ? t("Kopiert, jetzt in die KI einfügen") : t("Anleitung kopieren")}
                      </Button>
                    </div>
                    <details className={styles.prompt}>
                      <summary>{t("Anleitung ansehen")}</summary>
                      <textarea
                        ref={promptRef}
                        className={`cms-input ${styles.code}`}
                        readOnly
                        value={prompt}
                        aria-label={t("Anleitung")}
                      />
                    </details>
                  </li>
                  <li>
                    <strong>{t("Antwort einfügen")}</strong>
                    <Textarea
                      className={styles.code}
                      value={script}
                      onChange={event => setScript(event.target.value)}
                      aria-label={t("Antwort der KI")}
                      placeholder={t(
                        "Die ganze Antwort der KI hier einfügen. Titel und Sprache stehen darin, Text drumherum stört nicht.",
                      )}
                      spellCheck={false}
                    />
                  </li>
                </ol>
              </details>
              <section data-way="offline">
                <h3>{t("Mit einer Datei")}</h3>
                <p>
                  {t(
                    "Für KIs, die Dateien lesen: herunterladen, im Chat anhängen, gern zusammen mit einer alten PowerPoint, und beschreiben, was Sie brauchen. Das Ergebnis kommt über „Text oder Datei“ zurück.",
                  )}
                </p>
                {/* The same download as the overview and the guide below it. */}
                <div className={styles.inline}>
                  <OfflineStudioLink>{t("Datei herunterladen")}</OfflineStudioLink>
                </div>
              </section>
            </div>
          )}
          {checked && (
            <ul className={styles.issues} aria-live="polite">
              <li>
                {checked.slides === 1 ? t("Eine Folie erkannt.") : t("{n} Folien erkannt.", { n: checked.slides })}
                {checked.tidied ? ` ${t("Das Skript wurde bereinigt.")}` : ""}
              </li>
              {Object.keys(assets).length > 0 && (
                <li>{t("{n} Bilder aus der Offline-Datei werden übernommen.", { n: Object.keys(assets).length })}</li>
              )}
              {checked.issues
                .filter(issue => issue.severity !== "hint")
                .slice(0, 8)
                .map((issue, index) => (
                  <li key={index} data-severity={issue.severity}>
                    {issue.message}
                  </li>
                ))}
            </ul>
          )}
          {/* With an AI's answer, title and language come from its head block: the title shows (changeable) once the answer is in. */}
          {(source !== "ai" || script.trim()) && (
            <div className={styles.row}>
              <Field label={t("Titel")}>
                <Input
                  value={title}
                  maxLength={140}
                  onChange={event => {
                    setTouched(true);
                    setTitle(event.target.value);
                  }}
                />
              </Field>
              {named && (
                <div>
                  <span className="cms-label" id="presentation-language">
                    {t("Sprache der Folien")}
                  </span>
                  <div className="cms-segmented" role="radiogroup" aria-labelledby="presentation-language">
                    {(["de", "en"] as const).map(value => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={lang === value}
                        data-lang={value}
                        onClick={() => setLang(value)}
                      >
                        {value === "de" ? t("Deutsch") : t("Englisch")}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>
    </Modal>
  );
}

/** A file field that looks like the other buttons and can be reached with the keyboard. */
function FilePick({
  accept,
  onFile,
  help,
  children,
}: {
  accept: string;
  onFile: (file: File | undefined) => void;
  help?: string;
  children: ReactNode;
}) {
  return (
    <label className={`cms-button cms-button--default ${styles.file}`} data-help={help}>
      {children}
      <input
        type="file"
        className={styles.srOnly}
        accept={accept}
        onChange={event => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </label>
  );
}
