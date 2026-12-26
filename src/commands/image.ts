import { writeFileSync } from "node:fs"
import { buildContext } from "../context"
import { parseArgs, flagStr } from "../util/args"

export async function imageCommand(argv: string[]): Promise<void> {
  const ctx = buildContext()
  const { positional, flags } = parseArgs(argv)
  const out = flagStr(flags, "-o", "--output") ?? "plugsky-image.png"
  const prompt = positional.join(" ").trim()
  if (!prompt) { console.error('Usage: plugsky image "<prompt>" [-m <model>] [-o <file>] [--size <WxH>]'); process.exit(1) }
  const res = await ctx.client.generateImage({
    prompt,
    model: flagStr(flags, "-m", "--model"),
    size: flagStr(flags, "--size"),
  })
  const b64 = res.data?.[0]?.b64_json
  if (b64) { writeFileSync(out, Buffer.from(b64, "base64")); console.log(`✓ saved ${out}`); return }
  const url = res.data?.[0]?.url
  if (!url) { console.log("(no image returned)"); return }
  // The API may return a URL instead of base64: honour an explicit -o by
  // downloading it; otherwise print the URL.
  if (flagStr(flags, "-o", "--output")) {
    const r = await fetch(url)
    if (!r.ok) throw new Error(`Image download failed (HTTP ${r.status})`)
    writeFileSync(out, Buffer.from(await r.arrayBuffer()))
    console.log(`✓ saved ${out}`)
  } else console.log(url)
}
