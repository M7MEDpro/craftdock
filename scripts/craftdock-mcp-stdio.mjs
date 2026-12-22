#!/usr/bin/env node
/**
 * Zero-dependency stdio -> HTTP MCP bridge for CraftDock.
 * Allows stdio-only MCP clients (Claude Desktop, Codex, Cline, etc.)
 * to talk to the local CraftDock MCP server seamlessly.
 */
import readline from 'readline'

const url = process.env.CRAFTDOCK_MCP_URL || 'http://127.0.0.1:47821/mcp'
const token = process.env.CRAFTDOCK_TOKEN || ''

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity
})

rl.on('line', async (line) => {
  const trimmed = line.trim()
  if (!trimmed) return
  try {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: trimmed
    })
    if (res.status === 202) return
    const text = await res.text()
    if (text) process.stdout.write(`${text}\n`)
  } catch (err) {
    try {
      const parsed = JSON.parse(trimmed)
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: parsed.id ?? null,
          error: {
            code: -32000,
            message: `CraftDock unreachable at ${url}: ${err instanceof Error ? err.message : String(err)}`
          }
        })}\n`
      )
    } catch {
      // ignore unparseable lines
    }
  }
})
