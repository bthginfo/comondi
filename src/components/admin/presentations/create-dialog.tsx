"use client";

import { ClipboardCopy, FileText, FileUp, LayoutTemplate, Presentation, Sparkles, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Field, Input, Modal, Notice, Select, Textarea, api, errorMessage } from "../admin-ui";
import { validateDeck } from "@/lib/presentations/validate";
import { pptxTitle } from "@/lib/presentations/pptx-title";
import type { PresentationView } from "@/lib/presentations/model";
import { usePresentationText } from "./i18n";
import styles from "./presentations.module.css";

export type CreateSource = "start" | "blank" | "script" | "pptx" | "ai";
export type CreateRequest = { source: CreateSource };
type GuideParts = { brand: string; short: string; layouts: string[]; icons: string[] };

/** The prompt for any AI assistant: brand, format, allowed layouts and icons, then the person's brief. */
export function aiPrompt(parts: GuideParts, brief: { topic: string; audience: string; slides: number; lang: "de" | "en" }) {
  const de = brief.lang === "de";
  return [
    de ? `Du erstellst eine Präsentation für ${parts.brand} im Format des Präsentations-Studios. Antworte ausschließlich mit dem Folienskript in einem einzigen Codeblock, ohne Text davor oder danach. Farben, Schriften und Logo setzt das Studio automatisch aus dem Design der Website: keine Farben, Schriftarten, Bildadressen oder HTML angeben.`
      : `You write a presentation for ${parts.brand} in the format of the Presentation Studio. Answer only with the deck script in one single code block, without text before or after it. The studio applies colours, fonts and logo from the website's design: no colours, fonts, image addresses or HTML.`,
    parts.short.trim(),
    (de ? "Erlaubte Layouts: " : "Allowed layouts: ") + parts.layouts.join(", "),
    (de ? "Symbole für icon: " : "Icons for icon: ") + parts.icons.join(", "),
    de ? `Thema: ${brief.topic.trim() || "…"}\nPublikum und Anlass: ${brief.audience.trim() || "…"}\nUmfang: etwa ${brief.slides} Folien\nSprache: Deutsch\nJede Folie bekommt Sprechernotizen (notes). Headlines sind ganze Sätze.`
      : `Topic: ${brief.topic.trim() || "…"}\nAudience and occasion: ${brief.audience.trim() || "…"}\nLength: about ${brief.slides} slides\nLanguage: English\nEvery slide gets speaker notes (notes). Headlines are full sentences.`,
  ].join("\n\n") + "\n";
}

