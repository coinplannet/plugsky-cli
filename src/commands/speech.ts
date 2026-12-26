import { writeFileSync } from "node:fs"
import { buildContext } from "../context"
import { parseArgs, flagStr } from "../util/args"

export async function speechCommand(argv: string[]): Promise<void> {
  const ctx = buildContext()
  const { positional, flags } = parseArgs(argv)
  const out = flagStr(flags, "-o", "--output") ?? "plugsky-speech.mp3"
  const text = positional.join(" ").trim()
  if (!text) { console.error('Usage: plugsky speech "<text>" [-o <file>] [--voice <name>]'); process.exit(1) }
  const buf = await ctx.client.speech({ input: text, voice: flagStr(flags, "--voice"), model: flagStr(flags, "-m", "--model") })
  writeFileSync(out, Buffer.from(buf)); console.log(`✓ saved ${out}`)
}
