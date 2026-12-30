/**
 * The AI products the CMS names, each with the way into it. The ids are the anchors of /admin/agents (#claude, #chatgpt,
 * #gemini, #copilot, #entwickler). The names of menus belong to the providers and can change; the short way stands on
 * the page, the long one (`steps`, `notes`) in a fold below it.
 */
export type AgentProviderId = "claude" | "chatgpt" | "gemini" | "copilot" | "entwickler";
export interface AgentProvider {
  id: AgentProviderId;
  name: string;
  short: string;
  note: string;
  /** Where the way begins, as a link. */
  start?: { label: string; url: string };
  /** From there to the form that asks for the address. */
  way?: readonly string[];
  /** What to choose once the address is in. */
  then: string;
  /** The form asks for a client ID with secret; this is the name the CMS suggests for it. */
  app?: string;
  /** Text, or text with the address below it. */
  steps: readonly (string | { withAddress: string })[];
  notes: readonly string[];
}

export const AGENT_PROVIDERS: readonly AgentProvider[] = [
  {
    id: "claude",
    name: "Claude",
    short: "Claude",
    note: "Für claude.ai im Browser, die Desktop-App und die Smartphone-App. Sie brauchen keinen Schlüssel.",
    start: { label: "claude.ai", url: "https://claude.ai/customize/connectors" },
    way: ["Anpassen", "Connectors", "Hinzufügen", "Benutzerdefinierten Connector hinzufügen"],
    then: "Danach „Hinzufügen“ und „Verbinden“ wählen.",
    steps: [
      "Öffnen Sie claude.ai und wählen Sie „Anpassen“ → „Connectors“ (claude.ai/customize/connectors).",
      "Wählen Sie „+“ bzw. „Hinzufügen“ → „Benutzerdefinierten Connector hinzufügen“.",
      {
        withAddress:
          "Geben Sie einen Namen ein, zum Beispiel den Ihrer Website, und fügen Sie diese Adresse ein. Client-ID und Secret bleiben leer.",
      },
      "Wählen Sie „Hinzufügen“ und dann „Verbinden“. Es öffnet sich ein Fenster dieses CMS: Melden Sie sich bei Bedarf an, wählen Sie die Rechte und dann „Zugriff erlauben“.",
      "Fertig. Die Verbindung erscheint unter „Verbundene KIs“ und lässt sich dort jederzeit trennen. Im Chat schalten Sie den Connector über „+“ → „Connectors“ ein.",
    ],
    notes: [
      "Team- und Enterprise-Tarife: Ein Inhaber fügt den Connector unter „Organisationseinstellungen“ → „Connectors“ hinzu, danach verbindet sich jede Person selbst. Claude Code: siehe „Für Entwickler“.",
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    short: "ChatGPT",
    note: "Eigene Verbindungen gibt es in ChatGPT im Browser, je nach Tarif im Entwicklermodus. Bezeichnungen können sich ändern; maßgeblich sind die Angaben von OpenAI.",
    start: { label: "chatgpt.com", url: "https://chatgpt.com/" },
    way: ["Einstellungen", "Apps", "App erstellen"],
    then: "Bei Authentifizierung „OAuth“ wählen, dann „Verbinden“.",
    steps: [
      "Öffnen Sie chatgpt.com im Browser. Falls nötig: „Einstellungen“ → „Apps“ → „Erweiterte Einstellungen“ → „Entwicklermodus“ einschalten.",
      "Legen Sie eine eigene App mit MCP-Server an („+“ bzw. „App erstellen“, je nach Oberfläche auch unter chatgpt.com/plugins).",
      {
        withAddress:
          "Geben Sie einen Namen ein und als Server-Adresse diese Adresse. Authentifizierung: „OAuth“. Client-ID und Secret bleiben leer.",
      },
      "Bestätigen Sie den Hinweis und erstellen Sie die App. Wählen Sie „Verbinden“: Im Fenster dieses CMS wählen Sie die Rechte und dann „Zugriff erlauben“.",
      "Fertig. Die Verbindung erscheint unter „Verbundene KIs“ und lässt sich dort jederzeit trennen. Im Chat wählen Sie die App über „+“ oder „@“.",
    ],
    notes: [
      "ChatGPT fragt vor Änderungen nach Ihrer Bestätigung. Programme über die OpenAI-API: siehe „Für Entwickler“.",
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    short: "Gemini",
    note: "Eigene Verbindungen richtet bei Gemini Enterprise ein Administrator in der Google-Konsole ein. Gemini CLI und Gemini-API: siehe „Für Entwickler“.",
    then: "Verlangt die Google-Konsole Client-ID und Secret, legen Sie beides hier an.",
    app: "Gemini",
    steps: [
      "Öffnen Sie in der Google-Konsole die Einrichtung eigener Apps bzw. MCP-Server für Gemini.",
      { withAddress: "Legen Sie eine Verbindung mit dieser Adresse an." },
      "Findet Google die Anmeldung selbst, genügt die Adresse. Verlangt die Konsole Client-ID und Client-Secret, legen Sie unten eine OAuth-App an und tragen Sie dort die Weiterleitungsadresse (Redirect URI) aus der Google-Konsole ein.",
      "Tragen Sie Client-ID, Client-Secret und bei Bedarf die Adressen für die manuelle Einrichtung in Google ein.",
      "Beim ersten Verknüpfen öffnet sich dieses CMS: Rechte wählen und „Zugriff erlauben“. Fertig. Die Verbindung erscheint unter „Verbundene KIs“ und lässt sich dort jederzeit trennen.",
    ],
    notes: [],
  },
  {
    id: "copilot",
    name: "Microsoft Copilot",
    short: "Copilot",
    note: "Über Microsoft Copilot Studio in einem eigenen Agenten.",
    way: ["Tools", "Tool hinzufügen", "Neues Tool", "Model Context Protocol"],
    then: "Verlangt Copilot Studio Client-ID und Secret, legen Sie beides hier an.",
    app: "Copilot Studio",
    steps: [
      "Öffnen Sie in Copilot Studio Ihren Agenten → „Tools“ → „Tool hinzufügen“ → „Neues Tool“ → „Model Context Protocol“.",
      { withAddress: "Geben Sie Name und Beschreibung ein und als Server-URL diese Adresse." },
      "Authentifizierung „OAuth 2.0“: Versuchen Sie zuerst die dynamische Ermittlung. Verlangt Copilot Studio Client-ID und Secret („Manuell“), legen Sie unten eine OAuth-App an und übernehmen Sie Client-ID, Client-Secret, Autorisierungs-URL, Token-URL (auch als Refresh-URL) und Scopes.",
      "Nach „Erstellen“ zeigt Copilot Studio eine Rückruf-URL. Tragen Sie sie bei der OAuth-App unter „Rückleitungsadressen“ ein.",
      "Beim ersten Verbinden öffnet sich dieses CMS: Rechte wählen und „Zugriff erlauben“. Fertig. Die Verbindung erscheint unter „Verbundene KIs“ und lässt sich dort jederzeit trennen.",
    ],
    notes: [
      "Dieses CMS verlangt bei jeder Anmeldung PKCE (S256). Sendet ein Client kein PKCE, wird die Anmeldung abgelehnt.",
    ],
  },
  {
    id: "entwickler",
    name: "Andere / Entwickler",
    short: "Andere",
    note: "Programme, die die MCP-Anmeldung per OAuth beherrschen, brauchen nur die Adresse; die Freigabe erfolgt wie bei Claude in diesem CMS. Für Claude Code, Gemini CLI, die OpenAI- und Gemini-API und eigene Agenten erstellen Sie unter „Für Entwickler“ einen API-Schlüssel.",
    then: "Programme ohne eigene Anmeldung brauchen stattdessen einen Schlüssel.",
    steps: [],
    notes: [],
  },
];
