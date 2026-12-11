import { digest } from "./security";

/** Counts one attempt for a key and rejects with status 429 once `max` is exceeded in the window, like `rateLimit` in db.ts. */
export type CountAttempt = (key: string, max: number, windowSeconds: number) => Promise<void>;
export const contactRepeatWindowSeconds = 60 * 60;
type ContactMessage = { email: string; subject: string; message: string };

/** The same inquiry as a person reads it: letter case, spacing and line breaks do not make it a new one. */
export function contactRepeatKey({ email, subject, message }: ContactMessage): string {
  const text = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  return digest(`contact-repeat:${email.trim().toLowerCase()}\n${text(subject)}\n${text(message)}`);
}

/**
 * True when this address already sent this subject and message within the hour (a double submission or a resend loop).
 * The contact form has no site-wide limit, which anyone could use up to block every real customer. Besides the limit per
 * network, only such a repeat is refused, and nobody else can cause it without knowing the address and the message.
 */
export async function isRepeatedContact(count: CountAttempt, inquiry: ContactMessage): Promise<boolean> {
  try {
    await count(contactRepeatKey(inquiry), 1, contactRepeatWindowSeconds);
    return false;
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status === 429) return true;
    throw error;
  }
}
