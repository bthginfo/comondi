"use client";

import { useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import type { Group, NewsletterCommand, SubscriberView, Workspace } from "@/lib/newsletter/model";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Modal, Toggle, errorMessage } from "../admin-ui";
import { AreaTools, MoreMenu, Segments } from "../area/area";
import { localeOf, spokenTime } from "../area/words";
import { CopyLine } from "../connections/copy";
import { readersOf } from "./issues";
import styles from "./newsletter.module.css";

type Status = SubscriberView["status"];
const AT_ONCE = 60;

/** Everybody who reads along, waits for the confirmation or has left; beside them the groups an issue can go to. */
export function Readers({
  data,
  run,
  say,
  onSetup,
}: {
  data: Workspace;
  run: (command: NewsletterCommand) => Promise<Workspace>;
  say: (text: string, action?: () => void, error?: boolean, label?: string) => void;
  onSetup: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [status, setStatus] = useState<Status>("confirmed");
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [limit, setLimit] = useState(AT_ONCE);
  const [leaving, setLeaving] = useState<SubscriberView | null>(null);
  const [editing, setEditing] = useState<Group | null>(null);
  const [ending, setEnding] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);

  const count = (wanted: Status) => data.subscribers.filter(person => person.status === wanted).length;
  const words = search.trim().toLowerCase();
  const found = data.subscribers
    .filter(
      person =>
        (words ? person.email.includes(words) : person.status === status) &&
        (!group || words || person.groupIds.includes(group)),
    )
    .sort((first, second) => first.email.localeCompare(second.email, localeOf(language)));
  const nameOf = (id: string) => data.groups.find(item => item.id === id)?.name;
  const chosen = data.groups.find(item => item.id === group);

  async function act(command: NewsletterCommand, after?: () => void) {
    setBusy(true);
    try {
      await run(command);
      after?.();
    } catch (error) {
      say(errorMessage(error, t), undefined, true);
    } finally {
      setBusy(false);
    }
  }
  const state = (person: SubscriberView) =>
    person.status === "confirmed"
      ? person.groupIds.map(nameOf).filter(Boolean).join(", ")
      : person.status === "pending"
        ? t("Wartet auf die Bestätigung")
        : t("Abgemeldet");
  return (
    <div className={styles.readers} data-help="newsletter-audience">
      <aside className={styles.groups}>
        <h2>{t("Gruppen")}</h2>
        {data.groups.length === 0 ? (
          <p>{t("Mit Gruppen geht eine Ausgabe nur an einen Teil Ihrer Leser, zum Beispiel an Stammgäste.")}</p>
        ) : (
          <ul>
            {data.groups.map(item => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={group === item.id}
                  onClick={() => {
                    setGroup(group === item.id ? null : item.id);
                    setStatus("confirmed");
                    setSearch("");
                    setSearching(false);
                  }}
                >
                  <span>{item.name}</span>
                  <small>{readersOf(data.subscribers, [item.id]).length}</small>
                </button>
                <MoreMenu
                  label={t("Mehr zu „{0}“", { 0: item.name })}
                  items={[
                    { label: t("Bearbeiten"), icon: Pencil, onSelect: () => setEditing(item) },
                    {
                      label: t("Gruppe löschen"),
                      icon: Trash2,
                      danger: true,
                      separated: true,
                      onSelect: () => setEnding(item),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
        <Button
          size="small"
          onClick={() => setEditing({ id: crypto.randomUUID(), revision: 0, name: "", public: false })}
        >
          <Plus size={16} strokeWidth={1.9} aria-hidden="true" />
          {t("Neue Gruppe")}
        </Button>
      </aside>
      <div className={styles.people}>
        {data.subscribers.length > 0 && (
          <AreaTools
            search={{
              value: search,
              onChange: value => {
                setSearch(value);
                setLimit(AT_ONCE);
              },
              label: t("Adresse suchen"),
              placeholder: t("Adresse suchen"),
              open: searching,
              onOpen: setSearching,
            }}
          >
            <Segments
              label={t("Leser")}
              value={status}
              options={[
                { value: "confirmed", label: t("Lesen mit"), count: count("confirmed") },
                { value: "pending", label: t("Warten"), count: count("pending") },
                { value: "unsubscribed", label: t("Abgemeldet"), count: count("unsubscribed") },
              ]}
              onChange={value => {
                setStatus(value);
                setLimit(AT_ONCE);
                setOpened(null);
                if (value !== "confirmed") setGroup(null);
              }}
            />
          </AreaTools>
        )}
        {chosen && !words && (
          <p className={styles.only}>
            {t("Nur die Gruppe „{0}“.", { 0: chosen.name })}{" "}
            <button type="button" onClick={() => setGroup(null)}>
              {t("Alle zeigen")}
            </button>
          </p>
        )}
        {found.length > 0 ? (
          <ul className={styles.person}>
            {found.slice(0, limit).map(person => (
              <li key={person.id}>
                <button
                  type="button"
                  aria-expanded={opened === person.id}
                  onClick={() => setOpened(opened === person.id ? null : person.id)}
                >
                  <strong>{person.email}</strong>
                  <span>{state(person)}</span>
                  <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
                </button>
                {opened === person.id && (
                  <div className={styles.details}>
                    <p>
                      {person.confirmedAt
                        ? t("Hat {time} zugestimmt, auf der Seite {page}.", {
                            time: spokenTime(person.confirmedAt, language),
                            page: person.source || "/",
                          })
                        : t(
                            "Hat die Mail mit dem Bestätigungslink bekommen. Ohne Bestätigung verschwindet die Adresse nach 48 Stunden.",
                          )}
                      {person.unsubscribedAt &&
                        " " + t("Abgemeldet {time}.", { time: spokenTime(person.unsubscribedAt, language) })}
                      {person.version && " " + t("Wortlaut der Zustimmung: {version}.", { version: person.version })}
                    </p>
                    {person.status === "confirmed" && data.groups.length > 0 && (
                      <div className={styles.chips} role="group" aria-label={t("Gruppen von {0}", { 0: person.email })}>
                        {data.groups.map(item => {
                          const member = person.groupIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={member}
                              disabled={busy}
                              onClick={() =>
                                void act({
                                  action: "subscriber-groups",
                                  id: person.id,
                                  revision: person.revision,
                                  groupIds: member
                                    ? person.groupIds.filter(id => id !== item.id)
                                    : [...person.groupIds, item.id],
                                })
                              }
                            >
                              {member && <Check size={15} strokeWidth={2.2} aria-hidden="true" />}
                              {item.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <Button size="small" onClick={() => setLeaving(person)}>
                      {t("Adresse löschen")}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.nobody}>
            {words
              ? t("Keine Adresse passt zu „{0}“.", { 0: search.trim() })
              : data.subscribers.length === 0
                ? t("Sobald sich jemand auf Ihrer Website anmeldet und die Mail bestätigt, steht die Adresse hier.")
                : status === "pending"
                  ? t("Alle haben ihre Anmeldung bestätigt.")
                  : status === "unsubscribed"
                    ? t("Bisher hat sich niemand abgemeldet.")
                    : t("In dieser Auswahl liest noch niemand mit.")}{" "}
            {data.subscribers.length === 0 && (
              <button type="button" onClick={onSetup}>
                {t("Zur Einrichtung")}
              </button>
            )}
          </p>
        )}
        {found.length > limit && (
          <Button size="small" onClick={() => setLimit(limit + 200)}>
            {t("Weitere Adressen anzeigen")}
          </Button>
        )}
      </div>
      {leaving && (
        <Modal
          title={t("Adresse löschen?")}
          busy={busy}
          onClose={() => setLeaving(null)}
          footer={
            <>
              <Button disabled={busy} onClick={() => setLeaving(null)}>
                {t("Behalten")}
              </Button>
              <Button
                variant="danger"
                busy={busy}
                onClick={() =>
                  void act({ action: "remove-subscriber", id: leaving.id, revision: leaving.revision }, () => {
                    setLeaving(null);
                    say(t("Adresse gelöscht."));
                  })
                }
              >
                {t("Löschen")}
              </Button>
            </>
          }
        >
          <p>
            {t(
              "{email} und der Nachweis der Zustimmung sind dann weg. Wer wieder mitlesen möchte, meldet sich neu an.",
              {
                email: leaving.email,
              },
            )}
          </p>
        </Modal>
      )}
      {ending && (
        <Modal
          title={t("„{0}“ löschen?", { 0: ending.name })}
          busy={busy}
          onClose={() => setEnding(null)}
          footer={
            <>
              <Button disabled={busy} onClick={() => setEnding(null)}>
                {t("Behalten")}
              </Button>
              <Button
                variant="danger"
                busy={busy}
                onClick={() =>
                  void act({ action: "remove-group", id: ending.id, revision: ending.revision }, () => {
                    if (group === ending.id) setGroup(null);
                    say(t("Gruppe gelöscht."));
                  }).then(() => setEnding(null))
                }
              >
                {t("Löschen")}
              </Button>
            </>
          }
        >
          <p>{t("Die Adressen bleiben und lesen weiter mit, nur ihre Zuordnung zu dieser Gruppe geht verloren.")}</p>
        </Modal>
      )}
      {editing && (
        <GroupForm
          group={editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={next => void act({ action: "group", group: next }, () => setEditing(null))}
        />
      )}
    </div>
  );
}

function GroupForm({
  group,
  busy,
  onClose,
  onSave,
}: {
  group: Group;
  busy: boolean;
  onClose: () => void;
  onSave: (group: Group) => void;
}) {
  const { t } = useAdminLanguage();
  const [name, setName] = useState(group.name);
  const [open, setOpen] = useState(group.public);
  const dirty = name.trim() !== group.name || open !== group.public;
  return (
    <Modal title={t(group.revision ? "Gruppe bearbeiten" : "Neue Gruppe")} dirty={dirty} busy={busy} onClose={onClose}>
      <form
        className={styles.groupForm}
        onSubmit={event => {
          event.preventDefault();
          if (name.trim()) onSave({ ...group, name: name.trim(), public: open });
        }}
      >
        <Field label={t("Name")}>
          <Input value={name} maxLength={72} required autoFocus onChange={event => setName(event.target.value)} />
        </Field>
        <Toggle
          label={t("Anmeldung auf der Website möglich")}
          hint={t("Dann nimmt ein Abschnitt „Newsletter-Anmeldung“ neue Leser gleich in diese Gruppe auf.")}
          checked={open}
          onChange={setOpen}
        />
        {open && group.revision > 0 && <CopyLine label={t("Kennung für den Anmelde-Abschnitt")} value={group.id} />}
        <div className={styles.row}>
          <Button type="submit" variant="primary" busy={busy} disabled={!name.trim() || (!dirty && group.revision > 0)}>
            {t(group.revision ? "Sichern" : "Gruppe anlegen")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
