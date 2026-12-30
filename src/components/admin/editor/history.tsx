"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { History, RotateCcw } from "lucide-react";
import type { CmsState, Revision, WebsiteContent } from "@/lib/types";
import { Button, Modal } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { SiteMiniature } from "../site-miniature";
import { contentSignature } from "../site-miniature-tree";
import { Flyout } from "./tools";
import { firstStep, follow, type Step, type Trail } from "./trail";
import { when } from "./when";
import styles from "./history.module.css";

/** Going to the page list and back does not forget the steps. */
let kept: Trail | undefined;

export function useTrail(content: WebsiteContent, canRedo: boolean): Trail {
  const [trail, setTrail] = useState<Trail>(() =>
    kept && kept.steps[kept.at].key === contentSignature(content) ? kept : firstStep(content),
  );
  const redo = useRef(canRedo);
  redo.current = canRedo;
  useEffect(() => {
    setTrail(before => (kept = follow(before, content, redo.current)));
  }, [content]);
  return trail;
}

export function stepText(step: Step | undefined, t: ReturnType<typeof useAdminLanguage>["t"]) {
  if (!step?.change) return t("Stand beim Öffnen");
  const text = t(step.change.message, step.change.values);
  return step.more ? t("{p1} und {p2} weitere", { p1: text, p2: step.more }) : text;
}

export function HistoryFlyout({
  trail,
  undo,
  redo,
  cmsState,
  busy,
  onRestore,
  exportHref,
  onExport,
  away,
  control,
}: {
  trail: Trail;
  undo: () => void;
  redo: () => void;
  cmsState: CmsState;
  busy: boolean;
  onRestore?: (id: string) => Promise<void>;
  exportHref?: string;
  onExport?: () => void;
  /** Without a step to go back to, the menu of the page opens it. */
  away: boolean;
  control: Ref<{ open: () => void }>;
}) {
  const { t, language } = useAdminLanguage();
  const [version, setVersion] = useState<Revision>();
  function goTo(index: number) {
    const distance = index - trail.at;
    for (let count = Math.abs(distance); count > 0; count--) (distance < 0 ? undo : redo)();
  }
  const versions = onRestore ? cmsState.revisions : [];
  return (
    <>
      <Flyout label={t("Verlauf")} icon={History} align="end" wide help="editor-versions" away={away} control={control}>
        {() => (
          <>
            <div className={styles.trail} role="list" aria-label={t("Schritte seit dem Öffnen")}>
              {trail.steps
                .map((step, index) => ({ step, index }))
                .reverse()
                .map(({ step, index }) => (
                  <div role="listitem" key={step.key + index}>
                    <button
                      type="button"
                      className={styles.step}
                      aria-current={index === trail.at ? "step" : undefined}
                      data-ahead={index > trail.at || undefined}
                      disabled={busy}
                      onClick={() => goTo(index)}
                    >
                      <span>{stepText(step, t)}</span>
                      {step.change && <time>{when(step.at, language)}</time>}
                    </button>
                  </div>
                ))}
            </div>
            {versions.length > 0 && (
              <section className={styles.versions}>
                <h3>{t("Frühere Veröffentlichungen")}</h3>
                <div className={styles.strip} data-help="versions-list">
                  {versions.map(revision => (
                    <button
                      key={revision.id}
                      type="button"
                      data-revision={revision.id}
                      disabled={busy}
                      onClick={() => setVersion(revision)}
                    >
                      <span className={styles.picture}>
                        {revision.content ? (
                          <SiteMiniature
                            content={revision.content}
                            pageId={revision.content.pages[0]?.id}
                            aspect="16 / 10"
                            device="tablet"
                          />
                        ) : (
                          <History size={18} strokeWidth={1.6} aria-hidden="true" />
                        )}
                      </span>
                      <time>{when(revision.createdAt, language)}</time>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {(exportHref || onExport) && (
              <p className={styles.export}>
                {onExport ? (
                  <button type="button" onClick={onExport}>
                    {t("Inhalte als Datei sichern")}
                  </button>
                ) : (
                  <a href={exportHref} download>
                    {t("Inhalte als Datei sichern")}
                  </a>
                )}
              </p>
            )}
          </>
        )}
      </Flyout>
      {version && onRestore && (
        <VersionDialog
          version={version}
          busy={busy}
          onClose={() => setVersion(undefined)}
          onRestore={() =>
            void onRestore(version.id)
              .then(() => setVersion(undefined))
              .catch(() => undefined)
          }
        />
      )}
    </>
  );
}

/** One earlier publication, large enough to recognise, with the one thing people come for. */
function VersionDialog({
  version,
  busy,
  onClose,
  onRestore,
}: {
  version: Revision;
  busy: boolean;
  onClose: () => void;
  onRestore: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [pageId, setPageId] = useState(version.content?.pages[0]?.id);
  return (
    <Modal
      help="versions"
      title={t("Veröffentlicht: {p1}", { p1: when(version.createdAt, language) })}
      description={t("Die Fassung kommt in Ihren Entwurf. Online ändert sich erst etwas, wenn Sie veröffentlichen.")}
      wide
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("Schließen")}</Button>
          <Button variant="primary" data-action="restore" busy={busy} onClick={onRestore}>
            <RotateCcw size={16} aria-hidden="true" />
            {t("In den Entwurf holen")}
          </Button>
        </>
      }
    >
      {version.content ? (
        <div className={styles.version}>
          <div className={styles.large}>
            <SiteMiniature key={pageId} content={version.content} pageId={pageId} aspect="16 / 10" eager />
          </div>
          <div className={styles.pages} role="group" aria-label={t("Seiten dieser Fassung")}>
            {version.content.pages.map(page => (
              <button key={page.id} type="button" aria-pressed={page.id === pageId} onClick={() => setPageId(page.id)}>
                {page.title}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p>{t("Der aktuelle Entwurf bleibt über „Rückgängig“ erreichbar.")}</p>
      )}
    </Modal>
  );
}
