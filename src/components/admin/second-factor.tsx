"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download } from "lucide-react";
import { useAdminLanguage } from "./admin-language";
import { StateLine, useConfirmed } from "./admin-kit";
import { Button, Field, Input, Notice, api, errorMessage, formatDate } from "./admin-ui";
import { SignInCode } from "./sign-in-code";
import styles from "./second-factor.module.css";

type Status = { enabled: boolean; enabledAt: string | null; recoveryCodes: number };
type Setup = { secret: string; qr: string };
const base = "/api/admin/second-factor";
const post = <T,>(step: string, body: object) =>
  api<T>(`${base}/${step}`, { method: "POST", body: JSON.stringify(body) });

/** Second sign-in step of the signed-in account: set up with an authenticator app, renew recovery codes, switch off. */
export function SecondFactorForm({ className = "cms-form-section" }: { className?: string }) {
  const { t, language } = useAdminLanguage();
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [wish, setWish] = useState<"recovery" | "disable" | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    api<Status>(base)
      .then(setStatus)
      .catch(reason => setError(errorMessage(reason)));
  }, []);
  const clear = () => {
    setSetup(null);
    setWish(null);
    setPassword("");
    setCode("");
    setError("");
  };
  async function run(step: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(step);
    setError("");
    setNotice("");
    try {
      await action();
      setStatus(await api<Status>(base));
    } catch (reason) {
      setError(errorMessage(reason));
      // What has to be typed again: the code while the app is being set up, otherwise the password comes first.
      const field = form.current?.elements.namedItem(step === "enable" ? "code" : "second-factor-password");
      if (field instanceof HTMLInputElement) requestAnimationFrame(() => field.select());
    } finally {
      setBusy("");
    }
  }
  const begin = () =>
    run("setup", async () => {
      setSetup(await post<Setup>("setup", { currentPassword: password }));
      setPassword("");
    });
  const enable = () =>
    run("enable", async () => {
      const result = await post<{ recoveryCodes: string[] }>("enable", { code });
      clear();
      setCodes(result.recoveryCodes);
    });
  const renew = () =>
    run("recovery", async () => {
      const result = await post<{ recoveryCodes: string[] }>("recovery", { currentPassword: password, code });
      clear();
      setCodes(result.recoveryCodes);
    });
  const disable = () =>
    run("disable", async () => {
      await post("disable", { currentPassword: password, code });
      clear();
      setNotice("Die Anmeldung in zwei Schritten ist ausgeschaltet.");
    });
  const passwordField = (
    <Field label={t("Aktuelles Passwort")}>
      <Input
        type="password"
        name="second-factor-password"
        autoComplete="current-password"
        value={password}
        onChange={event => setPassword(event.target.value)}
      />
    </Field>
  );
  const ready = password && code.trim().length >= 6;
  return (
    <form
      ref={form}
      className={`${className} ${styles.form}`}
      method="post"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        if (setup) void enable();
        else if (wish === "recovery" && ready) void renew();
        else if (status && !status.enabled && password) void begin();
      }}
    >
      <h3>{t("Anmeldung in zwei Schritten")}</h3>
      {!setup && !codes && (
        <p>
          {t(
            "Nach dem Passwort fragt die Anmeldung nach einem Code aus einer App auf Ihrem Smartphone. Ein gestohlenes Passwort reicht dann nicht mehr.",
          )}
        </p>
      )}
      {status && !status.enabled && !setup && !codes && (
        <div className={styles.begin}>
          {passwordField}
          <Button type="submit" variant="primary" busy={busy === "setup"} disabled={!password}>
            {t("Einrichten")}
          </Button>
        </div>
      )}
      {setup && (
        <div className={styles.setup}>
          <img
            width={196}
            height={196}
            alt={t("QR-Code für die Authenticator-App")}
            src={"data:image/svg+xml;utf8," + encodeURIComponent(setup.qr)}
          />
          <div className={styles.fields}>
            <p>{t("Scannen Sie das Bild mit Ihrer Authenticator-App. Sie zeigt danach sechs Ziffern.")}</p>
            <SetupKey secret={setup.secret} />
            <SignInCode code={code} onCode={setCode} onComplete={() => void enable()} recovery={false} />
            <div className={styles.actions}>
              <Button type="submit" variant="primary" busy={busy === "enable"} disabled={code.trim().length < 6}>
                {t("Einschalten")}
              </Button>
              <Button variant="quiet" disabled={Boolean(busy)} onClick={clear}>
                {t("Abbrechen")}
              </Button>
            </div>
          </div>
        </div>
      )}
      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}
      {status?.enabled && !codes && (
        <>
          <p className={styles.state}>
            <StateLine tone={status.recoveryCodes > 2 ? "online" : "waiting"}>
              {t("Eingeschaltet seit {p1}.", { p1: formatDate(status.enabledAt, false, language) })}
            </StateLine>{" "}
            {status.recoveryCodes === 0
              ? t("Es ist kein Notfallcode mehr übrig.")
              : status.recoveryCodes === 1
                ? t("Ein Notfallcode ist noch übrig.")
                : t("{p1} Notfallcodes sind noch übrig.", { p1: status.recoveryCodes })}
          </p>
          {wish ? (
            <div className={styles.fields}>
              <p>
                {wish === "recovery"
                  ? t("Die alten Notfallcodes gelten danach nicht mehr.")
                  : t("Danach genügt wieder das Passwort. Ihre anderen Geräte werden abgemeldet.")}
              </p>
              {passwordField}
              <SignInCode code={code} onCode={setCode} />
              <div className={styles.actions}>
                {wish === "recovery" ? (
                  <Button type="submit" variant="primary" busy={busy === "recovery"} disabled={!ready}>
                    {t("Neue Notfallcodes erzeugen")}
                  </Button>
                ) : (
                  <Button variant="danger" busy={busy === "disable"} disabled={!ready} onClick={() => void disable()}>
                    {t("Ausschalten")}
                  </Button>
                )}
                <Button variant="quiet" disabled={Boolean(busy)} onClick={clear}>
                  {t("Abbrechen")}
                </Button>
              </div>
            </div>
          ) : (
            <div className={styles.actions}>
              <Button onClick={() => setWish("recovery")}>{t("Neue Notfallcodes")}</Button>
              <Button variant="quiet" onClick={() => setWish("disable")}>
                {t("Ausschalten")}
              </Button>
            </div>
          )}
        </>
      )}
      {error && <Notice tone="error">{t(error)}</Notice>}
      {notice && <Notice tone="success">{t(notice)}</Notice>}
    </form>
  );
}

