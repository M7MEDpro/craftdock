import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  Play,
  Square,
  RotateCw,
  Skull,
  Terminal,
  Puzzle,
  FileCode2,
  ArrowLeftRight,
  Settings,
  Gamepad2,
  Send,
  Trash2,
  Search,
  FolderOpen,
  Plus,
  Save,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Bug,
  Copy,
  Upload
} from 'lucide-react'
import CodeMirror from '@uiw/react-codemirror'
import { yaml as yamlLang } from '@codemirror/lang-yaml'
import { json as jsonLang } from '@codemirror/lang-json'
import { oneDark } from '@codemirror/theme-one-dark'
import clsx from 'clsx'
import type {
  ConfigFileNode,
  LogLevel,
  PluginInfo,
  ServerConfig,
  ServerSoftware,
  YamlValidationResult
} from '@shared/types'
import { useAppStore } from '../store/useAppStore'

type TabId = 'console' | 'plugins' | 'configs' | 'versions' | 'settings'

const SOFTWARES: ServerSoftware[] = ['paper', 'purpur', 'folia', 'velocity', 'waterfall', 'bungeecord']

export function ServerWorkspace({
  server,
  initialTab,
  initialConfigPath
}: {
  server: ServerConfig
  initialTab?: TabId
  initialConfigPath?: string
}) {
  const {
    runtimeStates,
    alts,
    startServer,
    stopServer,
    restartServer,
    killServer,
    quickLaunchAlt,
    setNav
  } = useAppStore()

  const [tab, setTab] = useState<TabId>(initialTab || 'console')
  const [configJumpPath, setConfigJumpPath] = useState<string | undefined>(initialConfigPath)

  useEffect(() => {
    if (initialTab) setTab(initialTab)
  }, [initialTab, server.id])

  useEffect(() => {
    if (initialConfigPath) setConfigJumpPath(initialConfigPath)
  }, [initialConfigPath])

  const state = runtimeStates[server.id] || { serverId: server.id, status: 'stopped' }
  const isRunning = state.status === 'running'
  const isBusy = state.status === 'running' || state.status === 'starting' || state.status === 'restarting'
  const joinAddress =
    server.kind === 'local'
      ? `127.0.0.1:${server.port}`
      : `${server.remote?.host || ''}:${server.port}`

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Server Header */}
      <div className="shrink-0 px-5 py-3 bg-[var(--cd-surface)] border-b border-[var(--cd-border)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={clsx(
                'w-2.5 h-2.5 rounded-full shrink-0',
                state.status === 'running'
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                  : state.status === 'starting' || state.status === 'restarting'
                    ? 'bg-amber-400 animate-pulse'
                    : state.status === 'stopping'
                      ? 'bg-orange-500 animate-pulse'
                      : state.status === 'error'
                        ? 'bg-red-500'
                        : 'bg-zinc-600'
              )}
            />
            <h1 className="text-base font-semibold tracking-tight text-[var(--cd-text)] truncate">
              {server.name}
            </h1>
            <button
              onClick={() => setTab('versions')}
              className="text-[10.5px] font-mono-code px-2 py-0.5 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[var(--cd-text-secondary)] uppercase transition-colors cursor-pointer"
              title="Click to switch server version"
            >
              {server.software} {server.version}
            </button>
            <span className="text-[10.5px] font-mono-code px-2 py-0.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] tabular-nums">
              {server.kind === 'remote' ? server.remote?.host : 'localhost'}:{server.port}
            </span>
            {server.jdwpDebug && (
              <span className="flex items-center gap-1 text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-[var(--cd-info-soft)] border border-blue-500/30 text-[var(--cd-info)]">
                <Bug className="w-3 h-3" />
                JDWP :{server.jdwpPort}
              </span>
            )}
          </div>
          <div className="text-[11px] text-[var(--cd-muted)] mt-0.5 capitalize tabular-nums">
            Status: <span className="text-[var(--cd-text-secondary)] font-medium">{state.status}</span>
            {state.pid ? ` · PID ${state.pid}` : ''}
          </div>
        </div>

        {/* Prominent Server Action Bar (RESTART highlighted!) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {alts[0] && (
            <button
              onClick={() => void quickLaunchAlt(alts[0].id, joinAddress)}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-xs font-medium text-[var(--cd-text-secondary)] transition-colors cursor-pointer"
              title={`Launch ${alts[0].username} directly into ${joinAddress}`}
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[var(--cd-accent)]" />
              <span className="hidden xl:inline">Join as {alts[0].username}</span>
              <span className="xl:hidden">Join</span>
            </button>
          )}

          {!isBusy ? (
            <button
              onClick={() => void startServer(server.id)}
              className="flex items-center gap-1.5 h-8 px-3.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start</span>
            </button>
          ) : (
            <button
              onClick={() => void stopServer(server.id)}
              className="flex items-center gap-1.5 h-8 px-3 rounded-md bg-[var(--cd-danger-soft)] hover:bg-red-500/20 border border-red-500/40 text-xs font-semibold text-[var(--cd-danger)] transition-colors cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          )}

          {/* PROMINENT RESTART BUTTON */}
          <button
            onClick={() => void restartServer(server.id)}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded bg-amber-500 hover:bg-amber-400 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            title="Restart server (Ctrl+Shift+R)"
          >
            <RotateCw
              className={clsx('w-3.5 h-3.5 stroke-[2.5]', state.status === 'restarting' && 'animate-spin')}
            />
            <span>{state.status === 'restarting' ? 'Restarting…' : 'Restart'}</span>
          </button>

          {server.kind === 'local' && (isBusy || state.status === 'stopping') && (
            <button
              onClick={() => void killServer(server.id)}
              className="h-8 w-8 flex items-center justify-center rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-danger-soft)] border border-[var(--cd-border)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] transition-colors cursor-pointer"
              title="Force Kill process"
            >
              <Skull className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="shrink-0 px-5 flex items-center gap-1 bg-[var(--cd-surface)] border-b border-[var(--cd-border)]">
        <TabButton
          active={tab === 'console'}
          icon={<Terminal className="w-3.5 h-3.5" />}
          label="Console"
          onClick={() => setTab('console')}
        />
        <TabButton
          active={tab === 'plugins'}
          icon={<Puzzle className="w-3.5 h-3.5" />}
          label="Plugins"
          onClick={() => setTab('plugins')}
        />
        <TabButton
          active={tab === 'configs'}
          icon={<FileCode2 className="w-3.5 h-3.5" />}
          label="Configs"
          onClick={() => setTab('configs')}
        />
        <TabButton
          active={tab === 'versions'}
          icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
          label="Versions & Runtime"
          onClick={() => setTab('versions')}
        />
        <TabButton
          active={tab === 'settings'}
          icon={<Settings className="w-3.5 h-3.5" />}
          label="Settings"
          onClick={() => setTab('settings')}
        />
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-hidden">
        {tab === 'console' && <ConsoleTab server={server} isRunning={isRunning} />}
        {tab === 'plugins' && (
          <PluginsTab
            server={server}
            onOpenConfigFolder={(folder) => {
              setConfigJumpPath(folder)
              setTab('configs')
            }}
          />
        )}
        {tab === 'configs' && (
          <ConfigsTab server={server} initialFolderOrPath={configJumpPath} />
        )}
        {tab === 'versions' && <VersionsTab server={server} isRunning={isBusy} />}
        {tab === 'settings' && (
          <ServerSettingsTab
            server={server}
            onDeleted={() => setNav({ kind: 'overview' })}
          />
        )}
      </div>
    </div>
  )
}

