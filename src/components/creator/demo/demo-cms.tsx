"use client";
import "@/lib/zod-csp";
import "@/styles/admin.css";
import "@/styles/canvas-editor.css";
import "@/styles/admin-refinements.css";
import "@/styles/cms-saas.css";
import "@/styles/cms-glass.css";
import "@/styles/creator-demo-cms.css";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cmsAccentVariables, cmsBrand, deriveCmsAccent } from "@/lib/cms-accent";
import { cmsTitleVariables } from "@/lib/cms-title";
import { isolateWebsiteMedia } from "@/lib/isolated-media";
import type { MediaAsset, WebsiteContent } from "@/lib/types";
import { CommerceManager } from "@/components/admin/commerce-manager";
import { PageEditor } from "@/components/admin/page-editor";
import { AdminLinkProvider } from "@/components/admin/link-picker";
import { AdminLanguageContext } from "@/components/admin/admin-language";
import { interpolateAdminMessage, type AdminMessageValues } from "@/lib/admin-i18n/locale";
import { englishCatalogue, englishText, useEnglishCatalogue } from "@/lib/admin-i18n/catalogue";
import { useSiteLanguage } from "@/components/site/site-language";
import { SiteInteractionContext, SiteMediaAdapterContext } from "@/components/site/editable";
import {
  demoStorageKey,
  newDemoState,
  publishDemo,
  readDemoState,
  saveDemoDraft,
  type DemoState,
} from "@/lib/creator/demo-state";
// The editor on an English page speaks English as well. Its dictionary is fetched only there; while it is on its way,
// the loading note of the dynamic import stays in place.
const english = englishCatalogue(() =>
  import("@/lib/admin-i18n/workspace.en").then(module => module.adminWorkspaceEnglish),
);
function DemoEditorLanguage({ children }: { children: ReactNode }) {
  const dictionaries = useEnglishCatalogue(english, useSiteLanguage().language);
  const current = useContext(AdminLanguageContext);
  const t = useCallback(
    (message: string, values?: AdminMessageValues) =>
      interpolateAdminMessage(englishText(dictionaries, message) ?? message, values),
    [dictionaries],
  );
  const value = useMemo(
    () =>
      dictionaries
        ? {
            language: "en" as const,
            workspaceLanguage: "en" as const,
            setLanguage: () => {},
            setWorkspaceLanguage: () => {},
            resetLanguage: () => {},
            t,
            // No language switch: the page around the demo decides.
            hasProvider: false,
            hasLanguagePreference: false,
            languagePending: false,
            languageUnavailable: false,
          }
        : current,
    [dictionaries, current, t],
  );
  return <AdminLanguageContext.Provider value={value}>{children}</AdminLanguageContext.Provider>;
}

export function DemoCms(props: ComponentProps<typeof DemoEditor>) {
  return (
    <DemoEditorLanguage>
      <DemoEditor {...props} />
    </DemoEditorLanguage>
  );
}