/** Deck script and embedded pictures of an offline file from the studio (downloaded, edited elsewhere, brought back). */
export function readOfflineFile(html: string): { script: string; assets: Record<string, string> } | null {
  const deck = /<script type="text\/x-deck" id="deck-script">\n?([\s\S]*?)<\/script>/.exec(html);
  if (!deck) return null;
  const script = deck[1].replace(/<\\(\/script|!--)/gi, "<$1");
  let assets: Record<string, string> = {};
  const data = /<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/.exec(html);
  try { const parsed = JSON.parse(data?.[1] ?? "{}"); if (parsed && typeof parsed.assets === "object") assets = Object.fromEntries(Object.entries(parsed.assets as Record<string, unknown>).filter(([name, value]) => /^[A-Za-z0-9_-]{1,40}$/.test(name) && typeof value === "string" && /^data:(image|video)\//.test(value)) as [string, string][]); }
  catch { assets = {}; }
  return { script, assets };
}

export function CreateDialog({ request, websiteLanguage, onClose, onCreated }: { request: CreateRequest; websiteLanguage: "de" | "en"; onClose: () => void; onCreated: (id: string, options: { importFile?: File }) => void }) {
  const { t, locale } = usePresentationText();
  const [source, setSource] = useState<CreateSource>(request.source);
  const [title, setTitle] = useState("");
  const [touched, setTouched] = useState(false);
  const [lang, setLang] = useState<"de" | "en">(websiteLanguage);
  const [script, setScript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState("");
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState(""); const [audience, setAudience] = useState(""); const [slides, setSlides] = useState(8);
  const [guide, setGuide] = useState<GuideParts | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const checked = useMemo(() => (source === "script" || source === "ai") && script.trim() ? validateDeck(script) : null, [script, source]);

  useEffect(() => {
    if (touched) return;
    if ((source === "script" || source === "ai") && checked?.title) setTitle(checked.title);
    else if (source === "pptx" && file) setTitle(fileTitle || file.name.replace(/\.pptx$/i, ""));
    else if (source === "ai" && topic.trim()) setTitle(topic.trim().split("\n")[0].slice(0, 120));
    else if (!title) setTitle(`${t("Präsentation")} ${new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date())}`);
  }, [source, checked?.title, file, fileTitle, topic, touched]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (source !== "ai" || guide) return;
    api<GuideParts>(`/api/admin/presentations/guide?lang=${lang}`).then(setGuide).catch(problem => setError(errorMessage(problem, t)));
  }, [source, lang, guide, t]);

  const prompt = guide ? aiPrompt(guide, { topic, audience, slides, lang }) : "";
  async function copyPrompt() {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); window.setTimeout(() => setCopied(false), 2500); }
    catch { promptRef.current?.select(); }
  }
  async function readFile(input: File | undefined) {
    if (!input) return;
    // A PowerPoint names the presentation: title of its first slide or document title, else the file name (until the title is edited).
    if (source === "pptx") { setFile(input); setFileTitle(""); if (!touched) setTitle(input.name.replace(/\.pptx$/i, "")); setFileTitle(await pptxTitle(input)); return; }
    if (/\.html?$/i.test(input.name)) {
      // An offline file of the studio: its deck script and the pictures it embeds come back into the CMS.
      if (input.size > 80_000_000) { setError(t("Die Datei ist zu groß.")); return; }
      const offline = readOfflineFile(await input.text());
      if (!offline) { setError(t("In dieser Datei steht keine Präsentation des Studios.")); return; }
      setScript(offline.script); setAssets(offline.assets); setError("");
      return;
    }
    if (input.size > 700_000) { setError(t("Die Datei ist zu groß für ein Folienskript.")); return; }
    setScript(await input.text()); setAssets({});
  }

  const ready = Boolean(title.trim()) && (source === "start" || source === "blank" || (source === "pptx" && file) || ((source === "script" || source === "ai") && checked?.ok));
  async function create() {
    if (!ready) return;
    setBusy(true); setError("");
    try {
      const body = { title: title.trim(), source: source === "pptx" ? "blank" : source, lang, ...((source === "script" || source === "ai") ? { script } : {}) };
      const { presentation } = await api<{ presentation: PresentationView }>("/api/admin/presentations", { method: "POST", body: JSON.stringify(body) });
      // Pictures of an imported offline file: uploaded one by one (each request stays small), only those the deck uses.
      const used = new Set([...script.matchAll(/asset:([A-Za-z0-9_-]{1,40})/g)].map(match => match[1]));
      for (const [name, data] of Object.entries(assets)) if (used.has(name)) {
        await api("/api/admin/presentations/asset", { method: "POST", body: JSON.stringify({ id: presentation.id, name, data }) }).catch(problem => setError(errorMessage(problem, t)));
      }
      onCreated(presentation.id, source === "pptx" && file ? { importFile: file } : {});
    } catch (problem) { setError(errorMessage(problem, t)); setBusy(false); }
  }

  const sources: [CreateSource, typeof Presentation, string, string][] = [
    ["start", LayoutTemplate, t("Startfolge"), t("Fertige Folien im Markenlook, zum Anpassen und Ergänzen.")],
    ["blank", Square, t("Leer"), t("Nur eine Titelfolie; Vorlagen kommen aus der Bibliothek.")],
    ["script", FileText, t("Folienskript"), t("Einfügen, als .md/.txt hochladen oder eine Offline-Datei (.html) zurückholen.")],
    ["pptx", FileUp, t("PowerPoint"), t("Eine .pptx-Datei übernehmen, so weit das Studio es kann.")],
    ["ai", Sparkles, t("Mit KI"), t("Prompt kopieren, in einer beliebigen KI nutzen, Antwort einfügen.")],
  ];
  return <Modal title={t("Neue Präsentation")} description={t("Im Look Ihrer Website: Farben, Schriften und Logo kommen aus dem Design.")} onClose={onClose} wide busy={busy} dirty={Boolean(script || topic)} help="presentation-new-dialog"
    footer={<><Button onClick={onClose} disabled={busy}>{t("Abbrechen")}</Button><Button variant="primary" busy={busy} disabled={!ready} data-help="presentation-create" onClick={() => void create()}>{source === "pptx" ? t("Anlegen und importieren") : t("Anlegen und öffnen")}</Button></>}>
    <div className={styles.sources} role="radiogroup" aria-label={t("Ausgangspunkt")}>
      {sources.map(([key, Icon, label, text]) => <button key={key} type="button" role="radio" aria-checked={source === key} className={styles.source} data-source={key} onClick={() => { setSource(key); setError(""); }}>
        <strong><Icon size={16} aria-hidden="true" />{label}</strong><span>{text}</span>
      </button>)}
    </div>
    {source === "script" && <>
      <p className={styles.hint}>{t("Das Format steht in der Hilfe und in jeder Offline-Datei. Codeblöcke, Text um das Skript und deutsche Feldnamen werden automatisch bereinigt. Eine Offline-Datei bringt ihre Bilder mit.")}</p>
      <Field label={t("Folienskript")}><Textarea className={styles.code} value={script} onChange={event => setScript(event.target.value)} placeholder={"---\ntitle: …\nlang: de\n---\nlayout: title\ntitle: …"} spellCheck={false} /></Field>
      <label className="cms-button" style={{ display: "inline-flex", gap: 8, cursor: "pointer" }}><FileUp size={16} aria-hidden="true" />{t("Datei wählen (.md, .txt, .html)")}<input type="file" accept=".md,.txt,.markdown,.html,.htm,text/plain,text/markdown,text/html" hidden onChange={event => void readFile(event.target.files?.[0])} /></label>
    </>}
    {source === "pptx" && <>
      <p className={styles.hint}>{t("Texte, Listen, Tabellen, Bilder und Notizen werden in passende Layouts übernommen und erscheinen im Markenlook. Animationen und frei gezeichnete Formen werden vereinfacht. Sie prüfen das Ergebnis im Studio, bevor es gespeichert wird.")}</p>
      <label className="cms-button" style={{ display: "inline-flex", gap: 8, cursor: "pointer" }} data-help="presentation-pptx"><FileUp size={16} aria-hidden="true" />{file ? file.name : t("PowerPoint-Datei wählen")}<input type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden onChange={event => void readFile(event.target.files?.[0])} /></label>
    </>}
    {source === "ai" && <ol className={styles.steps}>
      <li><strong>{t("Worum geht es?")}</strong>
        <Field label={t("Thema und Ziel")}><Textarea value={topic} rows={2} onChange={event => setTopic(event.target.value)} placeholder={t("z. B. Neues Serviceangebot für Bestandskunden vorstellen")} /></Field>
        <div className={styles.row}><Field label={t("Publikum und Anlass")}><Input value={audience} onChange={event => setAudience(event.target.value)} placeholder={t("z. B. Kundentermin, 20 Minuten")} /></Field>
          <Field label={t("Folien")}><Select value={String(slides)} onChange={event => setSlides(Number(event.target.value))}>{[5, 8, 10, 12, 15, 20].map(n => <option key={n} value={n}>{n}</option>)}</Select></Field></div>
      </li>
      <li><strong>{t("Prompt kopieren und in einer KI Ihrer Wahl einfügen")}</strong>
        <p className={styles.hint} style={{ margin: 0 }}>{t("Zum Beispiel Claude, ChatGPT oder Copilot. Der Prompt enthält Format, Layouts und Symbole des Studios, aber keine Daten aus dem CMS.")}</p>
        <div className={styles.inline}><Button onClick={() => void copyPrompt()} disabled={!guide} data-help="presentation-ai-copy"><ClipboardCopy size={16} aria-hidden="true" />{copied ? t("Kopiert") : t("Prompt kopieren")}</Button></div>
        <details><summary>{t("Prompt ansehen")}</summary><textarea ref={promptRef} className={`cms-input ${styles.code}`} readOnly value={prompt} aria-label={t("Prompt")} /></details>
      </li>
      <li><strong>{t("Antwort der KI hier einfügen")}</strong>
        <Textarea className={styles.code} value={script} onChange={event => setScript(event.target.value)} aria-label={t("Antwort der KI")} placeholder={t("Die ganze Antwort einfügen – der Codeblock wird erkannt.")} spellCheck={false} />
      </li>
    </ol>}
    {checked && <ul className={styles.issues} aria-live="polite">
      <li>{t("{n} Folien erkannt.", { n: checked.slides })}{checked.tidied ? ` ${t("Das Skript wurde bereinigt.")}` : ""}</li>
      {Object.keys(assets).length > 0 && <li>{t("{n} Bilder aus der Offline-Datei werden übernommen.", { n: Object.keys(assets).length })}</li>}
      {checked.issues.filter(issue => issue.severity !== "hint").slice(0, 8).map((issue, index) => <li key={index} data-severity={issue.severity}>{issue.message}</li>)}
    </ul>}
    <div className={styles.row} style={{ marginTop: 16 }}>
      <Field label={t("Titel")}><Input value={title} maxLength={140} onChange={event => { setTouched(true); setTitle(event.target.value); }} /></Field>
      {source !== "script" && <div><span className="cms-label" id="presentation-language">{t("Sprache")}</span><br />
        <div className={styles.segmented} role="radiogroup" aria-labelledby="presentation-language">
          <button type="button" role="radio" aria-checked={lang === "de"} data-lang="de" onClick={() => { setLang("de"); setGuide(null); }}>{t("Deutsch")}</button>
          <button type="button" role="radio" aria-checked={lang === "en"} data-lang="en" onClick={() => { setLang("en"); setGuide(null); }}>{t("Englisch")}</button>
        </div></div>}
    </div>
    {error && <Notice tone="error">{error}</Notice>}
  </Modal>;
}
