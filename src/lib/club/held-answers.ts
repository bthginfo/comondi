import type { ClubRsvp } from "./model";

/**
 * Answers to trainings that could not be sent yet: no reception at the pitch, the app closed too early. They stay on
 * the device until the server has them, and are worthless once the training has begun.
 */
export type HeldAnswer = { response: ClubRsvp | null; startsAt: string };
export type HeldAnswers = Record<string, HeldAnswer>;

export const heldAnswersKey = (personId: string) => "website-starter-club-answers-v1:" + personId;

/** What is still worth sending, and whether something came too late. Anything damaged is ignored. */
export function readHeldAnswers(text: string | null, now: number): { held: HeldAnswers; late: boolean } {
  const held: HeldAnswers = {};
  let late = false;
  try {
    const stored: unknown = JSON.parse(text ?? "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return { held, late };
    for (const [id, value] of Object.entries(stored as Record<string, Partial<HeldAnswer> | null>)) {
      const start = Date.parse(value?.startsAt ?? "");
      const { response } = value ?? {};
      if (
        Number.isNaN(start) ||
        !(response === null || response === "yes" || response === "no" || response === "maybe")
      )
        continue;
      if (start <= now) late = true;
      else held[id] = { response, startsAt: value!.startsAt! };
    }
  } catch {
    /* Somebody else's text under this name: nothing to send. */
  }
  return { held, late };
}

/** The connection or the server failed, so the same answer may still arrive later. Everything else was a decision. */
export const worthRetrying = (status: number) => !status || status === 408 || status === 429 || status >= 500;

/** An answer on its way: what the member wants and what the server knows. */
export type AnswerOnItsWay = {
  wanted: ClubRsvp | null;
  sent: ClubRsvp | null;
  /** An answer went out and nothing came back: the server may have stored it all the same. */
  unsure?: boolean;
};

/**
 * Sends until the server has what the member wants, also if the member changes their mind meanwhile. After an attempt
 * without a reply even the answer from before has to go out again, because nobody knows what the server has by now.
 */
export async function deliverAnswer(answer: AnswerOnItsWay, post: (response: ClubRsvp | null) => Promise<unknown>) {
  while (answer.unsure || answer.wanted !== answer.sent) {
    const response = answer.wanted;
    const before = answer.unsure;
    answer.unsure = true;
    try {
      await post(response);
    } catch (error) {
      const { status = 0 } = error as { status?: number };
      // Refused is not stored. Only silence leaves it open.
      if (!worthRetrying(status)) answer.unsure = before;
      throw error;
    }
    answer.sent = response;
    answer.unsure = false;
  }
}
