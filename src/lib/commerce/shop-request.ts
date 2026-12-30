/** The shop's server did not do what a customer asked for. `reason` is its own German sentence, if it gave one. */
export class ShopRequestError extends Error {
  constructor(
    public reason?: string,
    public code?: string,
  ) {
    super(reason ?? "The shop did not answer");
  }
}
/**
 * Asks the shop's server on behalf of a customer. No answer, a page instead of data and an answer without an
 * explanation all end the same way, so the browser's own technical words never reach the customer.
 */
export async function shopRequest<T>(path: string, body: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await fetch("/api/commerce/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }).catch(() => null);
  const result: unknown = await response?.json().catch(() => null);
  const answer = result && typeof result === "object" ? (result as Record<string, unknown>) : null;
  if (response?.ok && answer) return answer as T;
  const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
  throw new ShopRequestError(text(answer?.error), text(answer?.code));
}
