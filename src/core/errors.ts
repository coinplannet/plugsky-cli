export class PlugskyError extends Error {
  constructor(message: string, readonly code: string = "E_GENERIC") {
    super(message)
    this.name = "PlugskyError"
  }
}
export class AuthError extends PlugskyError {
  constructor(msg = "Not authenticated. Run `plugsky login`.") { super(msg, "E_AUTH") }
}
export class ApiError extends PlugskyError {
  /** Raw response body — only surfaced when --debug is on. */
  rawBody?: string
  docsUrl?: string
  constructor(message: string, readonly status: number) { super(message, "E_API") }
}

let debugEnabled = false
export function setDebug(v: boolean): void { debugEnabled = v }
export function isDebug(): boolean { return debugEnabled || process.env.PLUGSKY_DEBUG === "1" }

/**
 * Build a clean ApiError from an HTTP error response.
 * Extracts error.message (+ docs_url) from the API's JSON error body;
 * the raw body is kept on the error for --debug output only.
 */
export function apiErrorFromBody(status: number, statusText: string, body: string): ApiError {
  let message = ""
  let docsUrl: string | undefined
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>
    const err = (parsed?.error ?? parsed) as Record<string, unknown> | undefined
    const rawMsg = err?.message
    if (typeof rawMsg === "string" && rawMsg.trim()) message = rawMsg.trim()
    else if (rawMsg && typeof rawMsg === "object") {
      const nested = (rawMsg as Record<string, unknown>).message
      if (typeof nested === "string" && nested.trim()) message = nested.trim()
    }
    if (typeof err?.docs_url === "string") docsUrl = err.docs_url
    else if (typeof parsed?.docs_url === "string") docsUrl = parsed.docs_url
  } catch { /* non-JSON body — fall through to the generic message */ }
  if (!message) message = `Request failed (HTTP ${status}${statusText ? ` ${statusText}` : ""}).`
  if (docsUrl) message += ` Docs: ${docsUrl}`
  const err = new ApiError(message, status)
  err.rawBody = body
  err.docsUrl = docsUrl
  return err
}

/** Render an error for the user: clean message normally, raw detail with --debug. */
export function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    let out = err.message
    if (isDebug() && err.rawBody) out += `\n[debug] HTTP ${err.status} raw body: ${err.rawBody.slice(0, 2000)}`
    return out
  }
  const msg = err instanceof Error ? err.message : String(err)
  if (isDebug() && err instanceof Error && err.stack) return `${msg}\n[debug] ${err.stack}`
  return msg
}
