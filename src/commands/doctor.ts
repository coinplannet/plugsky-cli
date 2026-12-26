import pc from "picocolors"
import { existsSync } from "node:fs"
import { loadConfig } from "../core/config"
import { paths } from "../util/paths"
import { PlugskyClient } from "../core/client"
import { ApiError } from "../core/errors"

import { VERSION } from "../core/version"
const BASE = (process.env.PLUGSKY_BASE_URL ?? "https://plugsky.com").replace(/\/$/, "")

function ok(label: string, detail: string) { console.log(`  ${pc.green("✓")} ${label} — ${detail}`) }
function bad(label: string, detail: string) { console.log(`  ${pc.red("✗")} ${label} — ${detail}`) }

export async function doctorCommand(_argv?: string[]): Promise<void> {
  console.log(pc.bold("\nplugsky doctor"))
  let failures = 0

  // Config
  if (existsSync(paths.config)) ok("Config", paths.config)
  else { console.log(`  ${pc.yellow("!")} Config — no config file yet (defaults in use; run \`plugsky login\`)`) }

  // API key: env or saved auth (never printed)
  const cfg = loadConfig()
  let apiKey = process.env.PLUGSKY_API_KEY ?? ""
  if (!apiKey && existsSync(paths.auth)) {
    try { apiKey = (JSON.parse(await Bun.file(paths.auth).text()) as { apiKey?: string }).apiKey ?? "" } catch { /* handled below */ }
  }
  if (!apiKey) { bad("API key", "none found — run `plugsky login`"); failures++ }

  // Connectivity + key validity against the live API.
  // /v1/models is a public catalogue, so key validity is probed via the
  // authenticated usage endpoint, which returns 401 for a bad key.
  if (apiKey) {
    const client = new PlugskyClient({ apiKey, baseUrl: cfg.baseUrl })
    const t0 = Date.now()
    try {
      const models = await client.listModels()
      ok("Connectivity", `${cfg.baseUrl} reachable in ${Date.now() - t0} ms · ${models.length} models in catalogue`)
    } catch (e) {
      bad("Connectivity", e instanceof Error ? e.message : String(e)); failures++
    }
    try {
      await client.usage({})
      ok("API key", "valid (authenticated usage check passed)")
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { bad("API key", "rejected by the API (401) — run `plugsky login` with a current key"); failures++ }
      else bad("API key", `could not be verified: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // Version vs latest published
  try {
    const res = await fetch(`${BASE}/cli-sha256sums.txt`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const text = await res.text()
    const latest = text.match(/Plugsky CLI v(\d+\.\d+\.\d+)/)?.[1]
    if (!latest) console.log(`  ${pc.yellow("!")} Version — could not parse the published version`)
    else if (latest === VERSION) ok("Version", `v${VERSION} (latest published)`)
    else { console.log(`  ${pc.yellow("!")} Version — you have v${VERSION}, latest published is v${latest} — run \`plugsky update\``) }
  } catch (e) {
    console.log(`  ${pc.yellow("!")} Version — could not check ${BASE}/cli-sha256sums.txt (${e instanceof Error ? e.message : String(e)})`)
  }

  console.log(failures ? pc.red(`\n${failures} check(s) failed.`) : pc.green("\nAll checks passed."))
  if (failures) process.exit(1)
}