function TabButton({
  active,
  icon,
  label,
  onClick
}: {
  active: boolean
  icon: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium border-b-2 transition-colors cursor-pointer -mb-px',
        active
          ? 'border-[var(--cd-accent)] text-[var(--cd-text)]'
          : 'border-transparent text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)]'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

/* ==================== CONSOLE TAB ==================== */
function ConsoleTab({ server, isRunning }: { server: ServerConfig; isRunning: boolean }) {
  const { logs, loadServerLogs, clearServerLogs, pushToast } = useAppStore()
  const lines = logs[server.id] || []
  const [filter, setFilter] = useState<'ALL' | LogLevel>('ALL')
  const [query, setQuery] = useState('')
  const [cmd, setCmd] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const [autoScroll, setAutoScroll] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void loadServerLogs(server.id)
  }, [server.id, loadServerLogs])

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [lines.length, autoScroll])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matched = lines.filter((l) => {
      if (filter !== 'ALL' && l.level !== filter) return false
      if (q && !l.text.toLowerCase().includes(q)) return false
      return true
    })
    // Cap rendered DOM nodes to keep scrolling at 60 FPS
    return matched.length > 600 ? matched.slice(-600) : matched
  }, [lines, filter, query])

  const send = async (text?: string) => {
    const command = (text ?? cmd).trim()
    if (!command) return
    const res = await window.craftdock.server.command(server.id, command)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Command failed', message: res.error })
      return
    }
    if (!text) {
      setHistory((h) => [command, ...h.filter((x) => x !== command)].slice(0, 50))
      setHistIdx(-1)
      setCmd('')
    }
  }

  return (
    <div className="h-full flex flex-col bg-[var(--cd-console-bg)]">
      {/* Toolbar */}
      <div className="shrink-0 px-3 py-2 flex flex-wrap items-center gap-2 bg-[var(--cd-surface)] border-b border-[var(--cd-border)]">
        <div className="flex items-center gap-1">
          {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setFilter(lvl)}
              className={clsx(
                'px-2 py-0.5 rounded text-[10.5px] font-mono-code font-medium transition-colors cursor-pointer',
                filter === lvl
                  ? 'bg-[var(--cd-elevated)] text-[var(--cd-text)] border border-[var(--cd-border-strong)]'
                  : 'text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)] border border-transparent'
              )}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="w-3 h-3 text-[var(--cd-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter logs…"
            className="w-full h-6.5 pl-6.5 pr-2 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[11.5px] text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
          />
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--cd-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="accent-[#FF6B2B]"
            />
            Auto-scroll
          </label>
          <button
            onClick={async () => {
              const errs = lines.filter((l) => l.level === 'ERROR')
              const target = errs.length > 0 ? errs : lines.slice(-50)
              if (target.length === 0) return
              await navigator.clipboard.writeText(target.map((l) => `[${l.timestamp}] ${l.text}`).join('\n'))
              pushToast({
                type: 'success',
                title: errs.length > 0 ? `Copied ${errs.length} error lines` : `Copied last ${target.length} log lines`
              })
            }}
            className="flex items-center gap-1 px-2 h-6.5 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
            title="Copy ERROR lines (or last 50 lines) for debugging or AI agents"
          >
            <Copy className="w-3 h-3" />
            Copy Errors
          </button>
          <button
            onClick={() => void clearServerLogs(server.id)}
            className="flex items-center gap-1 px-2 h-6.5 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-muted)] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
        </div>
      </div>

      {/* Log Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 py-2 font-mono-code text-[12px] leading-[1.55] selectable"
      >
        {filtered.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-500">
            {lines.length === 0
              ? 'No console output yet. Start or restart the server to see live logs.'
              : 'No log lines match the current filter.'}
          </div>
        ) : (
          filtered.map((line) => (
            <div key={line.id} className="flex gap-2.5 hover:bg-white/[0.03] px-1 rounded">
              <span className="text-zinc-600 shrink-0 tabular-nums">{line.timestamp}</span>
              <span
                className={clsx(
                  'whitespace-pre-wrap break-all',
                  line.level === 'ERROR'
                    ? 'text-red-400'
                    : line.level === 'WARN'
                      ? 'text-amber-300'
                      : line.level === 'SYSTEM'
                        ? 'text-emerald-400'
                        : line.level === 'CMD'
                          ? 'text-sky-400 font-semibold'
                          : 'text-zinc-200'
                )}
              >
                {line.text}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Quick command chips + Input */}
      <div className="shrink-0 bg-[var(--cd-surface)] border-t border-[var(--cd-border)] p-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {['list', 'plugins', 'tps', 'reload confirm', 'save-all', 'op DevAdmin'].map((c) => (
            <button
              key={c}
              onClick={() => void send(c)}
              className="shrink-0 px-2 py-0.5 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[10.5px] font-mono-code text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
            >
              /{c}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
          className="flex gap-2"
        >
          <input
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' && history.length > 0) {
                e.preventDefault()
                const next = Math.min(history.length - 1, histIdx + 1)
                setHistIdx(next)
                setCmd(history[next])
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                const next = histIdx - 1
                setHistIdx(next)
                setCmd(next >= 0 ? history[next] : '')
              }
            }}
            placeholder={isRunning ? 'Type server command… (↑/↓ history)' : 'Server is stopped (start to send commands)'}
            className="flex-1 h-8 px-3 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 h-8 px-3 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
          >
            <Send className="w-3 h-3" />
            Send
          </button>
        </form>
      </div>
    </div>
  )
}

