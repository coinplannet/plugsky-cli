import { basename } from "node:path"
import { buildContext } from "../context"
import { parseArgs, flagStr } from "../util/args"

export async function transcribeCommand(argv: string[]): Promise<void> {
  const ctx = buildContext()
  const { positional, flags } = parseArgs(argv)
  const path = positional[0]
  if (!path) { console.error("Usage: plugsky transcribe <audio-file> [-m <model>] [--language <code>]"); process.exit(1) }
  const file = Bun.file(path)
  if (!(await file.exists())) { console.error(`plugsky: no such file: ${path}`); process.exit(1) }
  const text = await ctx.client.transcribe(file, {
    filename: basename(path),
    model: flagStr(flags, "-m", "--model"),
    language: flagStr(flags, "--language"),
  })
  console.log(text)
}
