/**
 * Small shared argv helpers.
 *
 * The v0.2.0 commands filtered out only tokens starting with "-", which let
 * flag *values* (e.g. the model id after -m) leak into the prompt/task text —
 * the root cause of the trailing model-name echo in chat/run output.
 */

export interface ParsedArgs {
  positional: string[]
  flags: Record<string, string | boolean>
}

/** Flags that consume the following token as their value. */
export const VALUE_FLAGS = new Set([
  "-m", "--model", "-o", "--output", "--cwd", "--size", "--voice",
  "--language", "--key", "--start", "--end", "--format",
])

export function parseArgs(argv: string[], valueFlags: Set<string> = VALUE_FLAGS): ParsedArgs {
  const positional: string[] = []
  const flags: Record<string, string | boolean> = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a.startsWith("-") && a !== "-") {
      const eq = a.indexOf("=")
      if (eq > 0) { flags[a.slice(0, eq)] = a.slice(eq + 1); continue }
      if (valueFlags.has(a) && i + 1 < argv.length) { flags[a] = argv[++i]!; continue }
      flags[a] = true
    } else positional.push(a)
  }
  return { positional, flags }
}

export function flagStr(flags: Record<string, string | boolean>, ...names: string[]): string | undefined {
  for (const n of names) {
    const v = flags[n]
    if (typeof v === "string") return v
  }
  return undefined
}

const TIMEOUT = Symbol("timeout")
const sleep = (ms: number) => new Promise<never>((r) => setTimeout(() => r(TIMEOUT as never), ms))

/**
 * Read piped stdin without ever hanging a scripted invocation:
 * - TTY stdin → returns "" immediately.
 * - Piped stdin with data → reads to EOF.
 * - No data within ~2 s and the caller already has input (hasFallback) →
 *   returns "" so the command proceeds instead of blocking forever.
 * - No data and no fallback input → prints a hint after ~2 s, then waits
 *   for EOF (interactive pipe use).
 */
export async function readPipedStdin(opts: { hasFallback?: boolean; hintAfterMs?: number } = {}): Promise<string> {
  if (process.stdin.isTTY) return ""
  const hintAfterMs = opts.hintAfterMs ?? 2000
  const iter = process.stdin[Symbol.asyncIterator]() as AsyncIterator<Uint8Array>
  const decoder = new TextDecoder()
  let out = ""
  let gotData = false
  let hintShown = false
  for (;;) {
    const next = iter.next()
    const res = await Promise.race([next, sleep(hintAfterMs)])
    if (res === (TIMEOUT as never)) {
      if (!gotData && opts.hasFallback) {
        // Abandon stdin entirely: a still-open pipe would otherwise keep
        // the process alive after the command has finished its work.
        try { iter.return?.() } catch { /* noop */ }
        process.stdin.destroy()
        return out
      }
      if (!hintShown) {
        process.stderr.write("plugsky: reading input from stdin — send EOF (Ctrl-D) to submit, or pass the text as an argument.\n")
        hintShown = true
      }
      // keep waiting for the pending chunk
      const waited = await next
      if (waited.done) break
      gotData = true
      out += decoder.decode(waited.value, { stream: true })
      continue
    }
    const step = res as IteratorResult<Uint8Array>
    if (step.done) break
    gotData = true
    out += decoder.decode(step.value, { stream: true })
  }
  out += decoder.decode()
  return out
}
