import pc from "picocolors"
import { hasApiKey } from "./core/auth"
import { setDebug } from "./core/errors"
import { VERSION } from "./core/version"
import { loginCommand } from "./commands/login"
import { runCommand } from "./commands/run"
import { chatCommand } from "./commands/chat"
import { configCommand } from "./commands/config"
import { modelsCommand } from "./commands/models"
import { usageCommand } from "./commands/usage"
import { imageCommand } from "./commands/image"
import { speechCommand } from "./commands/speech"
import { transcribeCommand } from "./commands/transcribe"
import { moderateCommand } from "./commands/moderate"
import { mcpCommand } from "./commands/mcp"
import { indexCommand } from "./commands/index_cmd"
import { updateCommand } from "./commands/update"
import { doctorCommand } from "./commands/doctor"
import { completionCommand } from "./commands/completion"
import { startTui } from "./tui/App"

const HELP = `${pc.bold("plugsky")} — premium agentic AI coding CLI

${pc.bold("Usage")}
  plugsky                     Start interactive session (TUI)
  plugsky "<task>"            One-shot agentic task in the current repo
  plugsky chat "<msg>"        Single streaming chat reply (no tools)

${pc.bold("Commands")}  (run \`plugsky <command> --help\` for details + an example)
  login            Authenticate with your Plugsky API key
  run <task>       Run an agentic task (alias for bare prompt)
  chat <msg>       Single chat reply, streaming (accepts piped stdin)
  models           List available models & the Plugsky ladder
  usage            Show token usage & cost, formatted with totals
  image <prompt>   Generate an image (default model: plugsky-flux)
  speech <text>    Text-to-speech to an audio file
  transcribe <f>   Transcribe an audio file (Plugsky Transcribe)
  moderate <text>  Run a moderation check
  mcp <sub>        Manage MCP servers (list/add/test)
  index            Build/refresh the codebase RAG index (plugsky-embed)
  config <sub>     Get/set configuration
  update           Update plugsky to the latest version (checksum-verified)
  doctor           Self-check: config, API key, connectivity, version
  completion       Print shell completion (bash|zsh)

${pc.bold("Flags")}
  -m, --model <id>     Override model (auto|plugsky-micro|...|plugsky-frontier)
  -y, --yes            full-auto approval (dangerous)
      --auto-edit      Auto-apply edits, prompt only for shell
      --cwd <dir>      Working directory
      --debug          Show raw API error bodies / stack traces
  -h, --help           Show help
  -v, --version        Show version

${pc.bold("Example")}
  plugsky login && plugsky "explain this repo"
`

export const COMMAND_HELP: Record<string, string> = {
  login: `plugsky login — Authenticate with your Plugsky API key (validated live, stored with 0600 permissions).
Example: plugsky login            # prompts for the key, hidden input
         plugsky login --key sk-live-…`,
  run: `plugsky run — Run an agentic task with tools in the current repo.
Example: plugsky run "add tests for utils" -y
         plugsky "fix the failing build" --auto-edit`,
  chat: `plugsky chat — One streaming chat reply, no tools. Piped stdin is read when data is flowing; it never blocks a script that passes a prompt argument.
Example: plugsky chat "what is a monorepo?"
         cat notes.txt | plugsky chat "summarise this"`,
  models: `plugsky models — List the Plugsky model ladder and every model your key can use.
Example: plugsky models`,
  usage: `plugsky usage — Token usage for this API key: period totals plus a per-model table.
Example: plugsky usage
         plugsky usage --start 2026-12-01 --end 2026-12-25`,
  image: `plugsky image — Generate an image with plugsky-flux (override with -m).
Example: plugsky image "a lighthouse at dawn, cinematic" -o lighthouse.png`,
  speech: `plugsky speech — Convert text to speech (Plugsky Voice) and save the audio file.
Example: plugsky speech "Hello from Plugsky" -o hello.mp3`,
  transcribe: `plugsky transcribe — Transcribe an audio file to text (Plugsky Transcribe).
Example: plugsky transcribe hello.mp3
         plugsky transcribe call.wav --language en`,
  moderate: `plugsky moderate — Check text against the moderation API.
Example: plugsky moderate "a perfectly ordinary gardening sentence"`,
  mcp: `plugsky mcp — List or test configured MCP servers (in ~/.plugsky/config.json under mcpServers).
Example: plugsky mcp list
         plugsky mcp test`,
  index: `plugsky index — Build/refresh the local codebase RAG index using plugsky-embed embeddings.
Example: plugsky index`,
  config: `plugsky config — Show the effective configuration, or set a value.
Example: plugsky config get
         plugsky config set defaultModel plugsky-pro`,
  update: `plugsky update — Download the latest binary, verify its SHA-256 against plugsky.com/cli-sha256sums.txt, and atomically replace this binary.
Example: plugsky update`,
  doctor: `plugsky doctor — Self-check: config present, API key valid against the live API, connectivity, and current vs latest published version.
Example: plugsky doctor`,
  completion: `plugsky completion — Print a shell completion script.
Example: eval "$(plugsky completion bash)"   # bash
         eval "$(plugsky completion zsh)"    # zsh`,
}

const COMMANDS = new Set(Object.keys(COMMAND_HELP))

export async function runRouter(argvRaw: string[]): Promise<void> {
  let argv = argvRaw
  if (argv.includes("--debug")) { setDebug(true); argv = argv.filter((a) => a !== "--debug") }
  if (argv.includes("-v") || argv.includes("--version")) { console.log(VERSION); return }
  if (argv.length === 0) {
    if (!hasApiKey()) { console.log(pc.yellow("Welcome! Run `plugsky login` to get started.")); return }
    await startTui(); return
  }
  const [cmd, ...rest] = argv
  if (cmd && COMMANDS.has(cmd) && (rest.includes("-h") || rest.includes("--help"))) {
    console.log(COMMAND_HELP[cmd]); return
  }
  if (argv.includes("-h") || argv.includes("--help")) { console.log(HELP); return }

  switch (cmd) {
    case "login": return loginCommand(rest)
    case "run": return runCommand(rest)
    case "chat": return chatCommand(rest)
    case "models": return modelsCommand(rest)
    case "usage": return usageCommand(rest)
    case "image": return imageCommand(rest)
    case "speech": return speechCommand(rest)
    case "transcribe": return transcribeCommand(rest)
    case "moderate": return moderateCommand(rest)
    case "mcp": return mcpCommand(rest)
    case "index": return indexCommand(rest)
    case "config": return configCommand(rest)
    case "update": return updateCommand(rest)
    case "doctor": return doctorCommand(rest)
    case "completion": return completionCommand(rest)
    default:
      return runCommand(argv)
  }
}
