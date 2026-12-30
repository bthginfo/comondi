// How the planner speaks about a post: what happens with it, in one short sentence.

import { effectiveDelivery, type PublicationRecord } from "@/lib/social/publishing/model";
import { presentation } from "@/lib/social/publishing/planner-view";

/** German source texts; the component translates them. */
export function stateWords(item: PublicationRecord): string {
  const manual = effectiveDelivery(item) === "manual";
  switch (item.status) {
    case "manual_planned":
      return item.scheduledAt ? "Sie posten selbst" : "Idee";
    case "manual_completed":
      return "Von Ihnen veröffentlicht";
    case "published":
      return "Veröffentlicht";
    case "draft":
      return manual && !item.scheduledAt ? "Idee" : "Entwurf";
    case "prepared":
      return "Wartet auf Ihre Freigabe";
    case "scheduling":
      return item.approval ? "Freigegeben" : "Wird vorgemerkt";
    case "scheduled":
      return "Geht automatisch raus";
    case "processing":
      return "Wird gerade gesendet";
    case "awaiting_platform":
      return "Liegt in Ihrer TikTok-Inbox";
    case "needs_review":
      return "Bitte prüfen";
    case "failed":
      return "Nicht gesendet";
    case "cancelled":
      return "Gestoppt";
    default:
      return presentation(item).label;
  }
}
/** Posts that may change their day: nothing has been sent yet. */
export const movable = (item: PublicationRecord) =>
  !["published", "manual_completed", "awaiting_platform", "processing"].includes(item.status) &&
  !item.lease &&
  !item.process.publishStartedAt;

/** When a post goes out, as it stands in the two fields: local time, and the hour on its own. */
export interface PostTime {
  /** "2027-01-07T14:30", or empty without a day. */
  wall: string;
  hour: string;
}
export const postTime = (wall: string): PostTime => ({ wall, hour: wall.slice(11) });
/** The hour outlives a day that is empty for a moment: date fields say so while somebody types. */
export const withDay = (now: PostTime, day: string): PostTime =>
  day ? postTime(`${day}T${now.hour || "10:00"}`) : { wall: "", hour: now.hour };
export const withHour = (now: PostTime, hour: string): PostTime =>
  hour && now.wall ? postTime(`${now.wall.slice(0, 10)}T${hour}`) : now;
