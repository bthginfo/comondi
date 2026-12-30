import type { AssistantProposal, AssistantRequest } from "../../assistant/model";
import { connectionHelpProposal } from "../../social/connectors/setup-assistant";

export type AssistantHelpTopic = "cms" | "inquiries" | "shop" | "social";
export interface AssistantHelpFacts {
  pageCount?: number;
  inquiries?: {
    total: number;
    new: number;
    inProgress: number;
    done: number;
    spam: number;
    recent?: { subject: string; status: string }[];
  };
  shop?: {
    enabled: boolean;
    products: number;
    activeProducts: number;
    orders: number;
    unfulfilledPaid: number;
    paymentProvider?: "stripe" | "paypal";
    paymentCredentials: boolean;
    paymentsEnabled: boolean;
  };
  social?: {
    available: boolean;
    studioEnabled: boolean;
    plannerEnabled: boolean;
    storedConnected: number;
    storedExpired: number;
  };
}
export function assistantHelpTopic(request: AssistantRequest): AssistantHelpTopic {
  if (request.context.helpTopic && request.context.helpTopic !== "cms") return request.context.helpTopic;
  const prompt = request.prompt.toLocaleLowerCase("de");
  return /instagram|tiktok|youtube|social|kan[aä]l|verbinden/.test(prompt)
    ? "social"
    : /shop|produkt|bestellung|zahlung|bestand/.test(prompt)
      ? "shop"
      : /anfrag|postfach|nachricht/.test(prompt)
        ? "inquiries"
        : request.context.helpTopic || "cms";
}
export function summarizeAssistantInquiries(
  inquiries: readonly { subject: string; status: string; createdAt: string }[],
): NonNullable<AssistantHelpFacts["inquiries"]> {
  const subject = (value: string) =>
    value
      .replace(/<[^>]*>/g, "")
      .replace(/[<>]/g, "")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[E-Mail-Adresse]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140) || "Anfrage ohne Betreff";
  const labels: Record<string, string> = {
    new: "Neu",
    "in-progress": "In Bearbeitung",
    done: "Erledigt",
    spam: "Spam",
  };
  return {
    total: inquiries.length,
    new: inquiries.filter(item => item.status === "new").length,
    inProgress: inquiries.filter(item => item.status === "in-progress").length,
    done: inquiries.filter(item => item.status === "done").length,
    spam: inquiries.filter(item => item.status === "spam").length,
    recent: [...inquiries]
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
      .slice(0, 5)
      .map(item => ({ subject: subject(item.subject), status: labels[item.status] || "Unbekannter Status" })),
  };
}

