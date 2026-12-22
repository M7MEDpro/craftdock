import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  ActionResult,
  AgentBridgeConfig,
  AgentBridgeStatus,
  AgentCallLog,
  AltAccount,
  AppSettings,
  BuildWatcher,
  CachedJar,
  ClientInstance,
  ConfigFileNode,
  ConsoleLine,
  CreateLocalServerInput,
  CreateNetworkInput,
  CreateRemoteServerInput,
  DownloadProgress,
  FolderInspectionResult,
  ImportLocalServerInput,
  InstalledClientVersion,
  JavaRuntime,
  LaunchClientInput,
  NetworkConfig,
  PluginInfo,
  RemoteConfig,
  ServerConfig,
  ServerRuntimeState,
  ServerSoftware,
  WatcherDeployEvent,
  WorkspaceProfile,
  WorkspaceState,
  YamlValidationResult
} from '@shared/types'

const api = {
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),
  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    maximize: (): Promise<boolean> => ipcRenderer.invoke('window:maximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close')
  },
  dialog: {
    pickDirectory: (): Promise<string | null> => ipcRenderer.invoke('dialog:pickDirectory'),
    pickJar: (): Promise<string | null> => ipcRenderer.invoke('dialog:pickJar')
  },
  shell: {
    openPath: (targetPath: string): Promise<boolean> => ipcRenderer.invoke('shell:openPath', targetPath)
  },
  workspace: {
    getState: (): Promise<WorkspaceState> => ipcRenderer.invoke('workspace:getState'),
    switch: (id: string): Promise<ActionResult<WorkspaceProfile>> =>
      ipcRenderer.invoke('workspace:switch', id),
    create: (input: {
      name: string
      rootDir?: string
      accentColor?: string
    }): Promise<ActionResult<WorkspaceProfile>> => ipcRenderer.invoke('workspace:create', input),
    update: (
      id: string,
      patch: Partial<Pick<WorkspaceProfile, 'name' | 'rootDir' | 'accentColor'>>
    ): Promise<ActionResult<WorkspaceProfile | undefined>> =>
      ipcRenderer.invoke('workspace:update', id, patch),
    delete: (id: string): Promise<ActionResult<boolean>> => ipcRenderer.invoke('workspace:delete', id)
  },
  settings: {
    update: (patch: Partial<AppSettings>): Promise<ActionResult<AppSettings>> =>
      ipcRenderer.invoke('settings:update', patch)
  },
  java: {
    detect: (): Promise<JavaRuntime[]> => ipcRenderer.invoke('java:detect')
  },
  server: {
    inspectFolder: (dir: string): Promise<ActionResult<FolderInspectionResult>> =>
      ipcRenderer.invoke('server:inspectFolder', dir),
    importLocal: (input: ImportLocalServerInput): Promise<ActionResult<ServerConfig>> =>
      ipcRenderer.invoke('server:importLocal', input),
    createLocal: (input: CreateLocalServerInput): Promise<ActionResult<ServerConfig>> =>
      ipcRenderer.invoke('server:createLocal', input),
    createRemote: (input: CreateRemoteServerInput): Promise<ActionResult<ServerConfig>> =>
      ipcRenderer.invoke('server:createRemote', input),
    update: (
      id: string,
      patch: Partial<ServerConfig>
    ): Promise<ActionResult<ServerConfig | undefined>> =>
      ipcRenderer.invoke('server:update', id, patch),
    delete: (id: string): Promise<ActionResult<boolean>> => ipcRenderer.invoke('server:delete', id),
    start: (id: string): Promise<ActionResult<ServerRuntimeState>> =>
      ipcRenderer.invoke('server:start', id),
    stop: (id: string): Promise<ActionResult<void>> => ipcRenderer.invoke('server:stop', id),
    restart: (id: string): Promise<ActionResult<void>> => ipcRenderer.invoke('server:restart', id),
    kill: (id: string): Promise<ActionResult<void>> => ipcRenderer.invoke('server:kill', id),
    command: (id: string, command: string): Promise<ActionResult<string>> =>
      ipcRenderer.invoke('server:command', id, command),
    getLogs: (id: string): Promise<ConsoleLine[]> => ipcRenderer.invoke('server:getLogs', id),
    clearLogs: (id: string): Promise<void> => ipcRenderer.invoke('server:clearLogs', id),
    getStates: (): Promise<Record<string, ServerRuntimeState>> =>
      ipcRenderer.invoke('server:getStates'),
    switchVersion: (
      serverId: string,
      software: ServerSoftware,
      version: string
    ): Promise<ActionResult<ServerConfig>> =>
      ipcRenderer.invoke('server:switchVersion', serverId, software, version),
    testRemote: (remote: RemoteConfig): Promise<ActionResult<string>> =>
      ipcRenderer.invoke('server:testRemote', remote)
  },
  network: {
    create: (
      input: CreateNetworkInput
    ): Promise<ActionResult<{ network: NetworkConfig; proxy: ServerConfig; backends: ServerConfig[] }>> =>
      ipcRenderer.invoke('network:create', input),
    delete: (networkId: string): Promise<ActionResult<boolean>> =>
      ipcRenderer.invoke('network:delete', networkId),
    start: (networkId: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('network:start', networkId),
    stop: (networkId: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('network:stop', networkId),
    restart: (networkId: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('network:restart', networkId)
  },
  plugin: {
    list: (serverId: string): Promise<ActionResult<PluginInfo[]>> =>
      ipcRenderer.invoke('plugin:list', serverId),
    toggle: (serverId: string, fileName: string): Promise<ActionResult<string>> =>
      ipcRenderer.invoke('plugin:toggle', serverId, fileName),
    install: (serverId: string, sourceFilePath: string): Promise<ActionResult<string>> =>
      ipcRenderer.invoke('plugin:install', serverId, sourceFilePath),
    delete: (serverId: string, fileName: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('plugin:delete', serverId, fileName)
  },
  watcher: {
    add: (input: Omit<BuildWatcher, 'id' | 'workspaceId'>): Promise<ActionResult<BuildWatcher>> =>
      ipcRenderer.invoke('watcher:add', input),
    toggle: (id: string, enabled: boolean): Promise<ActionResult<BuildWatcher | undefined>> =>
      ipcRenderer.invoke('watcher:toggle', id, enabled),
    delete: (id: string): Promise<ActionResult<boolean>> => ipcRenderer.invoke('watcher:delete', id),
    deployNow: (id: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('watcher:deployNow', id)
  },
  config: {
    list: (serverId: string): Promise<ActionResult<ConfigFileNode[]>> =>
      ipcRenderer.invoke('config:list', serverId),
    read: (serverId: string, relativePath: string): Promise<ActionResult<string>> =>
      ipcRenderer.invoke('config:read', serverId, relativePath),
    write: (serverId: string, relativePath: string, content: string): Promise<ActionResult<void>> =>
      ipcRenderer.invoke('config:write', serverId, relativePath, content),
    validateYaml: (content: string): Promise<YamlValidationResult> =>
      ipcRenderer.invoke('config:validateYaml', content)
  },
  version: {
    list: (software: ServerSoftware): Promise<ActionResult<string[]>> =>
      ipcRenderer.invoke('version:list', software),
    download: (software: ServerSoftware, version: string): Promise<ActionResult<CachedJar>> =>
      ipcRenderer.invoke('version:download', software, version),
    deleteCached: (id: string): Promise<ActionResult<boolean>> =>
      ipcRenderer.invoke('version:deleteCached', id)
  },
  alt: {
    add: (input: {
      username: string
      tag?: string
      notes?: string
      accentColor?: string
    }): Promise<ActionResult<AltAccount>> => ipcRenderer.invoke('alt:add', input),
    update: (
      id: string,
      patch: { username?: string; tag?: string; notes?: string; accentColor?: string }
    ): Promise<ActionResult<AltAccount | undefined>> =>
      ipcRenderer.invoke('alt:update', id, patch),
    delete: (id: string): Promise<ActionResult<boolean>> => ipcRenderer.invoke('alt:delete', id)
  },
  client: {
    listVersions: (minecraftDir?: string): Promise<InstalledClientVersion[]> =>
      ipcRenderer.invoke('client:listVersions', minecraftDir),
    launch: (input: LaunchClientInput): Promise<ActionResult<ClientInstance>> =>
      ipcRenderer.invoke('client:launch', input),
    kill: (pid: number): Promise<ActionResult<boolean>> => ipcRenderer.invoke('client:kill', pid),
    getRunning: (): Promise<ClientInstance[]> => ipcRenderer.invoke('client:getRunning')
  },
  agent: {
    getStatus: (): Promise<AgentBridgeStatus> => ipcRenderer.invoke('agent:getStatus'),
    getCallLogs: (): Promise<AgentCallLog[]> => ipcRenderer.invoke('agent:getCallLogs'),
    updateConfig: (patch: Partial<AgentBridgeConfig>): Promise<ActionResult<AgentBridgeStatus>> =>
      ipcRenderer.invoke('agent:updateConfig', patch),
    regenerateToken: (): Promise<ActionResult<AgentBridgeStatus>> =>
      ipcRenderer.invoke('agent:regenerateToken')
  },
  on: {
    consoleLine: (cb: (line: ConsoleLine) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, line: ConsoleLine) => cb(line)
      ipcRenderer.on('console:line', handler)
      return () => ipcRenderer.removeListener('console:line', handler)
    },
    serverState: (cb: (state: ServerRuntimeState) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, state: ServerRuntimeState) => cb(state)
      ipcRenderer.on('server:state', handler)
      return () => ipcRenderer.removeListener('server:state', handler)
    },
    downloadProgress: (cb: (progress: DownloadProgress) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, progress: DownloadProgress) => cb(progress)
      ipcRenderer.on('download:progress', handler)
      return () => ipcRenderer.removeListener('download:progress', handler)
    },
    watcherDeployed: (cb: (ev: WatcherDeployEvent) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, ev: WatcherDeployEvent) => cb(ev)
      ipcRenderer.on('watcher:deployed', handler)
      return () => ipcRenderer.removeListener('watcher:deployed', handler)
    },
    clientInstances: (cb: (instances: ClientInstance[]) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, instances: ClientInstance[]) => cb(instances)
      ipcRenderer.on('client:instances', handler)
      return () => ipcRenderer.removeListener('client:instances', handler)
    },
    agentCall: (cb: (entry: AgentCallLog) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, entry: AgentCallLog) => cb(entry)
      ipcRenderer.on('agent:call', handler)
      return () => ipcRenderer.removeListener('agent:call', handler)
    }
  }
}

export type CraftDockAPI = typeof api

contextBridge.exposeInMainWorld('craftdock', api)