/** For an app on this same phone, which cannot scan its own screen, and for typing the key by hand. */
function SetupKey({ secret }: { secret: string }) {
  const { t } = useAdminLanguage();
  const [copied, confirm] = useConfirmed();
  const spaced = secret.replace(/(.{4})/g, "$1 ").trim();
  return (
    <div className={styles.key}>
      <span>{t("Läuft die App auf diesem Gerät? Dann fügen Sie dort den Schlüssel ein.")}</span>
      <code>{spaced}</code>
      <Button
        size="small"
        done={copied}
        doneLabel={t("Kopiert")}
        onClick={() =>
          navigator.clipboard?.writeText(secret).then(
            () => confirm(t("Kopiert")),
            () => undefined,
          )
        }
      >
        <Copy size={15} aria-hidden="true" />
        {t("Kopieren")}
      </Button>
    </div>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useAdminLanguage();
  const [copied, confirm] = useConfirmed();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const download = () => {
    const url = URL.createObjectURL(new Blob([codes.join("\n") + "\n"], { type: "text/plain;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "notfallcodes.txt" });
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className={styles.codes} aria-labelledby="second-factor-codes">
      <h4 id="second-factor-codes" ref={title} tabIndex={-1}>
        {t("Bewahren Sie diese Notfallcodes auf.")}
      </h4>
      <p>
        {t(
          "Jeder gilt einmal und ersetzt den Code aus der App, wenn das Smartphone fehlt. Sie stehen nur jetzt hier, am besten liegen sie getrennt vom Passwort.",
        )}
      </p>
      <ul>
        {codes.map(code => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Button
          done={copied}
          doneLabel={t("Kopiert")}
          onClick={() =>
            navigator.clipboard?.writeText(codes.join("\n")).then(
              () => confirm(t("Kopiert")),
              () => undefined,
            )
          }
        >
          <Copy size={16} aria-hidden="true" />
          {t("Kopieren")}
        </Button>
        <Button onClick={download}>
          <Download size={16} aria-hidden="true" />
          {t("Als Datei sichern")}
        </Button>
        <Button variant="quiet" onClick={onDone}>
          {t("Ich habe sie aufbewahrt")}
        </Button>
      </div>
    </section>
  );
}
