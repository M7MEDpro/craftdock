import { create } from 'zustand'
import type {
  AgentBridgeStatus,
  AgentCallLog,
  AltAccount,
  AppSettings,
  BuildWatcher,
  CachedJar,
  ClientInstance,
  ConsoleLine,
  DownloadProgress,
  InstalledClientVersion,
  JavaRuntime,
  NetworkConfig,
  ServerConfig,
  ServerRuntimeState,
  WatcherDeployEvent,
  WorkspaceProfile
} from '@shared/types'

export type ActiveNav =
  | { kind: 'overview' }
  | { kind: 'server'; serverId: string; tab?: 'console' | 'plugins' | 'configs' | 'versions' | 'settings'; openConfigPath?: string }
  | { kind: 'network'; networkId: string }
  | { kind: 'alts' }
  | { kind: 'watchers' }
  | { kind: 'cache' }
  | { kind: 'agents' }
  | { kind: 'settings' }

export interface Toast {
  id: string
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message?: string
}

interface AppStore {
  ready: boolean
  workspaces: WorkspaceProfile[]
  activeWorkspaceId: string
  servers: ServerConfig[]
  networks: NetworkConfig[]
  alts: AltAccount[]
  watchers: BuildWatcher[]
  cachedJars: CachedJar[]
  settings: AppSettings
  javaRuntimes: JavaRuntime[]
  installedClientVersions: InstalledClientVersion[]
  runningClients: ClientInstance[]
  agentStatus: AgentBridgeStatus | null
  agentCallLogs: AgentCallLog[]
  runtimeStates: Record<string, ServerRuntimeState>
  logs: Record<string, ConsoleLine[]>
  activeDownload: DownloadProgress | null
  deployHistory: WatcherDeployEvent[]
  toasts: Toast[]

  nav: ActiveNav
  commandPaletteOpen: boolean
  createServerOpen: boolean
  createServerMode: 'new' | 'import' | 'remote'
  createNetworkOpen: boolean
  createWorkspaceOpen: boolean

  init: () => Promise<void>
  refreshState: () => Promise<void>
  refreshJava: () => Promise<void>
  refreshClientVersions: () => Promise<void>
  loadServerLogs: (serverId: string) => Promise<void>
  clearServerLogs: (serverId: string) => Promise<void>

  setNav: (nav: ActiveNav) => void
  setAgentStatus: (status: AgentBridgeStatus) => void
  setCommandPaletteOpen: (open: boolean) => void
  openCreateServer: (mode?: 'new' | 'import' | 'remote') => void
  closeCreateServer: () => void
  setCreateNetworkOpen: (open: boolean) => void
  setCreateWorkspaceOpen: (open: boolean) => void

  pushToast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void

  switchWorkspace: (id: string) => Promise<void>
  restartServer: (serverId: string) => Promise<void>
  startServer: (serverId: string) => Promise<void>
  stopServer: (serverId: string) => Promise<void>
  killServer: (serverId: string) => Promise<void>
  restartNetwork: (networkId: string) => Promise<void>
  startNetwork: (networkId: string) => Promise<void>
  stopNetwork: (networkId: string) => Promise<void>
  quickLaunchAlt: (altId: string, serverAddress?: string) => Promise<void>
}

const DEFAULT_SETTINGS: AppSettings = {
  workspaceRoot: '',
  minecraftDir: '',
  defaultJavaPath: '',
  theme: 'dark',
  clientWidth: 1280,
  clientHeight: 720
}

let unsubs: Array<() => void> = []
// Batch high-frequency console lines to avoid per-line React re-renders during startup floods
let pendingLogLines: Record<string, ConsoleLine[]> = {}
let logFlushTimer: ReturnType<typeof setTimeout> | null = null