/** Factual native help is deliberately separate from generation and never needs an AI key. */
export function guidedAssistantHelp(
  request: AssistantRequest,
  facts: AssistantHelpFacts,
): Extract<AssistantProposal, { kind: "help" }> {
  const topic = assistantHelpTopic(request),
    du = request.context.addressing === "du";
  const summary =
    "Aus dem aktuellen gespeicherten CMS-Stand. Diese Hilfe liest nur; sie verändert und versendet nichts.";
  if (topic === "inquiries") {
    const counts = facts.inquiries;
    if (!counts) throw new Error("Der aktuelle Anfragenstand fehlt.");
    const recent = counts.recent?.length
      ? "\n\nZuletzt eingegangen:\n" + counts.recent.map(item => `• ${item.subject} · ${item.status}`).join("\n")
      : "";
    return {
      kind: "help",
      title: "Ihr Postfach im Überblick",
      summary,
      answer: `Im aktuell abrufbaren Postfach stehen ${counts.total} Anfragen: ${counts.new} neu, ${counts.inProgress} in Bearbeitung, ${counts.done} erledigt und ${counts.spam} als Spam markiert.${recent}\n\n${du ? "Öffne" : "Öffnen Sie"} „Anfragen“, um eine Nachricht zu lesen, ihren Status zu setzen oder eine interne Notiz zu speichern. Die Übersicht folgt der Aufbewahrungsfrist und dem Abfragelimit des Postfachs. Namen, Kontaktfelder, Nachrichtentexte und Notizen werden für diese Übersicht nicht verwendet. Es werden keine Anfragedaten an einen KI-Anbieter übertragen.`,
      actions: [{ id: "inquiries", label: "Anfragen öffnen" }],
    };
  }
  if (topic === "shop") {
    const shop = facts.shop;
    if (!shop) throw new Error("Der aktuelle Shop-Stand fehlt.");
    const provider = shop.paymentProvider === "paypal" ? "PayPal" : "Stripe";
    const payment = shop.paymentCredentials
      ? `Ein ${provider}-Zugang und die Angaben zum Webhook sind hinterlegt. Das bestätigt noch keine erfolgreiche Anbieterprüfung oder Testzahlung.`
      : `${provider}-Zugang oder Angaben zum Webhook fehlen noch. Die technische Zahlungsanbindung muss separat eingerichtet werden.`;
    return {
      kind: "help",
      title: "Produkte und Bestellungen prüfen",
      summary,
      answer: `Der gespeicherte Shop ist ${shop.enabled ? "eingeschaltet" : "ausgeschaltet"}. Es gibt ${shop.products} Produkte, davon ${shop.activeProducts} aktiv, und ${shop.orders} gespeicherte Bestellungen. ${shop.unfulfilledPaid} bezahlte Bestellungen warten laut lokalem Stand auf die Erfüllung.\n\n${payment} Der serverseitige Zahlungsschalter ist ${shop.paymentsEnabled ? "gesetzt" : "aus"}.\n\n${du ? "Prüfe" : "Prüfen Sie"} im Shop Preise, Varianten, Bestand und Lieferangaben. Eine Rückerstattung, Preisänderung oder Versandbestätigung nimmt diese Hilfe nicht vor.`,
      actions: [
        { id: "shop", label: "Shop prüfen" },
        { id: "settings", label: "Einrichtung ansehen" },
      ],
    };
  }
  if (topic === "social") {
    const social = facts.social;
    if (!social) throw new Error("Der aktuelle Social-Stand fehlt.");
    if (!social.available)
      return {
        kind: "help",
        title: "Social-Anbindung vorbereiten",
        summary,
        answer:
          "Dieses CMS besitzt noch keinen eigenen Post-Planer mit Konto-Connectoren. Eine Verbindung zu Instagram, TikTok oder anderen Kanälen ist hier deshalb noch nicht eingerichtet. Die Websitebetreuung kann das optionale Social-Studio und den Post-Planer aus der aktuellen Vorlage ergänzen. Externe Website-Embeds sind eine andere Funktion. Zugangsdaten gehören niemals in Seiteninhalte.",
        actions: [{ id: "settings", label: "CMS-Einstellungen öffnen" }],
      };
    if (!social.studioEnabled || !social.plannerEnabled)
      return {
        kind: "help",
        title: "Den Post-Planer einschalten",
        summary,
        answer:
          "Social-Studio und Post-Planer sind noch nicht beide im gespeicherten CMS-Entwurf eingeschaltet. Das geht unter „Einstellungen“ → „Funktionen“, danach „Sichern“. Das verbindet noch kein Konto und veröffentlicht keinen Beitrag. Anschließend führt „Kanäle verbinden“ im Post-Planer durch die eigene Anbieter-Einrichtung.",
        actions: [{ id: "settings", label: "Module einrichten" }],
      };
    if (request.context.connectionHelp) return connectionHelpProposal(request.context.connectionHelp);
    return {
      kind: "help",
      title: "Ihre Social-Kanäle verbinden",
      summary,
      answer: `In den aktuell abrufbaren CMS-Datensätzen sind ${social.storedConnected} Zugänge als verbunden und ${social.storedExpired} als abgelaufen gespeichert. Dies ist keine neue Live-Prüfung beim Anbieter.\n\n${du ? "Öffne" : "Öffnen Sie"} im Post-Planer „Kanäle verbinden“. Die Anleitung zeigt das passende Developer-Portal, benötigte Rechte und die eigene Rücksprungadresse. Bei OAuth erfolgt die Anmeldung beim Anbieter; anschließend wird das bestätigte Zielkonto ausgewählt. Bluesky verwendet ein vorgesehenes App-Passwort. Der Assistent überspringt keine Zustimmung und erhält keine Zugangsdaten.\n\nPlanen funktioniert ohne automatische Veröffentlichung. TikTok-Videos werden zur abschließenden Freigabe in TikTok übergeben.`,
      actions: [
        { id: "social", label: "Post-Planer öffnen" },
        { id: "settings", label: "Module prüfen" },
      ],
    };
  }
  const prompt = request.prompt.toLocaleLowerCase("de"),
    start = du ? "Öffne" : "Öffnen Sie";
  if (/seo|suchmasch|seitentitel|metadaten|google/.test(prompt))
    return {
      kind: "help",
      title: "Seitentitel und Suchergebnis",
      summary,
      answer: `${start} „Website“ und dort die gewünschte Seite. Unter „Seite einrichten“ stehen Titel und Beschreibung für Google, dazu die Adresse der Seite. Wer die Adresse ändert, prüft auch die Links, die dorthin führen. „Sichern“ behält die Änderung als Entwurf, „Veröffentlichen“ stellt sie online. Einen bestimmten Platz bei Google kann das CMS nicht garantieren.`,
      actions: [{ id: "pages", label: "Zur Seite" }],
    };
  if (/bild|foto|medien|alt.?text|hochlad/.test(prompt))
    return {
      kind: "help",
      title: "Bilder im Seiteneditor ändern",
      summary,
      answer: `${start} „Website“ und dort die Seite, dann ein Klick auf das Bild. „Ersetzen“ zeigt die Bilder aus „Medien“, dort lässt sich auch ein eigenes Bild hochladen. „Ausschnitt“ bestimmt, was zu sehen ist, „Beschreibung“ sagt es Menschen, die das Bild nicht sehen, und Suchmaschinen. „Sichern“ behält das neue Bild als Entwurf, „Veröffentlichen“ stellt es online.`,
      actions: [{ id: "pages", label: "Zur Seite" }],
    };
  if (/farbe|design|schrift|logo|gestaltung/.test(prompt))
    return {
      kind: "help",
      title: "Die Gestaltung anpassen",
      summary,
      answer: `${start} „Website“ → „Design“. Dort stehen Farben, Schriften, Formen und das Logo, jede Änderung ist sofort an der eigenen Seite zu sehen. Einzelne Abschnitte haben im Editor zusätzlich eigene Farben. Ein Blick auf die Handyansicht lohnt sich vor dem Veröffentlichen. „Sichern“ behält die Änderung als Entwurf, „Veröffentlichen“ stellt sie online.`,
      actions: [{ id: "design", label: "Design öffnen" }],
    };
  if (/speicher|veröffent|online|rückgängig|entwurf/.test(prompt))
    return {
      kind: "help",
      title: "Entwurf und Veröffentlichung",
      summary,
      answer:
        "„Sichern“ behält den aktuellen Stand als Entwurf im CMS. Die öffentliche Website bleibt dabei unverändert. Erst „Veröffentlichen“ stellt ihn online. „Rückgängig“ nimmt die letzten Schritte zurück, und unter „Verlauf“ kommt eine frühere Veröffentlichung als neuer Entwurf zurück. Ein KI-Vorschlag wird weder von selbst gesichert noch veröffentlicht.",
      actions: [{ id: "pages", label: "Entwurf ansehen" }],
    };
  if (/section|abschnitt|seite.*(anleg|erstell|neu)|aufbau/.test(prompt))
    return {
      kind: "help",
      title: "Seiten und Abschnitte aufbauen",
      summary,
      answer: `${start} „Website“. „Neue Seite“ schlägt fertige Seiten vor und legt die gewählte im Entwurf an. Auf einer Seite öffnet das Plus zwischen zwei Abschnitten oder „Abschnitt einfügen“ unter „Aufbau“ die Bibliothek. Abschnitte lassen sich umsortieren, ausblenden und direkt auf der Seite bearbeiten. Der Assistent kann einen Aufbau aus Text-Abschnitten vorschlagen, den ${du ? "du prüfst" : "Sie prüfen"}. Menü, „Sichern“ und „Veröffentlichen“ bleiben eigene Schritte.`,
      actions: [{ id: "pages", label: "Zur Seite" }],
    };
  return {
    kind: "help",
    title: "So arbeiten Sie mit dem CMS",
    summary,
    answer: `Der gespeicherte Entwurf enthält ${facts.pageCount ?? 0} Seiten. ${du ? "Wähle" : "Wählen Sie"} unter „Website“ eine Seite und ${du ? "klicke" : "klicken Sie"} auf das, was sich ändern soll. Texte lassen sich direkt auf der Seite schreiben.\n\n„Sichern“ behält den Entwurf. Erst „Veröffentlichen“ ändert die öffentliche Website. „Rückgängig“ nimmt die letzten Schritte zurück. Der Assistent kann einen ausgewählten Text überarbeiten und den Aufbau einer neuen Seite vorschlagen. Vor der Übernahme werden Inhalt und Adresse geprüft; Menü, „Sichern“ und „Veröffentlichen“ bleiben eigene Schritte.`,
    actions: [
      { id: "pages", label: "Zur Website" },
      { id: "settings", label: "Einstellungen öffnen" },
    ],
  };
}
