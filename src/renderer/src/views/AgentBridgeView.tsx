import { useState, useEffect } from 'react'
import { Copy, Check, RefreshCw, Terminal, Shield, Power } from 'lucide-react'
import clsx from 'clsx'
import type { AgentBridgeStatus, AgentCallLog } from '@shared/types'
import { useAppStore } from '../store/useAppStore'

const TOOLS_SUMMARY = [
  ['list_workspaces', 'List workspaces & active ID'],
  ['list_servers', 'List servers + runtime status'],
  ['get_server_status', 'Inspect single server state'],
  ['start_server', 'Start local or remote server'],
  ['stop_server', 'Gracefully stop server'],
  ['restart_server', 'Stop & restart server cleanly'],
  ['send_command', 'Execute console/RCON command'],
  ['get_logs', 'Tail logs with level filter'],
  ['list_plugins', 'List installed plugin metadata'],
  ['toggle_plugin', 'Enable/disable plugin JAR'],
  ['list_configs / read / write', 'Read & edit YAML/TOML configs'],
  ['list_alts / launch_alt', 'Launch offline alt clients']
]

type SnippetTab = 'http' | 'cli' | 'stdio' | 'rest'

export function AgentBridgeView() {
  const { pushToast, agentCallLogs, setAgentStatus } = useAppStore()
  const [status, setStatus] = useState<AgentBridgeStatus | null>(null)
  const [tab, setTab] = useState<SnippetTab>('http')
  const [copied, setCopied] = useState<string | null>(null)
  const [portInput, setPortInput] = useState(47821)

  const refresh = async () => {
    const s = await window.craftdock.agent.getStatus()
    setStatus(s)
    setAgentStatus(s)
    setPortInput(s.port)
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(label)
    pushToast({ type: 'success', title: `Copied ${label}` })
    setTimeout(() => setCopied(null), 1800)
  }

  const toggleEnabled = async () => {
    if (!status) return
    const res = await window.craftdock.agent.updateConfig({ enabled: !status.running })
    if (res.ok && res.data) {
      setStatus(res.data)
      setAgentStatus(res.data)
      pushToast({
        type: 'info',
        title: res.data.running ? 'Agent Bridge started' : 'Agent Bridge stopped'
      })
    }
  }

  const toggleAuth = async () => {
    if (!status) return
    const res = await window.craftdock.agent.updateConfig({ requireAuth: !status.requireAuth })
    if (res.ok && res.data) {
      setStatus(res.data)
      setAgentStatus(res.data)
    }
  }

  const applyPort = async () => {
    if (!portInput || portInput < 1024 || portInput > 65535) return
    const res = await window.craftdock.agent.updateConfig({ port: portInput })
    if (res.ok && res.data) {
      setStatus(res.data)
      setAgentStatus(res.data)
      pushToast({ type: 'success', title: `Agent Bridge listening on :${res.data.port}` })
    }
  }

  const regenToken = async () => {
    const res = await window.craftdock.agent.regenerateToken()
    if (res.ok && res.data) {
      setStatus(res.data)
      setAgentStatus(res.data)
      pushToast({ type: 'info', title: 'Generated new Bearer token' })
    }
  }

  const mcpUrl = status?.mcpUrl || 'http://127.0.0.1:47821/mcp'
  const baseUrl = status?.url || 'http://127.0.0.1:47821'
  const stdioPath = (status?.stdioScriptPath || 'scripts/craftdock-mcp-stdio.mjs').replace(/\\/g, '/')
  const authHeadersObj = status?.requireAuth
    ? `,\n      "headers": { "Authorization": "Bearer ${status.token}" }`
    : ''
  const authEnvObj = status?.requireAuth
    ? `,\n        "CRAFTDOCK_TOKEN": "${status.token}"`
    : ''
  const curlAuth = status?.requireAuth ? ` -H "Authorization: Bearer ${status.token}"` : ''

  const snippets: Record<SnippetTab, { title: string; subtitle: string; code: string }> = {
    http: {
      title: 'Antigravity · Cursor · Windsurf (Streamable HTTP)',
      subtitle: 'Paste into your MCP client config (mcp_config.json / .cursor/mcp.json).',
      code: `{
  "mcpServers": {
    "craftdock": {
      "url": "${mcpUrl}"${authHeadersObj}
    }
  }
}`
    },
    cli: {
      title: 'Claude Code · Gemini CLI',
      subtitle: 'Run one command in your terminal to connect instantly.',
      code: `# Claude Code
claude mcp add --transport http craftdock ${mcpUrl}${status?.requireAuth ? ` --header "Authorization: Bearer ${status.token}"` : ''}

# Gemini CLI
gemini mcp add --transport http craftdock ${mcpUrl}`
    },
    stdio: {
      title: 'Claude Desktop · Codex · Cline (Stdio Shim)',
      subtitle: 'Zero-dependency Node bridge for stdio-only MCP clients.',
      code: `{
  "mcpServers": {
    "craftdock": {
      "command": "node",
      "args": ["${stdioPath}"],
      "env": {
        "CRAFTDOCK_MCP_URL": "${mcpUrl}"${authEnvObj}
      }
    }
  }
}`
    },
    rest: {
      title: 'REST API v1 · cURL · Custom Scripts',
      subtitle: 'Control servers, read logs, and trigger restarts from any AI agent or CI script.',
      code: `# Health check
curl ${baseUrl}/api/v1/health

# List servers
curl${curlAuth} ${baseUrl}/api/v1/servers

# Restart a server
curl -X POST${curlAuth} ${baseUrl}/api/v1/servers/<SERVER_ID>/restart

# Send a console command
curl -X POST${curlAuth} -H "Content-Type: application/json" \\
  -d '{"command":"reload confirm"}' \\
  ${baseUrl}/api/v1/servers/<SERVER_ID>/command`
    }
  }

  const activeSnippet = snippets[tab]

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-[1320px] mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--cd-border)]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={clsx('w-2 h-2 rounded-full', status?.running && 'shadow-[0_0_6px_rgba(62,207,142,0.8)]')}
                style={{ backgroundColor: status?.running ? 'var(--cd-online)' : '#52524c' }}
              />
              <span className="text-[10.5px] font-mono-code uppercase tracking-wider text-[var(--cd-muted)]">
                {status?.running ? `Listening on 127.0.0.1:${status.port}` : 'Bridge Stopped'}
              </span>
            </div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--cd-text)] leading-tight">
              AI Agent Bridge
            </h1>
            <p className="text-xs text-[var(--cd-muted)] mt-0.5">
              Connect Claude Code, Cursor, Antigravity, Codex, Gemini CLI, or custom scripts via local MCP &amp; REST API.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={portInput}
                onChange={(e) => setPortInput(Number(e.target.value))}
                className="w-20 h-8 px-2 rounded bg-[var(--cd-surface)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
              />
              <button
                onClick={() => void applyPort()}
                className="h-8 px-2.5 rounded cd-btn-subtle text-xs font-medium cursor-pointer"
              >
                Set Port
              </button>
            </div>
            <button
              onClick={() => void toggleEnabled()}
              className={clsx(
                'flex items-center gap-1.5 h-8 px-3 rounded text-xs font-semibold cursor-pointer transition-colors',
                status?.running
                  ? 'bg-[var(--cd-danger-soft)] border border-red-500/35 text-[var(--cd-danger)]'
                  : 'cd-btn-primary'
              )}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{status?.running ? 'Stop Bridge' : 'Start Bridge'}</span>
            </button>
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Connection Snippets */}
          <div className="xl:col-span-8 space-y-5">
            <section className="cd-panel rounded-md overflow-hidden">
              <div className="flex items-center gap-1 px-3 pt-2.5 border-b border-[var(--cd-border)] bg-[var(--cd-elevated)]/40 overflow-x-auto">
                {(
                  [
                    ['http', 'Cursor / Antigravity'],
                    ['cli', 'Claude Code / Gemini'],
                    ['stdio', 'Claude Desktop / Codex'],
                    ['rest', 'REST / cURL']
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={clsx(
                      'px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors cursor-pointer',
                      tab === id
                        ? 'border-[var(--cd-accent)] text-[var(--cd-text)]'
                        : 'border-transparent text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-[var(--cd-text)]">
                      {activeSnippet.title}
                    </div>
                    <div className="text-[11px] text-[var(--cd-muted)] mt-0.5">
                      {activeSnippet.subtitle}
                    </div>
                  </div>
                  <button
                    onClick={() => void copy(activeSnippet.title, activeSnippet.code)}
                    className="flex items-center gap-1.5 h-7 px-2.5 rounded cd-btn-primary text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {copied === activeSnippet.title ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copied === activeSnippet.title ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <pre className="p-3.5 rounded bg-[var(--cd-console-bg)] border border-[var(--cd-border)] text-[11.5px] font-mono-code text-[var(--cd-text-secondary)] overflow-x-auto leading-relaxed selectable">
                  {activeSnippet.code}
                </pre>
              </div>
            </section>

            {/* Security Bar */}
            <section className="cd-panel rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-[var(--cd-accent)] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[var(--cd-text)]">
                    Localhost-only binding (127.0.0.1)
                  </div>
                  <div className="text-[11px] text-[var(--cd-muted)]">
                    Require Bearer token authentication for external local scripts.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void toggleAuth()}
                  className={clsx(
                    'h-7 px-2.5 rounded text-[11px] font-medium border cursor-pointer transition-colors',
                    status?.requireAuth
                      ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-accent)]'
                      : 'cd-btn-subtle'
                  )}
                >
                  {status?.requireAuth ? 'Auth Required' : 'Auth Off (Local Dev)'}
                </button>
                {status?.requireAuth && (
                  <button
                    onClick={() => void regenToken()}
                    className="flex items-center gap-1 h-7 px-2.5 rounded cd-btn-subtle text-[11px] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Rotate Token
                  </button>
                )}
              </div>
            </section>
          </div>

          {/* Right: Exposed Tools + Activity Log */}
          <div className="xl:col-span-4 space-y-5">
            <section className="cd-panel rounded-md overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--cd-border)] bg-[var(--cd-elevated)]/40">
                <span className="text-[11px] font-mono-code font-semibold uppercase tracking-wider text-[var(--cd-text-secondary)]">
                  Exposed MCP Tools
                </span>
              </div>
              <div className="divide-y divide-[var(--cd-border)] max-h-72 overflow-y-auto">
                {TOOLS_SUMMARY.map(([name, desc]) => (
                  <div key={name} className="px-4 py-2">
                    <div className="text-[11.5px] font-mono-code text-[var(--cd-accent)]">{name}</div>
                    <div className="text-[10.5px] text-[var(--cd-muted)]">{desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="cd-panel rounded-md overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--cd-border)] bg-[var(--cd-elevated)]/40 flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-[var(--cd-muted)]" />
                <span className="text-[11px] font-mono-code font-semibold uppercase tracking-wider text-[var(--cd-text-secondary)]">
                  Recent Agent Calls
                </span>
              </div>
              <div className="p-3 space-y-1.5 max-h-52 overflow-y-auto">
                {agentCallLogs.length === 0 ? (
                  <div className="text-[11px] text-[var(--cd-muted)] py-3 text-center">
                    No agent requests yet. Connect any MCP client above.
                  </div>
                ) : (
                  agentCallLogs.slice(0, 20).map((log: AgentCallLog) => (
                    <div key={log.id} className="text-[10.5px] font-mono-code flex items-center gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: log.ok ? 'var(--cd-online)' : 'var(--cd-danger)' }}
                      />
                      <span className="text-[var(--cd-muted)] shrink-0">{log.timestamp}</span>
                      <span className="text-[var(--cd-text-secondary)] truncate">{log.action}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
