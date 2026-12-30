/**
 * Waiting time before the next attempt, by the number of attempts made so far. After the last one the recipient has
 * failed; during an outage of the mail server the last one repeats.
 */
export const RETRY_MINUTES = [5, 15, 60, 240] as const;

type SendError = {
  code?: string;
  command?: string;
  responseCode?: number;
  status?: number;
  syscall?: string;
  timeoutType?: string;
};

/**
 * What a failed handover to the mail server means. Only a message the server certainly did not take is sent again:
 * "pause" is a problem of the connection or the sender account and stops the whole run, "retry" concerns this
 * recipient, "failed" is final. Everything else, such as a connection lost after DATA, stays "uncertain" and is never
 * repeated.
 */
export function sendOutcome(reason: unknown): "pause" | "retry" | "failed" | "uncertain" {
  const error = (reason ?? {}) as SendError;
  if (
    ["EAUTH", "EDNS", "ETLS"].includes(error.code ?? "") ||
    ["connect", "getaddrinfo"].includes(error.syscall ?? "") ||
    ["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"].includes(error.timeoutType ?? "")
  )
    return "pause";
  const reply = error.responseCode;
  if (reply && reply >= 400) {
    if (error.command === "RCPT TO") return reply >= 500 ? "failed" : "retry";
    return reply >= 500 && (!error.command || error.command === "DATA") ? "failed" : "pause";
  }
  if (error.code === "EENVELOPE") return "failed";
  // Raised by src/lib/mail.ts itself: 502 is a refused message, everything else an incomplete mail setup.
  if (error.status) return error.status === 502 ? "failed" : "pause";
  return "uncertain";
}

/** The server answered the message itself, so the cause may be this recipient as well as the whole account. */
export const refusedAtData = (reason: unknown) => (reason as SendError | null)?.command === "DATA";
