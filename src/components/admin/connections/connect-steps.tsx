"use client";

import { Fragment, useId, useState, type CSSProperties } from "react";
import { ArrowUpRight, Copy, KeyRound } from "lucide-react";
import { AGENT_PROVIDERS, type AgentProvider, type AgentProviderId } from "@/lib/agents/providers";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { Segments } from "../area/area";
import { CopyLine, useCopy } from "./copy";
import { plainAddress } from "./words";
import styles from "./connections.module.css";

/**
 * The way from the AI to this website in three pictures: the address, the form it belongs into, and the window of this
 * CMS that asks for permission. Copying the address fills it into the picture of the form.
 */
export function ConnectSteps({
  provider: id,
  onProvider,
  enabled,
  endpoint,
  site,
  busy,
  onEnable,
  onNewApp,
  onDevelopers,
}: {
  provider: AgentProviderId;
  onProvider: (id: AgentProviderId) => void;
  enabled: boolean;
  endpoint: string;
  site: string;
  busy: boolean;
  onEnable: () => void;
  onNewApp: (name: string) => void;
  onDevelopers: () => void;
}) {
  const { t } = useAdminLanguage();
  const heading = useId();
  const provider = AGENT_PROVIDERS.find(entry => entry.id === id) ?? AGENT_PROVIDERS[0];
  const other = provider.id === "entwickler";
  const [copied, copy, source] = useCopy(endpoint);
  const [pasted, setPasted] = useState(false);
  const address = plainAddress(endpoint);
  return (
    <section className={styles.connect} id="verbinden" aria-labelledby={heading}>
      <div className={styles.which}>
        <h2 id={heading}>{t("So verbinden Sie")}</h2>
        <Segments
          label={t("Mit welcher KI arbeiten Sie?")}
          value={provider.id}
          options={AGENT_PROVIDERS.map(entry => ({ value: entry.id, label: t(entry.short) }))}
          onChange={onProvider}
        />
      </div>
      <ol className={styles.steps}>
        <li>
          <div className={styles.scene} data-step="address">
            {enabled ? (
              <>
                <span className={styles.address} ref={source as React.RefObject<HTMLSpanElement>}>
                  {endpoint}
                </span>
                <Button
                  variant="primary"
                  done={copied}
                  doneLabel={t("Kopiert")}
                  onClick={() => void copy().then(done => done && setPasted(true))}
                >
                  <Copy size={16} aria-hidden="true" />
                  {t("Adresse kopieren")}
                </Button>
              </>
            ) : (
              <>
                <span className={styles.address} data-off="">
                  {endpoint}
                </span>
                <Button variant="primary" busy={busy} onClick={onEnable}>
                  {t("Zugang einschalten")}
                </Button>
              </>
            )}
          </div>
          <h3>{enabled ? t("Adresse kopieren") : t("Zugang einschalten")}</h3>
          <p>
            {enabled
              ? t("Sie ist für alle KIs dieselbe und selbst kein Geheimnis: Ohne Ihre Erlaubnis öffnet sie nichts.")
              : t("Erst danach kann sich eine KI hier anmelden. Ausschalten geht jederzeit mit einem Klick.")}
          </p>
        </li>
        <li>
          <div className={styles.scene} data-step="form" aria-hidden="true">
            <Form provider={provider} site={site} address={address} pasted={pasted} />
          </div>
          <h3>{t("In {name} einfügen", { name: other ? t("Ihr Programm") : provider.name })}</h3>
          <p>
            <Way provider={provider} /> {t(provider.then)}
          </p>
          {provider.app && (
            <Button size="small" disabled={!enabled} onClick={() => onNewApp(provider.app!)}>
              <KeyRound size={15} aria-hidden="true" />
              {t("Client-ID und Secret anlegen")}
            </Button>
          )}
          {other && (
            <Button size="small" onClick={onDevelopers}>
              <KeyRound size={15} aria-hidden="true" />
              {t("Zu „Für Entwickler“")}
            </Button>
          )}
        </li>
        <li>
          <div className={styles.scene} data-step="consent" aria-hidden="true">
            <div className={styles.window}>
              <span className={styles.sign}>{site.trim().slice(0, 1).toLocaleUpperCase("de")}</span>
              <b>
                {t("{name} möchte auf {site} zugreifen", { name: other ? t("Ihr Programm") : provider.name, site })}
              </b>
              <span data-on="">
                {t("Seiten lesen")}
                <i />
              </span>
              <span>
                {t("Entwürfe schreiben")}
                <i />
              </span>
              <u>{t("Zugriff erlauben")}</u>
            </div>
          </div>
          <h3>{t("Hier erlauben")}</h3>
          <p>
            {t(
              "Es öffnet sich ein Fenster dieser Verwaltung. Sie sehen, wer fragt, wählen aus, was erlaubt ist, und bestätigen.",
            )}
          </p>
        </li>
      </ol>
      {(provider.steps.length > 0 || provider.note) && (
        <details className="cms-details">
          <summary>
            {other
              ? t("Für welche Programme das gilt")
              : t("Ausführliche Anleitung für {name}", { name: provider.name })}
          </summary>
          <div className={styles.long}>
            <p>{t(provider.note)}</p>
            {provider.steps.length > 0 && (
              <ol>
                {provider.steps.map(step =>
                  typeof step === "string" ? (
                    <li key={step}>{t(step)}</li>
                  ) : (
                    <li key={step.withAddress}>
                      {t(step.withAddress)}
                      <CopyLine label={t("Serveradresse")} value={endpoint} />
                    </li>
                  ),
                )}
              </ol>
            )}
            {provider.notes.map(note => (
              <p key={note}>{t(note)}</p>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

/** The menus on the way to the form, each as it is named there. */
function Way({ provider }: { provider: AgentProvider }) {
  const { t } = useAdminLanguage();
  if (!provider.start && !provider.way) return null;
  return (
    <span className={styles.way}>
      {provider.start && (
        <a className="cms-text-link" href={provider.start.url} target="_blank" rel="noopener noreferrer">
          {provider.start.label}
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      )}
      {/* The spaces let the way break between two menus. */}
      {provider.way?.map(name => (
        <Fragment key={name}>
          {" "}
          <span>{t(name)}</span>
        </Fragment>
      ))}
    </span>
  );
}

/** The form of the other side, reduced to what has to be typed in. */
function Form({
  provider,
  site,
  address,
  pasted,
}: {
  provider: AgentProvider;
  site: string;
  address: string;
  pasted: boolean;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.form} data-pasted={pasted || undefined}>
      <p>
        {t("Name")}
        <span>{site}</span>
      </p>
      <p data-target="">
        {t("Adresse")}
        <span data-hint={t("hier einfügen")}>
          <em style={{ "--letters": address.length } as CSSProperties}>{address}</em>
        </span>
      </p>
      <p data-empty="">
        {t("Client-ID und Secret")}
        <span>{provider.app ? t("nur wenn danach gefragt wird") : t("bleibt leer")}</span>
      </p>
    </div>
  );
}
