import { buildContext } from "../context"
import type { ChatMessage } from "../core/client"
import { resolveModel } from "../util/model"
import { parseArgs, flagStr, readPipedStdin } from "../util/args"

export async function chatCommand(argv: string[]): Promise<void> {
  const ctx = buildContext()
  const { positional, flags } = parseArgs(argv)
  const rawModel = flagStr(flags, "-m", "--model") ?? ctx.config.defaultModel
  const prompt = positional.join(" ").trim()
  // Never block on stdin: piped input is read when it is actually flowing;
  // with a prompt argument present, an idle/open stdin is ignored after ~2 s.
  const piped = await readPipedStdin({ hasFallback: prompt.length > 0 })
  const content = [piped.trim(), prompt].filter(Boolean).join("\n\n")
  if (!content) { console.error('Usage: plugsky chat "<message>"  (or pipe text on stdin)'); process.exit(1) }
  const messages: ChatMessage[] = [{ role: "user", content }]
  const model = await resolveModel(ctx.client, rawModel, messages)
  for await (const e of ctx.client.chatStream({ model, messages, temperature: ctx.config.temperature })) {
    if (e.type === "text") process.stdout.write(e.delta)
  }
  process.stdout.write("\n")
}
