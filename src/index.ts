#!/usr/bin/env bun
import { runRouter } from "./router"
import { formatError } from "./core/errors"

runRouter(process.argv.slice(2)).catch((err) => {
  process.stderr.write(`\nplugsky: ${formatError(err)}\n`)
  process.exit(1)
})
