import pc from "picocolors"
import { createHash } from "node:crypto"
import { dirname, join, basename } from "node:path"
import { writeFileSync, readFileSync, renameSync, chmodSync, rmSync, existsSync } from "node:fs"

const BASE = (process.env.PLUGSKY_BASE_URL ?? "https://plugsky.com").replace(/\/$/, "")

export function artifactName(platform: string = process.platform, arch: string = process.arch): string {
  const os = platform === "darwin" ? "darwin" : platform === "win32" ? "windows" : "linux"
  const a = arch === "arm64" ? "arm64" : "x64"
  return os === "windows" ? `plugsky-${os}-${a}.exe` : `plugsky-${os}-${a}`
}

/**
 * Self-update, mirroring the fixed /install script:
 * download to a temp file IN THE INSTALL DIR, verify SHA-256 against
 * plugsky.com/cli-sha256sums.txt, then atomic-rename over the current
 * binary. (v0.2.0 piped the installer over the running executable and
 * could never succeed on Linux — ETXTBSY.)
 */
export async function updateCommand(_argv?: string[]): Promise<void> {
  const current = process.execPath
  if (!basename(current).startsWith("plugsky")) {
    console.error(`plugsky update: this does not look like an installed plugsky binary (${current}).\nReinstall with: curl -fsSL https://plugsky.com/install | bash`)
    process.exit(1)
  }
  const artifact = artifactName()
  const dir = dirname(current)
  const tmp = join(dir, `.plugsky-update-${process.pid}.tmp`)
  const oldPath = join(dir, `.plugsky-old-${process.pid}`)

  console.log(`Downloading ${artifact} …`)
  const binRes = await fetch(`${BASE}/${artifact}`)
  if (!binRes.ok) throw new Error(`Download failed (HTTP ${binRes.status}) for ${BASE}/${artifact}`)
  writeFileSync(tmp, Buffer.from(await binRes.arrayBuffer()))

  console.log("Verifying checksum (SHA-256) …")
  const sumsRes = await fetch(`${BASE}/cli-sha256sums.txt`)
  if (!sumsRes.ok) { rmSync(tmp, { force: true }); throw new Error(`Could not fetch ${BASE}/cli-sha256sums.txt (HTTP ${sumsRes.status}) — update aborted, nothing changed.`) }
  const sumsText = await sumsRes.text()
  const expected = sumsText.split("\n").map((l) => l.trim().split(/\s+/)).find((p) => p[1] === artifact)?.[0]
  if (!expected) { rmSync(tmp, { force: true }); throw new Error(`${artifact} is not listed in cli-sha256sums.txt — update aborted, nothing changed.`) }
  const actual = createHash("sha256").update(readFileSync(tmp)).digest("hex")
  if (actual !== expected.toLowerCase()) {
    rmSync(tmp, { force: true })
    throw new Error(`Checksum mismatch for ${artifact} — download discarded, nothing changed.\n  expected: ${expected}\n  actual:   ${actual}`)
  }
  console.log(pc.green("Checksum verified (SHA-256)."))

  const versionMatch = sumsText.match(/Plugsky CLI v(\d+\.\d+\.\d+)/)
  if (process.platform !== "win32") chmodSync(tmp, 0o755)

  if (process.platform === "win32") {
    // Windows cannot overwrite a running .exe, but it can rename it aside.
    renameSync(current, oldPath)
    try { renameSync(tmp, current) } catch (e) { renameSync(oldPath, current); throw e }
    rmSync(oldPath, { force: true })
  } else {
    renameSync(tmp, current) // atomic on the same filesystem
  }
  console.log(pc.green(`✓ Updated${versionMatch ? ` to v${versionMatch[1]}` : ""}. Run \`plugsky --version\` to confirm.`))
  void existsSync
}
