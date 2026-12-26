import pc from "picocolors"
import { buildContext } from "../context"
import { parseArgs, flagStr } from "../util/args"

interface UsageRow {
  period?: string
  model?: string
  endpoint?: string
  request_count?: number
  error_count?: number
  total_prompt_tokens?: number
  total_completion_tokens?: number
  total_tokens?: number
}

const fmt = (n: number) => n.toLocaleString("en-US")

export async function usageCommand(argv: string[]): Promise<void> {
  const ctx = buildContext()
  const { flags } = parseArgs(argv)
  const start = flagStr(flags, "--start")
  const end = flagStr(flags, "--end")
  const res = await ctx.client.usage({ start_date: start, end_date: end, group_by: "model" }) as {
    start_date?: string; end_date?: string; data?: UsageRow[]
  }
  const rows = res.data ?? []

  console.log(pc.bold("\nPlugsky usage"))
  if (res.start_date || res.end_date) console.log(pc.dim(`Period: ${res.start_date ?? "?"} → ${res.end_date ?? "?"}`))
  console.log(pc.dim("Scope: this API key (see plugsky.com dashboard for plan & billing)"))

  if (!rows.length) { console.log("  No usage recorded in this period."); return }

  const agg = new Map<string, Required<Omit<UsageRow, "period" | "model" | "endpoint">> & { model: string }>()
  let tReq = 0, tErr = 0, tPrompt = 0, tCompletion = 0, tTotal = 0
  for (const r of rows) {
    const model = r.model ?? "(unknown)"
    const a = agg.get(model) ?? { model, request_count: 0, error_count: 0, total_prompt_tokens: 0, total_completion_tokens: 0, total_tokens: 0 }
    a.request_count += r.request_count ?? 0
    a.error_count += r.error_count ?? 0
    a.total_prompt_tokens += r.total_prompt_tokens ?? 0
    a.total_completion_tokens += r.total_completion_tokens ?? 0
    a.total_tokens += r.total_tokens ?? 0
    agg.set(model, a)
    tReq += r.request_count ?? 0; tErr += r.error_count ?? 0
    tPrompt += r.total_prompt_tokens ?? 0; tCompletion += r.total_completion_tokens ?? 0; tTotal += r.total_tokens ?? 0
  }

  console.log(
    `\n${pc.bold("Totals")}  ${fmt(tReq)} requests · ${fmt(tErr)} errors · ` +
    `${fmt(tPrompt)} prompt + ${fmt(tCompletion)} completion = ${pc.bold(fmt(tTotal))} tokens`,
  )

  const models = [...agg.values()].sort((a, b) => b.total_tokens - a.total_tokens)
  const wModel = Math.max(5, ...models.map((m) => m.model.length))
  const wNum = 12
  console.log(pc.bold(`\n${"Model".padEnd(wModel)}  ${"Requests".padStart(wNum)}  ${"Errors".padStart(wNum)}  ${"Prompt".padStart(wNum)}  ${"Completion".padStart(wNum)}  ${"Total".padStart(wNum)}`))
  for (const m of models) {
    console.log(
      `${m.model.padEnd(wModel)}  ${fmt(m.request_count).padStart(wNum)}  ${fmt(m.error_count).padStart(wNum)}  ` +
      `${fmt(m.total_prompt_tokens).padStart(wNum)}  ${fmt(m.total_completion_tokens).padStart(wNum)}  ${fmt(m.total_tokens).padStart(wNum)}`,
    )
  }
  console.log("")
}
