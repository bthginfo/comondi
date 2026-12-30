import { ComondiPublicSite } from "./comondi/comondi-public";
import { PublicSiteClient } from "./public-site-client";
import type { SiteViewProps } from "./site-view";

/** Public entry. Creator JavaScript and stylesheets load only when the creator module is enabled
 * (see creator-public-site.tsx); server rendering still lists them in the head. */
export function PublicSiteView(
  props: Pick<
    SiteViewProps,
    "page" | "site" | "cartHref" | "translations" | "home" | "year" | "consent" | "people" | "icons"
  >,
) {
  return props.page.sections.some(section => section.type.startsWith("comondi-")) ? (
    <ComondiPublicSite {...props} />
  ) : (
    <PublicSiteClient {...props} />
  );
}