export const useAppStore = create<AppStore>((set, get) => ({
  ready: false,
  workspaces: [],
  activeWorkspaceId: '',
  servers: [],
  networks: [],
  alts: [],
  watchers: [],
  cachedJars: [],
  settings: DEFAULT_SETTINGS,
  javaRuntimes: [],
  installedClientVersions: [],
  runningClients: [],
  agentStatus: null,
  agentCallLogs: [],
  runtimeStates: {},
  logs: {},
  activeDownload: null,
  deployHistory: [],
  toasts: [],

  nav: { kind: 'overview' },
  commandPaletteOpen: false,
  createServerOpen: false,
  createServerMode: 'new',
  createNetworkOpen: false,
  createWorkspaceOpen: false,

  init: async () => {
    unsubs.forEach((u) => u())
    unsubs = [
      window.craftdock.on.consoleLine((line) => {
        if (!pendingLogLines[line.serverId]) pendingLogLines[line.serverId] = []
        pendingLogLines[line.serverId].push(line)
        if (!logFlushTimer) {
          logFlushTimer = setTimeout(() => {
            const batch = pendingLogLines
            pendingLogLines = {}
            logFlushTimer = null
            set((s) => {
              const nextLogs = { ...s.logs }
              for (const [serverId, incoming] of Object.entries(batch)) {
                const combined = (nextLogs[serverId] || []).concat(incoming)
                nextLogs[serverId] = combined.length > 2000 ? combined.slice(-2000) : combined
              }
              return { logs: nextLogs }
            })
          }, 50)
        }
      }),
      window.craftdock.on.serverState((state) => {
        set((s) => ({
          runtimeStates: { ...s.runtimeStates, [state.serverId]: state }
        }))
      }),
      window.craftdock.on.downloadProgress((progress) => {
        set({
          activeDownload:
            progress.status === 'done' || progress.status === 'cached' || progress.status === 'error'
              ? null
              : progress
        })
      }),
      window.craftdock.on.watcherDeployed((ev) => {
        set((s) => ({ deployHistory: [ev, ...s.deployHistory].slice(0, 30) }))
        if (ev.error) {
          get().pushToast({ type: 'error', title: `Deploy failed: ${ev.fileName}`, message: ev.error })
        } else {
          get().pushToast({
            type: 'success',
            title: `Deployed ${ev.fileName}`,
            message: `→ ${ev.targetNames.join(', ')}${ev.autoAction !== 'none' ? ` (${ev.autoAction})` : ''}`
          })
        }
      }),
      window.craftdock.on.clientInstances((instances) => {
        set({ runningClients: instances })
      }),
      window.craftdock.on.agentCall((entry) => {
        set((s) => ({ agentCallLogs: [entry, ...s.agentCallLogs].slice(0, 50) }))
      })
    ]

    await get().refreshState()
    const [states, runningClients, javaRuntimes, installedClientVersions, agentStatus, agentCallLogs] =
      await Promise.all([
        window.craftdock.server.getStates(),
        window.craftdock.client.getRunning(),
        window.craftdock.java.detect(),
        window.craftdock.client.listVersions(),
        window.craftdock.agent.getStatus(),
        window.craftdock.agent.getCallLogs()
      ])
    set({
      runtimeStates: states,
      runningClients,
      javaRuntimes,
      installedClientVersions,
      agentStatus,
      agentCallLogs,
      ready: true
    })

    const theme = get().settings.theme || 'dark'
    document.documentElement.setAttribute('data-theme', theme)
  },

  refreshState: async () => {
    const state = await window.craftdock.workspace.getState()
    set({
      workspaces: state.workspaces,
      activeWorkspaceId: state.activeWorkspaceId,
      servers: state.servers,
      networks: state.networks,
      alts: state.alts,
      watchers: state.watchers,
      cachedJars: state.cachedJars,
      settings: state.settings
    })
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'dark')
  },

  refreshJava: async () => {
    const javaRuntimes = await window.craftdock.java.detect()
    set({ javaRuntimes })
  },

  refreshClientVersions: async () => {
    const installedClientVersions = await window.craftdock.client.listVersions()
    set({ installedClientVersions })
  },

  loadServerLogs: async (serverId) => {
    const lines = await window.craftdock.server.getLogs(serverId)
    set((s) => ({ logs: { ...s.logs, [serverId]: lines } }))
  },

  clearServerLogs: async (serverId) => {
    await window.craftdock.server.clearLogs(serverId)
    set((s) => ({ logs: { ...s.logs, [serverId]: [] } }))
  },

  setNav: (nav) => set({ nav }),
  setAgentStatus: (agentStatus) => set({ agentStatus }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  openCreateServer: (mode = 'new') => set({ createServerOpen: true, createServerMode: mode }),
  closeCreateServer: () => set({ createServerOpen: false }),
  setCreateNetworkOpen: (open) => set({ createNetworkOpen: open }),
  setCreateWorkspaceOpen: (open) => set({ createWorkspaceOpen: open }),

  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }))
    setTimeout(() => get().dismissToast(id), 4500)
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  },

  switchWorkspace: async (id) => {
    const res = await window.craftdock.workspace.switch(id)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Could not switch workspace', message: res.error })
      return
    }
    await get().refreshState()
    set({ nav: { kind: 'overview' } })
    get().pushToast({ type: 'info', title: `Switched to ${res.data?.name}` })
  },

  startServer: async (serverId) => {
    const res = await window.craftdock.server.start(serverId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to start server', message: res.error })
    }
  },

  stopServer: async (serverId) => {
    const res = await window.craftdock.server.stop(serverId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to stop server', message: res.error })
    }
  },

  restartServer: async (serverId) => {
    const srv = get().servers.find((s) => s.id === serverId)
    get().pushToast({
      type: 'info',
      title: `Restarting ${srv?.name || 'server'}…`
    })
    const res = await window.craftdock.server.restart(serverId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to restart server', message: res.error })
    }
  },

  killServer: async (serverId) => {
    const res = await window.craftdock.server.kill(serverId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to kill server', message: res.error })
    }
  },

  startNetwork: async (networkId) => {
    const res = await window.craftdock.network.start(networkId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to start network', message: res.error })
    }
  },

  stopNetwork: async (networkId) => {
    const res = await window.craftdock.network.stop(networkId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to stop network', message: res.error })
    }
  },

  restartNetwork: async (networkId) => {
    const net = get().networks.find((n) => n.id === networkId)
    get().pushToast({ type: 'info', title: `Restarting ${net?.name || 'network'}…` })
    const res = await window.craftdock.network.restart(networkId)
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Failed to restart network', message: res.error })
    }
  },

  quickLaunchAlt: async (altId, serverAddress) => {
    const { installedClientVersions, alts, settings } = get()
    const alt = alts.find((a) => a.id === altId)
    const version = installedClientVersions[0]?.id
    if (!version) {
      get().pushToast({
        type: 'warning',
        title: 'No Minecraft client version found',
        message: 'Check your .minecraft folder in Settings or Client & Alts.'
      })
      get().setNav({ kind: 'alts' })
      return
    }
    const res = await window.craftdock.client.launch({
      altId,
      version,
      serverAddress,
      width: settings.clientWidth,
      height: settings.clientHeight
    })
    if (!res.ok) {
      get().pushToast({ type: 'error', title: 'Client launch failed', message: res.error })
    } else {
      get().pushToast({
        type: 'success',
        title: `Launching ${alt?.username || 'Alt'} (${version})`,
        message: serverAddress ? `Auto-joining ${serverAddress}` : 'Opening main menu'
      })
    }
  }
}))