function DemoEditor({
  initialContent,
  embedded = false,
  storageKey,
  onShowWebsite,
  onReady,
  assistantOpenSignal,
}: {
  assistantOpenSignal?: number;
  initialContent: WebsiteContent;
  embedded?: boolean;
  storageKey?: string;
  onShowWebsite?: () => void;
  onReady?: () => void;
}) {
  const { say } = useSiteLanguage();
  const key = storageKey || demoStorageKey(initialContent);
  const [assistantReset, setAssistantReset] = useState(0);
  const [assistantIgnoredSignal, setAssistantIgnoredSignal] = useState(0);
  const [data, setData] = useState<DemoState>(() => newDemoState(initialContent));
  const dataRef = useRef(data);
  const [content, setContent] = useState(() => isolateWebsiteMedia(initialContent));
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<"pages" | "products">("pages");
  const [notice, setNotice] = useState("");
  const history = useRef<{ past: WebsiteContent[]; future: WebsiteContent[] }>({ past: [], future: [] });
  const [memoryOnly, setMemoryOnly] = useState(false);
  useEffect(() => {
    let next: DemoState;
    try {
      next = readDemoState(window.sessionStorage, key, initialContent);
      setMemoryOnly(false);
    } catch {
      next = newDemoState(initialContent);
      setMemoryOnly(true);
    }
    dataRef.current = next;
    setData(next);
    setContent(structuredClone(next.state.draft));
    history.current = { past: [], future: [] };
    setNotice("");
    setReady(true);
  }, [key, initialContent]);
  useEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);
  function persist(next: DemoState) {
    dataRef.current = next;
    setData(next);
    try {
      window.sessionStorage.setItem(key, JSON.stringify(next));
      setMemoryOnly(false);
    } catch {
      setMemoryOnly(true);
    }
    window.dispatchEvent(new CustomEvent("ws:demo-published", { detail: { key, published: next.state.published } }));
  }
  function resetDemo() {
    const next = newDemoState(initialContent);
    persist(next);
    setContent(structuredClone(next.state.draft));
    history.current = { past: [], future: [] };
    setAssistantReset(value => value + 1);
    setAssistantIgnoredSignal(assistantOpenSignal || 0);
    setNotice(say("Das Beispiel wurde zurückgesetzt.", "The example has been reset."));
  }
  function change(next: WebsiteContent) {
    next = isolateWebsiteMedia(next);
    history.current.past = [...history.current.past.slice(-39), structuredClone(content)];
    history.current.future = [];
    setContent(next);
  }
  function undo() {
    const previous = history.current.past.pop();
    if (previous) {
      history.current.future.push(structuredClone(content));
      setContent(previous);
    }
  }
  function redo() {
    const next = history.current.future.pop();
    if (next) {
      history.current.past.push(structuredClone(content));
      setContent(next);
    }
  }
  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 1024 * 1024)
      throw new Error(
        say(
          "Für diese lokale Demo bitte ein JPG-, PNG- oder WebP-Bild bis 1 MB wählen.",
          "For this local demo, please choose a JPG, PNG or WebP image up to 1 MB.",
        ),
      );
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(new Error(say("Das Bild konnte nicht gelesen werden.", "The image could not be read.")));
      reader.readAsDataURL(file);
    });
    const asset: MediaAsset = {
      id: crypto.randomUUID(),
      url,
      name: file.name,
      alt: say("Eigenes Demo-Bild", "Your own demo image"),
      position: "50% 50%",
      type: file.type,
      size: file.size,
      createdAt: new Date().toISOString(),
    };
    persist({ ...dataRef.current, media: [asset, ...dataRef.current.media] });
    return asset;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- upload() reads refs, `key` and the page language, which is fixed for a page
  const adapter = useMemo(() => ({ upload, isolated: true }), [key]);
  const dirty = JSON.stringify(content) !== JSON.stringify(data.state.draft);
  // The frame has the colours and the voice of the example, as in a workspace of its own.
  const look = useMemo(
    () => ({
      ...cmsAccentVariables(deriveCmsAccent(cmsBrand(content.config))),
      ...cmsTitleVariables(content.config),
    }),
    [content.config],
  );
  if (!ready)
    return (
      <div className="creator-demo-loading" role="status">
        {say("Dein eigenes Beispiel wird geöffnet …", "Opening your own example …")}
      </div>
    );
  return (
    <div
      className={`cms-root cms-app cms-app--saas cms-app--glass cms-app--editor cms-app--focus creator-demo-cms${embedded ? " creator-demo-cms--embedded" : ""}`}
      data-scheme="light"
      style={look}
      data-creator-demo-editor=""
    >
      <div className="creator-demo-notice">
        <div>
          <strong>{say("Dein eigener Demo-Arbeitsstand", "Your own demo workspace")}</strong>
          <span>
            {say(
              "Speichern und Veröffentlichen gelten nur für diesen Browser-Tab. Keine Anmeldung nötig.",
              "Saving and publishing only apply to this browser tab. No sign-in needed.",
            )}
          </span>
        </div>
        <div className="creator-demo-toolbar">
          {content.config.modules?.commerce && (
            <button type="button" onClick={() => setView(view === "pages" ? "products" : "pages")}>
              {view === "pages"
                ? say("Produkte und Preise bearbeiten", "Edit products and prices")
                : say("Zurück zum Seiteneditor", "Back to the page editor")}
            </button>
          )}
          <button type="button" onClick={resetDemo}>
            {say("Demo zurücksetzen", "Reset demo")}
          </button>
        </div>
      </div>
      {(notice || memoryOnly) && (
        <p className="creator-demo-status" role="status">
          {memoryOnly
            ? say(
                "Dein Browser kann diesen Arbeitsstand nur vorübergehend behalten. Beim Neuladen können Änderungen verloren gehen.",
                "Your browser can only keep this work temporarily. Changes may be lost when you reload the page.",
              )
            : notice}
        </p>
      )}
      <SiteInteractionContext.Provider value={{ isolated: true, localMediaOnly: true }}>
        <SiteMediaAdapterContext.Provider value={adapter}>
          <AdminLinkProvider content={content}>
            <div className="creator-demo-product-pane" hidden={view !== "products"}>
              <button type="button" className="creator-demo-product-back" onClick={() => setView("pages")}>
                {say("Zurück zum Seiteneditor", "Back to the page editor")}
              </button>
              {content.config.modules?.commerce && (
                <CommerceManager
                  isolated
                  media={data.media}
                  onUpload={upload}
                  savedContent={data.state.draft}
                  onOpenEditor={() => setView("pages")}
                  content={content}
                  onChange={change}
                  onSave={async () => {
                    persist(saveDemoDraft(dataRef.current, content));
                    setNotice(
                      say(
                        "Deine Produktänderungen sind lokal gespeichert. Im Seiteneditor kannst du sie für deine Demo veröffentlichen.",
                        "Your product changes are saved locally. You can publish them for your demo in the page editor.",
                      ),
                    );
                  }}
                  dirty={dirty}
                  busy={false}
                />
              )}
            </div>
            <div className="creator-demo-pages" hidden={view !== "pages"}>
              <PageEditor
                key={assistantReset}
                assistantOpenSignal={Math.max(0, (assistantOpenSignal || 0) - assistantIgnoredSignal)}
                assistantMode="demo"
                sessionLocal
                embedded={embedded}
                onShowWebsite={onShowWebsite}
                extraActions={
                  <>
                    {content.config.modules?.commerce && (
                      <button type="button" onClick={() => setView("products")}>
                        {say("Produkte und Preise", "Products and prices")}
                      </button>
                    )}
                    <button type="button" onClick={resetDemo}>
                      {say("Demo zurücksetzen", "Reset demo")}
                    </button>
                  </>
                }
                content={content}
                cmsState={data.state}
                media={data.media}
                onUpload={upload}
                dirty={dirty}
                busy={null}
                onChange={change}
                onSave={async () => {
                  persist(saveDemoDraft(dataRef.current, content));
                  setNotice(
                    say("Dein Demo-Entwurf ist in diesem Tab gespeichert.", "Your demo draft is saved in this tab."),
                  );
                }}
                onPublish={async () => {
                  persist(publishDemo(dataRef.current));
                  setNotice(
                    say(
                      "Deine Demo-Veröffentlichung ist jetzt in diesem Browser-Tab sichtbar.",
                      "Your demo publication is now visible in this browser tab.",
                    ),
                  );
                }}
                onRestore={async id => {
                  const revision = dataRef.current.state.revisions.find(r => r.id === id);
                  if (revision?.content) {
                    persist(saveDemoDraft(dataRef.current, revision.content));
                    setContent(structuredClone(revision.content));
                  }
                }}
                undo={undo}
                redo={redo}
                canUndo={history.current.past.length > 0}
                canRedo={history.current.future.length > 0}
              />
            </div>
          </AdminLinkProvider>
        </SiteMediaAdapterContext.Provider>
      </SiteInteractionContext.Provider>
    </div>
  );
}
