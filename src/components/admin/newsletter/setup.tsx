"use client";

import { useEffect, useState } from "react";
import type { NewsletterCommand, Workspace } from "@/lib/newsletter/model";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Toggle, errorMessage } from "../admin-ui";
import { useSiteContent } from "../area/site-context";
import { openInPlace } from "../safety/in-place";
import { Mark } from "../safety/mark";
import { missingBrand, signupPage } from "./issues";
import styles from "./newsletter.module.css";

/** What the newsletter needs, from the sender to the form on the website: each point done or with the way to it. */
export function Setup({
  data,
  run,
  say,
}: {
  data: Workspace;
  run: (command: NewsletterCommand) => Promise<Workspace>;
  say: (text: string, action?: () => void, error?: boolean, label?: string) => void;
}) {
  const { t } = useAdminLanguage();
  const site = useSiteContent();
  const written = site && signupPage(site.content);
  const live = site && signupPage(site.published ?? site.content);
  const { settings, brand, mailReady } = data;
  const [provider, setProvider] = useState(settings.provider);
  const [busy, setBusy] = useState<"name" | "switch" | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => setProvider(settings.provider), [settings.provider]);
  const missing = missingBrand(brand).map(name => t(name));
  const named = provider.trim() !== "";
  async function save(enabled: boolean, kind: "name" | "switch") {
    setBusy(kind);
    try {
      await run({ action: "settings", settings: { revision: settings.revision, enabled, provider: provider.trim() } });
      if (kind === "name") {
        setSaved(true);
        setTimeout(() => setSaved(false), 1600);
      }
    } catch (error) {
      say(errorMessage(error, t), undefined, true);
    } finally {
      setBusy(null);
    }
  }
  return (
    <ul className={styles.setup} data-help="newsletter-setup">
      <li>
        <Mark state={missing.length ? "open" : "whole"} />
        <div>
          <h2>
            {missing.length === 0
              ? t("Absender ist {0}.", { 0: brand.name })
              : t("Im Absender fehlt noch: {0}.", { 0: missing.join(", ") })}
          </h2>
          <p>{t("Name, Anschrift und E-Mail-Adresse stehen unter jeder Ausgabe. Tests gehen an diese Adresse.")}</p>
        </div>
        <a className="cms-button" href={viewAddress("settings", { tab: "contact" })} onClick={openInPlace}>
          {t(missing.length ? "Angaben ergänzen" : "Ansehen")}
        </a>
      </li>
      <li>
        <Mark state={mailReady ? "whole" : "open"} />
        <div>
          <h2>
            {mailReady
              ? t("Der E-Mail-Versand ist eingerichtet.")
              : missing.length
                ? t("Der E-Mail-Versand folgt nach dem Absender.")
                : t("Der E-Mail-Versand ist noch nicht eingerichtet.")}
          </h2>
          <p>{t("Die Ausgaben gehen über Ihr eigenes Postfach hinaus.")}</p>
        </div>
        <a className="cms-button" href={viewAddress("settings", { tab: "email" })} onClick={openInPlace}>
          {t(mailReady ? "Ansehen" : "Einrichten")}
        </a>
      </li>
      <li>
        <Mark state={settings.provider ? "whole" : "open"} />
        <div>
          <h2>{t("Wer verschickt die Mails für Sie?")}</h2>
          <p>{t("Der Name Ihres Mailanbieters steht so in Ihrer Datenschutzerklärung.")}</p>
          <form
            className={styles.provider}
            onSubmit={event => {
              event.preventDefault();
              void save(settings.enabled, "name");
            }}
          >
            <Field label={t("Mailanbieter")}>
              <Input value={provider} maxLength={170} onChange={event => setProvider(event.target.value)} />
            </Field>
            {(provider.trim() !== settings.provider || saved) && (
              <Button type="submit" variant="primary" busy={busy === "name"} done={saved} doneLabel={t("Gesichert")}>
                {t("Sichern")}
              </Button>
            )}
          </form>
        </div>
      </li>
      <li>
        <Mark state={settings.enabled ? "whole" : "open"} />
        <div>
          <Toggle
            label={t("Newsletter eingeschaltet")}
            hint={
              settings.enabled
                ? live || !site
                  ? t("Besucher können sich anmelden, und Ausgaben gehen hinaus.")
                  : t("Ausgaben gehen hinaus.")
                : mailReady && named
                  ? t("Ausgeschaltet nimmt Ihre Website keine Anmeldungen an, und es geht nichts hinaus.")
                  : t("Geht, sobald die Punkte darüber erledigt sind.")
            }
            checked={settings.enabled}
            disabled={busy !== null || (!settings.enabled && !(mailReady && named))}
            onChange={enabled => void save(enabled, "switch")}
          />
        </div>
      </li>
      {site && (
        <li>
          <Mark state={live ? "whole" : "open"} />
          <div>
            <h2>
              {live
                ? t("Anmelden kann man sich auf „{0}“.", { 0: live.title })
                : written
                  ? t("Die Anmeldung auf „{0}“ ist noch nicht veröffentlicht.", { 0: written.title })
                  : t("Auf der Website kann sich noch niemand anmelden.")}
            </h2>
            <p>
              {t(
                "Der Abschnitt „Newsletter-Anmeldung“ nimmt neue Leser auf. Sie bestätigen ihre Adresse per E-Mail, und in jeder Ausgabe steht ein Link zum Abmelden.",
              )}
            </p>
          </div>
          {site.openPage && (
            <Button onClick={() => site.openPage?.((written ?? site.content.pages[0]).id)}>
              {t(written ? "Seite öffnen" : "Abschnitt einfügen")}
            </Button>
          )}
        </li>
      )}
    </ul>
  );
}
