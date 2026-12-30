import { decisionMessage, type Booking } from "@/lib/reservations/model";

/** The prepared answer in the own mail programme; before a decision only the address. */
export function answerHref(booking: Booking, brand: string) {
  const to = `mailto:${encodeURIComponent(booking.email)}`;
  if (booking.status === "pending") return to;
  const { subject, text } = decisionMessage(booking, brand);
  return `${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

const STUCK = 600_000;
/** Whether the server can try to send the message about a decision (again). */
export const canSend = (booking: Booking, smtp: boolean, now: number) =>
  smtp &&
  booking.status !== "pending" &&
  (booking.delivery?.status === "failed" ||
    booking.delivery?.status === "unconfigured" ||
    (booking.delivery?.status === "sending" && now - Date.parse(booking.delivery.at) > STUCK));

/** Decided, but the guest has not heard about it from the website. */
export const untold = (booking: Booking) => booking.status !== "pending" && booking.delivery?.status !== "sent";
