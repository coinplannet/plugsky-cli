const COMMANDS = ["login", "run", "chat", "models", "usage", "image", "speech", "transcribe", "moderate", "mcp", "index", "config", "update", "doctor", "completion"]
const FLAGS = "-m --model -y --yes --auto-edit --cwd -o --output --size --voice --language --key --start --end --debug -h --help -v --version"

const BASH = `# plugsky bash completion — add to ~/.bashrc:
#   eval "$(plugsky completion bash)"
_plugsky() {
  local cur cmds
  cur="\${COMP_WORDS[COMP_CWORD]}"
  cmds="${COMMANDS.join(" ")}"
  if [ "$COMP_CWORD" -eq 1 ]; then
    COMPREPLY=( $(compgen -W "$cmds" -- "$cur") )
  else
    COMPREPLY=( $(compgen -W "${FLAGS}" -- "$cur") $(compgen -f -- "$cur") )
  fi
}
complete -F _plugsky plugsky
`

const ZSH = `# plugsky zsh completion — add to ~/.zshrc:
#   eval "$(plugsky completion zsh)"
_plugsky() {
  local -a cmds
  cmds=(${COMMANDS.map((c) => `"${c}"`).join(" ")})
  if (( CURRENT == 2 )); then
    _describe 'command' cmds
  else
    _arguments '*:file:_files' '*:flag:(${FLAGS})'
  fi
}
compdef _plugsky plugsky
`

export async function completionCommand(argv: string[]): Promise<void> {
  const shell = argv.find((a) => !a.startsWith("-")) ?? "bash"
  if (shell === "bash") process.stdout.write(BASH)
  else if (shell === "zsh") process.stdout.write(ZSH)
  else { console.error("Usage: plugsky completion <bash|zsh>"); process.exit(1) }
}
