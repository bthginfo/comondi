/**
 * English wording of the cart and checkout messages a customer can see. The shop code words them in German; the
 * storefront looks them up here on English pages. Messages about the shop's own set-up are left out on purpose and
 * fall back to a general sentence.
 */
export const COMMERCE_MESSAGES_EN: Record<string, string> = {
  "Bitte wähle ein bis 30 Produkte.": "Please choose between 1 and 30 products.",
  "Bitte prüfe Produkt, Variante und Menge.": "Please check the product, option and quantity.",
  "Es sind höchstens 20 Exemplare pro Variante möglich.": "You can order up to 20 of each option.",
  "Der Shop nimmt gerade keine neuen Bestellungen an.": "The shop is not taking new orders at the moment.",
  "Ein Produkt ist nicht mehr verfügbar. Bitte den Warenkorb aktualisieren.":
    "A product is no longer available. Please update your cart.",
  "Ein Produkt ist in dieser Menge nicht mehr verfügbar. Bitte aktualisiere den Warenkorb.":
    "A product is no longer available in this quantity. Please update your cart.",
  "Bitte eine Menge zwischen 1 und 20 wählen.": "Please choose a quantity between 1 and 20.",
  "Ein Produktpreis ist ungültig.": "The price of a product is not valid. Please contact the shop.",
  "Bitte eine verfügbare Variante wählen.": "Please choose an available option.",
  "Für ein Produkt fehlt die Steuerregel. Bitte den Shop kontaktieren.":
    "The tax details of a product are missing. Please contact the shop.",
  "Für die Versandkosten fehlt eine Steuerregel. Bitte den Shop kontaktieren.":
    "The tax details for shipping are missing. Please contact the shop.",
  "Bitte zuerst das Lieferland auswählen.": "Please select the country for delivery first.",
  "Bitte ein gültiges Lieferland wählen.": "Please choose a valid country for delivery.",
  "In dieses Land ist derzeit keine Lieferung eingerichtet.": "We do not currently deliver to this country.",
  "Die Bestellsumme muss zwischen 0,50 € und 999.999,99 € liegen.":
    "The order total must be between €0.50 and €999,999.99.",
  "Beispielprodukte können im Warenkorb ausprobiert werden.": "Sample products can only be tried out in the cart.",
  "Echte Zahlungen sind noch nicht vollständig eingerichtet. Es wurde keine neue Zahlung gestartet.":
    "Payments are not fully set up yet. No payment has been started.",
  "Diese angefangene Kasse gehört zu einem anderen Warenkorb.": "This checkout belongs to a different cart.",
  "Dieser Bestellschlüssel gehört zu einem anderen Warenkorb.": "This checkout belongs to a different cart.",
  "Die Kasse wurde noch nicht beendet.": "The checkout has not been closed yet.",
  "Die Kasse ist gerade nicht erreichbar. Bitte versuche es mit derselben Bestellung erneut.":
    "The checkout is not available right now. Please try again with the same order.",
  "Die Zahlungsanfrage konnte noch nicht bestätigt werden. Bitte dieselbe Kasse erneut öffnen; starte keine zweite Bestellung.":
    "The payment request could not be confirmed yet. Please open the same checkout again and do not place a second order.",
  "Die ursprüngliche Zahlungsanfrage muss vom Shop geprüft werden. Bitte keine zweite Bestellung starten; verwende deine Bestellnummer.":
    "The shop needs to check the original payment request. Please do not place a second order and refer to your order number.",
  "Diese ältere Kasse kann nicht sicher fortgesetzt werden. Bitte kontaktiere den Shop mit der Bestellnummer.":
    "This older checkout cannot be continued safely. Please contact the shop with your order number.",
  "Zu viele unterbrochene Kassen. Bitte verwende den vorhandenen Bestelllink oder kontaktiere den Shop. Die bisherigen Kassen wurden beibehalten.":
    "Too many interrupted checkouts. Please use your existing order link or contact the shop. Your earlier checkouts have been kept.",
  "Zu viele unterbrochene Kassen. Bitte verwende den vorhandenen Bestelllink oder kontaktiere den Shop, bevor du eine weitere Kasse startest. Deine bisherigen Kassen wurden beibehalten.":
    "Too many interrupted checkouts. Please use your existing order link or contact the shop before you start another one. Your earlier checkouts have been kept.",
  "Einige Produkte gibt es nur mit Versand, andere nur zur Abholung. Bitte bestelle sie getrennt.":
    "Some products can only be shipped, others only collected. Please order them separately.",
  "Ein Produkt im Warenkorb kann nicht abgeholt werden. Bitte wähle Versand.":
    "A product in your cart cannot be collected. Please choose shipping.",
  "Ein Produkt im Warenkorb gibt es nur zur Abholung. Bitte wähle Abholung.":
    "A product in your cart can only be collected. Please choose collection.",
  "Der Abholort ist noch nicht eingerichtet. Bitte den Shop kontaktieren.":
    "The place for collection is not set up yet. Please contact the shop.",
  "Bitte ergänze deine Rechnungsanschrift.": "Please complete your billing address.",
  "Der PayPal-Status konnte noch nicht bestätigt werden. Bitte öffne dieselbe Bestellung erneut.":
    "PayPal has not confirmed the status yet. Please open the same order again.",
  "Das Lieferland bei PayPal weicht vom Warenkorb ab. Bitte beende diese Kasse und wähle im Warenkorb das richtige Land. Es wurde nichts abgebucht.":
    "The delivery country at PayPal differs from your cart. Please close this checkout and choose the right country in your cart. You have not been charged.",
  "Bitte versuchen Sie es in einigen Minuten erneut.": "Please try again in a few minutes.",
};
