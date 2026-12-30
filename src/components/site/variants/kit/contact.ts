import { isContactPage } from "../../site-language";
import type { SiteConfig } from "@/lib/types";

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
export const mailHref = (email: string) => `mailto:${email.trim()}`;
/** Opens the route in the map app of the phone, or in the browser. Nothing is loaded before the tap. */
export const routeHref = (site: Pick<SiteConfig, "address" | "postalCode" | "city">) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    [site.address, [site.postalCode, site.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
  )}`;

/** The ways to reach a business, only as far as the settings name them. */
export function reach(site: SiteConfig) {
  const phone = site.phone?.trim();
  const email = site.email?.trim();
  const street = site.address?.trim();
  const page = site.navigation.find(item => isContactPage(item.href));
  return {
    phone: phone ? { label: phone, href: telHref(phone) } : undefined,
    email: email ? { label: email, href: mailHref(email) } : undefined,
    route: street ? { label: street, href: routeHref(site) } : undefined,
    page,
  };
}
/** Whether an address leads to this page, with or without a topic for the form (`?thema=`) or a place on it (`#`). */
export const samePath = (href: string, slug: string) =>
  href.replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "") === slug.replace(/^\/+|\/+$/g, "");