/* ==================== PLUGINS TAB ==================== */
function PluginsTab({
  server,
  onOpenConfigFolder
}: {
  server: ServerConfig
  onOpenConfigFolder: (folder: string) => void
}) {
  const { pushToast, restartServer } = useAppStore()
  const [plugins, setPlugins] = useState<PluginInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.name.toLowerCase().endsWith('.jar')
    )
    if (files.length === 0) {
      pushToast({ type: 'warning', title: 'Drop .jar plugin files only' })
      return
    }
    for (const file of files) {
      const filePath = window.craftdock.getPathForFile(file)
      if (!filePath) continue
      const res = await window.craftdock.plugin.install(server.id, filePath)
      if (!res.ok) {
        pushToast({ type: 'error', title: `Failed to install ${file.name}`, message: res.error })
      } else {
        pushToast({ type: 'success', title: `Installed ${file.name}` })
      }
    }
    void load()
  }

  const load = useCallback(async () => {
    setLoading(true)
    const res = await window.craftdock.plugin.list(server.id)
    setLoading(false)
    if (res.ok && res.data) setPlugins(res.data)
    else pushToast({ type: 'error', title: 'Could not list plugins', message: res.error })
  }, [server.id, pushToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleToggle = async (p: PluginInfo) => {
    const res = await window.craftdock.plugin.toggle(server.id, p.fileName)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Toggle failed', message: res.error })
      return
    }
    pushToast({
      type: 'success',
      title: `${p.enabled ? 'Disabled' : 'Enabled'} ${p.name}`,
      message: 'Restart the server to apply plugin changes.'
    })
    void load()
  }

  const handleAddJar = async () => {
    const jarPath = await window.craftdock.dialog.pickJar()
    if (!jarPath) return
    const res = await window.craftdock.plugin.install(server.id, jarPath)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Install failed', message: res.error })
      return
    }
    pushToast({ type: 'success', title: `Installed ${res.data}` })
    void load()
  }

  const handleDelete = async (p: PluginInfo) => {
    const res = await window.craftdock.plugin.delete(server.id, p.fileName)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Delete failed', message: res.error })
      return
    }
    pushToast({ type: 'info', title: `Removed ${p.fileName}` })
    void load()
  }

  const filtered = plugins.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.fileName.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="shrink-0 px-5 py-3 flex items-center gap-2 bg-[var(--cd-surface)] border-b border-[var(--cd-border)]">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--cd-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plugins…"
            className="w-full h-8 pl-8 pr-3 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
          />
        </div>
        <button
          onClick={() => void load()}
          className="h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-xs text-[var(--cd-text-secondary)] cursor-pointer"
          title="Refresh plugin list"
        >
          <RefreshCw className={clsx('w-3.5 h-3.5', loading && 'animate-spin')} />
        </button>
        {server.kind === 'local' && (
          <button
            onClick={() => void window.craftdock.shell.openPath(`${server.directory}\\plugins`)}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-xs text-[var(--cd-text-secondary)] cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Folder
          </button>
        )}
        <button
          onClick={() => void restartServer(server.id)}
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[var(--cd-warn-soft)] border border-amber-500/30 text-xs font-medium text-[var(--cd-warn)] cursor-pointer ml-auto"
        >
          <RotateCw className="w-3 h-3" />
          Restart to Apply
        </button>
        <button
          onClick={() => void handleAddJar()}
          className="flex items-center gap-1.5 h-8 px-3 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          Add Plugin JAR
        </button>
      </div>

      <div
        className={clsx(
          'flex-1 overflow-y-auto p-5 transition-colors relative',
          dragActive && 'bg-[var(--cd-accent-soft)]'
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => void handleDrop(e)}
      >
        {dragActive && (
          <div className="absolute inset-4 z-20 rounded-lg border-2 border-dashed border-[var(--cd-text)] bg-[var(--cd-canvas)]/90 flex flex-col items-center justify-center gap-2 pointer-events-none">
            <Upload className="w-7 h-7 text-[var(--cd-text)]" />
            <span className="text-sm font-medium text-[var(--cd-text)]">Drop .jar files to install</span>
          </div>
        )}
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--cd-border-strong)] p-10 text-center">
            <Puzzle className="w-8 h-8 text-[var(--cd-muted)] mx-auto mb-2" />
            <p className="text-sm font-medium text-[var(--cd-text-secondary)]">No plugins found</p>
            <p className="text-xs text-[var(--cd-muted)] mt-1">
              Click "Add Plugin JAR" or attach a Build Watcher to auto-deploy Gradle/Maven builds.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--cd-border)] text-[10.5px] uppercase tracking-wider text-[var(--cd-muted)] bg-[var(--cd-elevated)]/50">
                  <th className="px-4 py-2 font-semibold w-16">State</th>
                  <th className="px-4 py-2 font-semibold">Plugin</th>
                  <th className="px-4 py-2 font-semibold">Version</th>
                  <th className="px-4 py-2 font-semibold">Size</th>
                  <th className="px-4 py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cd-border)] text-xs">
                {filtered.map((p) => (
                  <tr key={p.fileName} className="hover:bg-[var(--cd-elevated)] transition-colors">
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => void handleToggle(p)}
                        className={clsx(
                          'w-8 h-4.5 rounded-full relative transition-colors cursor-pointer',
                          p.enabled ? 'bg-[var(--cd-accent)]' : 'bg-zinc-600'
                        )}
                        title={p.enabled ? 'Disable plugin (.jar.disabled)' : 'Enable plugin (.jar)'}
                      >
                        <span
                          className={clsx(
                            'w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform',
                            p.enabled ? 'left-4' : 'left-0.5'
                          )}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className={clsx('font-medium', p.enabled ? 'text-[var(--cd-text)]' : 'text-[var(--cd-muted)] line-through')}>
                        {p.name}
                      </div>
                      <div className="text-[10.5px] font-mono-code text-[var(--cd-muted)] truncate max-w-md">
                        {p.fileName}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono-code text-[11px] text-[var(--cd-text-secondary)]">
                      {p.version}
                    </td>
                    <td className="px-4 py-2.5 font-mono-code text-[11px] text-[var(--cd-muted)] tabular-nums">
                      {(p.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {p.configFolder && (
                          <button
                            onClick={() => onOpenConfigFolder(p.configFolder!)}
                            className="px-2 py-1 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-accent)] cursor-pointer"
                          >
                            Config →
                          </button>
                        )}
                        <button
                          onClick={() => void handleDelete(p)}
                          className="p-1 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
                          title="Delete plugin"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

/* ==================== CONFIGS TAB ==================== */
function ConfigsTab({
  server,
  initialFolderOrPath
}: {
  server: ServerConfig
  initialFolderOrPath?: string
}) {
  const { settings, pushToast, restartServer } = useAppStore()
  const [tree, setTree] = useState<ConfigFileNode[]>([])
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [original, setOriginal] = useState('')
  const [validation, setValidation] = useState<YamlValidationResult>({ valid: true })
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState('')

  const loadTree = useCallback(async () => {
    const res = await window.craftdock.config.list(server.id)
    if (res.ok && res.data) {
      setTree(res.data)
    } else {
      pushToast({ type: 'error', title: 'Could not list configs', message: res.error })
    }
  }, [server.id, pushToast])

  useEffect(() => {
    void loadTree()
  }, [loadTree])

  const openFile = useCallback(
    async (relPath: string) => {
      const res = await window.craftdock.config.read(server.id, relPath)
      if (!res.ok) {
        pushToast({ type: 'error', title: 'Could not read config', message: res.error })
        return
      }
      setSelectedPath(relPath)
      setContent(res.data || '')
      setOriginal(res.data || '')
      setValidation({ valid: true })
    },
    [server.id, pushToast]
  )

  useEffect(() => {
    if (tree.length === 0) return
    const findFirstIn = (nodes: ConfigFileNode[], prefix?: string): string | null => {
      for (const n of nodes) {
        if (!n.isDirectory && (!prefix || n.relativePath.startsWith(prefix))) return n.relativePath
        if (n.children) {
          const found = findFirstIn(n.children, prefix)
          if (found) return found
        }
      }
      return null
    }
    if (initialFolderOrPath) {
      const target = findFirstIn(tree, initialFolderOrPath)
      if (target) void openFile(target)
    } else if (!selectedPath) {
      const firstRoot = findFirstIn(tree)
      if (firstRoot) void openFile(firstRoot)
    }
  }, [initialFolderOrPath, tree, openFile, selectedPath])

  useEffect(() => {
    if (!selectedPath || !/\.ya?ml$/i.test(selectedPath)) {
      setValidation({ valid: true })
      return
    }
    const timer = setTimeout(async () => {
      const res = await window.craftdock.config.validateYaml(content)
      setValidation(res)
    }, 250)
    return () => clearTimeout(timer)
  }, [content, selectedPath])

  const handleSave = useCallback(
    async (andRestart = false) => {
      if (!selectedPath) return
      setSaving(true)
      const res = await window.craftdock.config.write(server.id, selectedPath, content)
      setSaving(false)
      if (!res.ok) {
        pushToast({ type: 'error', title: 'Save failed', message: res.error })
        return
      }
      setOriginal(content)
      pushToast({ type: 'success', title: `Saved ${selectedPath}` })
      if (andRestart) {
        await restartServer(server.id)
      }
    },
    [selectedPath, content, server.id, pushToast, restartServer]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (selectedPath) {
          e.preventDefault()
          void handleSave(false)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedPath, handleSave])

  const dirty = content !== original
  const isYaml = selectedPath ? /\.ya?ml$/i.test(selectedPath) : false
  const isJson = selectedPath ? /\.json$/i.test(selectedPath) : false

  return (
    <div className="h-full flex overflow-hidden">
      {/* File Tree */}
      <div className="w-64 shrink-0 border-r border-[var(--cd-border)] bg-[var(--cd-surface)] flex flex-col overflow-hidden">
        <div className="p-2 border-b border-[var(--cd-border)] flex gap-1.5">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter configs…"
            className="flex-1 h-7 px-2 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[11.5px] text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
          />
          <button
            onClick={() => void loadTree()}
            className="h-7 w-7 flex items-center justify-center rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] cursor-pointer"
            title="Refresh configs"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {tree.length === 0 ? (
            <div className="p-4 text-[11px] text-[var(--cd-muted)] text-center">
              No config files yet. Start the server once to generate default configs.
            </div>
          ) : (
            tree.map((node) => (
              <ConfigTreeNode
                key={node.relativePath || node.name}
                node={node}
                selectedPath={selectedPath}
                filter={filter.toLowerCase()}
                onSelect={(p) => void openFile(p)}
              />
            ))
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[var(--cd-canvas)]">
        {!selectedPath ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--cd-muted)] gap-2">
            <FileCode2 className="w-8 h-8 opacity-50" />
            <p className="text-xs">Select a config file from the left tree to edit.</p>
          </div>
        ) : (
          <>
            <div className="shrink-0 px-3 py-2 bg-[var(--cd-surface)] border-b border-[var(--cd-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-3.5 h-3.5 text-[var(--cd-accent)] shrink-0" />
                <span className="text-xs font-mono-code text-[var(--cd-text)] truncate">
                  {selectedPath}
                </span>
                {dirty && (
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unsaved changes" />
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isYaml &&
                  (validation.valid ? (
                    <span className="flex items-center gap-1 text-[10.5px] text-emerald-400 mr-1">
                      <CheckCircle2 className="w-3 h-3" /> Valid YAML
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[10.5px] text-red-400 mr-1">
                      <AlertTriangle className="w-3 h-3" /> Line {validation.line ?? '?'}
                    </span>
                  ))}
                <button
                  onClick={() => void handleSave(false)}
                  disabled={saving || !dirty}
                  className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] disabled:opacity-40 text-[#0D0F12] text-[11.5px] font-semibold cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  Save
                </button>
                <button
                  onClick={() => void handleSave(true)}
                  disabled={saving}
                  className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-warn-soft)] hover:bg-amber-500/20 border border-amber-500/30 text-[11.5px] font-medium text-[var(--cd-warn)] cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Save & Restart
                </button>
              </div>
            </div>

            {!validation.valid && (
              <div className="shrink-0 px-3 py-1.5 bg-red-500/10 border-b border-red-500/30 text-[11px] text-red-300 font-mono-code">
                YAML Error {validation.line ? `(line ${validation.line}, col ${validation.column ?? 1})` : ''}: {validation.error}
              </div>
            )}

            <div className="flex-1 overflow-hidden">
              <CodeMirror
                value={content}
                height="100%"
                theme={settings.theme === 'dark' ? oneDark : undefined}
                extensions={isYaml ? [yamlLang()] : isJson ? [jsonLang()] : []}
                onChange={(val) => setContent(val)}
                className="h-full"
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function ConfigTreeNode({
  node,
  selectedPath,
  filter,
  onSelect,
  depth = 0
}: {
  node: ConfigFileNode
  selectedPath: string | null
  filter: string
  onSelect: (path: string) => void
  depth?: number
}) {
  const [open, setOpen] = useState(depth < 2)

  if (!node.isDirectory) {
    if (filter && !node.relativePath.toLowerCase().includes(filter)) return null
    const active = selectedPath === node.relativePath
    return (
      <button
        onClick={() => onSelect(node.relativePath)}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={clsx(
          'w-full flex items-center gap-1.5 py-1 pr-2 rounded text-[11.5px] text-left truncate cursor-pointer transition-colors',
          active
            ? 'bg-[var(--cd-accent-soft)] text-[var(--cd-accent)] font-medium'
            : 'text-[var(--cd-text-secondary)] hover:bg-[var(--cd-hover)]'
        )}
      >
        <FileText className="w-3 h-3 shrink-0 opacity-70" />
        <span className="truncate">{node.name}</span>
      </button>
    )
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
        className="w-full flex items-center gap-1 py-1 pr-2 rounded text-[11.5px] font-medium text-[var(--cd-muted)] hover:text-[var(--cd-text)] hover:bg-[var(--cd-hover)] cursor-pointer"
      >
        {open ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
        <span className="truncate">{node.name}</span>
      </button>
      {open &&
        node.children?.map((c) => (
          <ConfigTreeNode
            key={c.relativePath || c.name}
            node={c}
            selectedPath={selectedPath}
            filter={filter}
            onSelect={onSelect}
            depth={depth + 1}
          />
        ))}
    </div>
  )
}

/* ==================== VERSIONS & RUNTIME TAB ==================== */
function VersionsTab({ server, isRunning }: { server: ServerConfig; isRunning: boolean }) {
  const { javaRuntimes, cachedJars, refreshState, pushToast } = useAppStore()
  const [software, setSoftware] = useState<ServerSoftware>(server.software)
  const [versions, setVersions] = useState<string[]>([])
  const [selectedVer, setSelectedVer] = useState(server.version)
  const [loadingVers, setLoadingVers] = useState(false)
  const [switching, setSwitching] = useState(false)

  const [maxRam, setMaxRam] = useState(server.maxRamMb || 2048)
  const [javaPath, setJavaPath] = useState(server.javaPath)
  const [aikar, setAikar] = useState(server.aikarFlags)
  const [jdwp, setJdwp] = useState(server.jdwpDebug)
  const [jdwpPort, setJdwpPort] = useState(server.jdwpPort || 5005)

  useEffect(() => {
    let cancelled = false
    const fetchVers = async () => {
      if (software === 'custom') return
      setLoadingVers(true)
      const res = await window.craftdock.version.list(software)
      if (!cancelled) {
        setLoadingVers(false)
        if (res.ok && res.data) {
          setVersions(res.data)
          if (!res.data.includes(selectedVer) && res.data[0]) setSelectedVer(res.data[0])
        }
      }
    }
    void fetchVers()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [software])

  const handleSwitchVersion = async () => {
    if (isRunning) {
      pushToast({ type: 'warning', title: 'Stop the server first', message: 'Cannot swap server JAR while running.' })
      return
    }
    setSwitching(true)
    const res = await window.craftdock.server.switchVersion(server.id, software, selectedVer)
    setSwitching(false)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Version switch failed', message: res.error })
      return
    }
    await refreshState()
    pushToast({ type: 'success', title: `Switched to ${software} ${selectedVer}` })
  }

  const handleSaveRuntime = async () => {
    const res = await window.craftdock.server.update(server.id, {
      minRamMb: Math.max(512, Math.round(maxRam / 2)),
      maxRamMb: maxRam,
      javaPath,
      aikarFlags: aikar,
      jdwpDebug: jdwp,
      jdwpPort
    })
    if (res.ok) {
      await refreshState()
      pushToast({ type: 'success', title: 'Runtime settings saved' })
    }
  }

  const isCached = cachedJars.some((j) => j.software === software && j.version === selectedVer)

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 max-w-3xl">
      {/* Version Switcher */}
      <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--cd-text)]">Fast Version Switcher</h2>
          <p className="text-xs text-[var(--cd-muted)] mt-0.5">
            Swap server software or version in seconds. Worlds, plugins, and configs are preserved.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--cd-muted)] mb-1">Software</label>
            <select
              value={software}
              onChange={(e) => setSoftware(e.target.value as ServerSoftware)}
              className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none"
            >
              {SOFTWARES.map((s) => (
                <option key={s} value={s}>
                  {s.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--cd-muted)] mb-1">
              Version {isCached && <span className="text-emerald-400">(Cached · Instant)</span>}
            </label>
            <select
              value={selectedVer}
              onChange={(e) => setSelectedVer(e.target.value)}
              disabled={loadingVers}
              className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] outline-none"
            >
              {loadingVers ? (
                <option>Loading versions…</option>
              ) : (
                versions.slice(0, 80).map((v) => (
                  <option key={v} value={v}>
                    {v} {cachedJars.some((j) => j.software === software && j.version === v) ? '★ cached' : ''}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <button
          onClick={() => void handleSwitchVersion()}
          disabled={switching || server.kind !== 'local'}
          className="flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] disabled:opacity-40 text-[#0D0F12] text-xs font-semibold cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>{switching ? 'Switching…' : isCached ? 'Switch Instantly' : 'Download & Switch'}</span>
        </button>
      </section>

      {/* JVM & Debug */}
      {server.kind === 'local' && (
        <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-4">
          <h2 className="text-sm font-semibold text-[var(--cd-text)]">Java Runtime & Flags</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--cd-muted)] mb-1">JDK Installation</label>
              <select
                value={javaPath}
                onChange={(e) => setJavaPath(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none"
              >
                {javaRuntimes.map((j) => (
                  <option key={j.path} value={j.path}>
                    Java {j.majorVersion} ({j.vendor}) — {j.path}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-[var(--cd-muted)]">Max Memory (Xmx)</span>
                <span className="font-mono-code text-[var(--cd-text)] tabular-nums">{maxRam} MB</span>
              </div>
              <input
                type="range"
                min={512}
                max={12288}
                step={256}
                value={maxRam}
                onChange={(e) => setMaxRam(Number(e.target.value))}
                className="w-full accent-[#FF6B2B]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--cd-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={aikar}
                onChange={(e) => setAikar(e.target.checked)}
                className="accent-[#FF6B2B]"
              />
              Enable Aikar's GC Flags (recommended for Paper/Purpur)
            </label>

            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 text-xs text-[var(--cd-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={jdwp}
                  onChange={(e) => setJdwp(e.target.checked)}
                  className="accent-[#FF6B2B]"
                />
                Enable Remote JDWP Debug (IntelliJ IDEA attach)
              </label>
              {jdwp && (
                <input
                  type="number"
                  value={jdwpPort}
                  onChange={(e) => setJdwpPort(Number(e.target.value))}
                  className="w-24 h-7 px-2 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                />
              )}
            </div>
          </div>

          <button
            onClick={() => void handleSaveRuntime()}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border-strong)] text-xs font-medium text-[var(--cd-text)] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Runtime Settings
          </button>
        </section>
      )}
    </div>
  )
}

/* ==================== SETTINGS TAB ==================== */
function ServerSettingsTab({
  server,
  onDeleted
}: {
  server: ServerConfig
  onDeleted: () => void
}) {
  const { refreshState, pushToast } = useAppStore()
  const [name, setName] = useState(server.name)
  const [port, setPort] = useState(server.port)
  const [testing, setTesting] = useState(false)

  const handleSave = async () => {
    const res = await window.craftdock.server.update(server.id, { name, port })
    if (res.ok) {
      await refreshState()
      pushToast({ type: 'success', title: 'Server settings saved' })
    }
  }

  const handleTest = async () => {
    if (!server.remote) return
    setTesting(true)
    const res = await window.craftdock.server.testRemote(server.remote)
    setTesting(false)
    if (res.ok) pushToast({ type: 'success', title: 'Connection OK', message: res.data })
    else pushToast({ type: 'error', title: 'Connection failed', message: res.error })
  }

  const handleDelete = async () => {
    const res = await window.craftdock.server.delete(server.id)
    if (res.ok) {
      await refreshState()
      pushToast({ type: 'info', title: `Removed "${server.name}" from CraftDock` })
      onDeleted()
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 max-w-2xl">
      <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--cd-text)]">General</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Display Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Port</label>
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              className="w-full h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
            />
          </div>
        </div>
        {server.kind === 'local' && (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[11px] font-mono-code text-[var(--cd-muted)] truncate flex-1">
              {server.directory}
            </span>
            <button
              onClick={() => void window.craftdock.shell.openPath(server.directory)}
              className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-text-secondary)] cursor-pointer"
            >
              <FolderOpen className="w-3 h-3" />
              Open Folder
            </button>
          </div>
        )}
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => void handleSave()}
            className="h-8 px-3 rounded-md bg-[var(--cd-accent)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
          >
            Save
          </button>
          {server.kind === 'remote' && (
            <button
              onClick={() => void handleTest()}
              disabled={testing}
              className="h-8 px-3 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border-strong)] text-xs text-[var(--cd-text)] cursor-pointer"
            >
              {testing ? 'Testing…' : 'Test Connection'}
            </button>
          )}
        </div>
      </section>

      <section className="rounded-lg bg-[var(--cd-surface)] border border-red-500/30 p-4 space-y-2">
        <h2 className="text-sm font-semibold text-[var(--cd-danger)]">Danger Zone</h2>
        <p className="text-xs text-[var(--cd-muted)]">
          Removes this server entry from CraftDock. Local server files on disk are kept safe.
        </p>
        <button
          onClick={() => void handleDelete()}
          className="h-8 px-3 rounded-md bg-[var(--cd-danger-soft)] hover:bg-red-500/20 border border-red-500/40 text-xs font-semibold text-[var(--cd-danger)] cursor-pointer"
        >
          Remove Server
        </button>
      </section>
    </div>
  )
}
