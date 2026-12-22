import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import fs from 'fs'
import type {
  ActionResult,
  AgentBridgeConfig,
  AppSettings,
  BuildWatcher,
  CreateLocalServerInput,
  CreateNetworkInput,
  CreateRemoteServerInput,
  ImportLocalServerInput,
  LaunchClientInput,
  RemoteConfig,
  ServerConfig,
  ServerSoftware,
  WorkspaceProfile
} from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import { AgentBridge } from '../services/agentBridge'
import { ClientLauncher } from '../services/clientLauncher'
import { ConfigService } from '../services/configService'
import { detectJavaRuntimes } from '../services/javaDetector'
import { PluginService } from '../services/pluginService'
import { testRemoteConnection } from '../services/remoteService'
import { ServerManager } from '../services/serverManager'
import { VersionService } from '../services/versionService'

function wrap<T>(fn: () => Promise<T> | T): Promise<ActionResult<T>> {
  return Promise.resolve()
    .then(fn)
    .then((data) => ({ ok: true, data }))
    .catch((err) => ({
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    }))
}

export interface Services {
  store: WorkspaceStore
  versionService: VersionService
  serverManager: ServerManager
  pluginService: PluginService
  configService: ConfigService
  clientLauncher: ClientLauncher
  agentBridge: AgentBridge
}

export function registerIpcHandlers(getWindow: () => BrowserWindow | null, services: Services): void {
  const send = (channel: string, payload: unknown) => {
    const win = getWindow()
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload)
    }
  }

  services.serverManager.setListeners({
    onConsoleLine: (line) => send('console:line', line),
    onStateChange: (state) => send('server:state', state),
    onDownloadProgress: (progress) => send('download:progress', progress)
  })
  services.pluginService.setDeployListener((ev) => send('watcher:deployed', ev))
  services.clientLauncher.setChangeListener((instances) => send('client:instances', instances))
  services.agentBridge.setCallLogListener((entry) => send('agent:call', entry))

  // Window controls
  ipcMain.handle('window:minimize', () => getWindow()?.minimize())
  ipcMain.handle('window:maximize', () => {
    const win = getWindow()
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })
  ipcMain.handle('window:close', () => getWindow()?.close())

  // Native dialogs & shell
  ipcMain.handle('dialog:pickDirectory', async () => {
    const win = getWindow()
    const res = await dialog.showOpenDialog(win || undefined!, {
      properties: ['openDirectory', 'createDirectory']
    })
    return res.canceled ? null : res.filePaths[0] || null
  })
  ipcMain.handle('dialog:pickJar', async () => {
    const win = getWindow()
    const res = await dialog.showOpenDialog(win || undefined!, {
      properties: ['openFile'],
      filters: [{ name: 'JAR Archives', extensions: ['jar'] }]
    })
    return res.canceled ? null : res.filePaths[0] || null
  })
  ipcMain.handle('shell:openPath', async (_e, targetPath: string) => {
    if (targetPath && fs.existsSync(targetPath)) {
      await shell.openPath(targetPath)
      return true
    }
    return false
  })

  // Workspace & Settings
  ipcMain.handle('workspace:getState', () => services.store.getState())
  ipcMain.handle('workspace:switch', (_e, id: string) =>
    wrap(() => services.store.setActiveWorkspace(id))
  )
  ipcMain.handle(
    'workspace:create',
    (_e, input: { name: string; rootDir?: string; accentColor?: string }) =>
      wrap(() => services.store.createWorkspace(input))
  )
  ipcMain.handle(
    'workspace:update',
    (_e, id: string, patch: Partial<Pick<WorkspaceProfile, 'name' | 'rootDir' | 'accentColor'>>) =>
      wrap(() => services.store.updateWorkspace(id, patch))
  )
  ipcMain.handle('workspace:delete', (_e, id: string) =>
    wrap(() => services.store.deleteWorkspace(id))
  )
  ipcMain.handle('settings:update', (_e, patch: Partial<AppSettings>) =>
    wrap(() => services.store.updateSettings(patch))
  )

  // Java Detection
  ipcMain.handle('java:detect', () => detectJavaRuntimes())

  // Servers
  ipcMain.handle('server:inspectFolder', (_e, dir: string) =>
    wrap(() => services.serverManager.inspectLocalFolder(dir))
  )
  ipcMain.handle('server:importLocal', (_e, input: ImportLocalServerInput) =>
    wrap(() => services.serverManager.importLocalServer(input))
  )
  ipcMain.handle('server:createLocal', (_e, input: CreateLocalServerInput) =>
    wrap(() => services.serverManager.createLocalServer(input))
  )
  ipcMain.handle('server:createRemote', (_e, input: CreateRemoteServerInput) =>
    wrap(() => services.serverManager.createRemoteServer(input))
  )
  ipcMain.handle('server:update', (_e, id: string, patch: Partial<ServerConfig>) =>
    wrap(() => services.store.updateServer(id, patch))
  )
  ipcMain.handle('server:delete', (_e, id: string) =>
    wrap(() => {
      services.serverManager.killServer(id)
      return services.store.removeServer(id)
    })
  )
  ipcMain.handle('server:start', (_e, id: string) =>
    wrap(() => services.serverManager.startServer(id))
  )
  ipcMain.handle('server:stop', (_e, id: string) =>
    wrap(() => services.serverManager.stopServer(id))
  )
  ipcMain.handle('server:restart', (_e, id: string) =>
    wrap(() => services.serverManager.restartServer(id))
  )
  ipcMain.handle('server:kill', (_e, id: string) =>
    wrap(() => services.serverManager.killServer(id))
  )
  ipcMain.handle('server:command', (_e, id: string, command: string) =>
    wrap(() => services.serverManager.sendCommand(id, command))
  )
  ipcMain.handle('server:getLogs', (_e, id: string) => services.serverManager.getLogs(id))
  ipcMain.handle('server:clearLogs', (_e, id: string) => {
    services.serverManager.clearLogs(id)
  })
  ipcMain.handle('server:getStates', () => services.serverManager.getAllRuntimeStates())
  ipcMain.handle(
    'server:switchVersion',
    (_e, serverId: string, software: ServerSoftware, version: string) =>
      wrap(() => services.serverManager.switchServerVersion(serverId, software, version))
  )
  ipcMain.handle('server:testRemote', (_e, remote: RemoteConfig) =>
    wrap(() => testRemoteConnection(remote))
  )

  // Networks
  ipcMain.handle('network:create', (_e, input: CreateNetworkInput) =>
    wrap(() => services.serverManager.createNetwork(input))
  )
  ipcMain.handle('network:delete', (_e, networkId: string) =>
    wrap(() => {
      const net = services.store.getNetwork(networkId)
      if (net) {
        services.serverManager.killServer(net.proxyServerId)
        services.store.removeServer(net.proxyServerId)
        for (const bid of net.backendServerIds) {
          services.serverManager.killServer(bid)
          services.store.removeServer(bid)
        }
      }
      return services.store.removeNetwork(networkId)
    })
  )
  ipcMain.handle('network:start', (_e, networkId: string) =>
    wrap(() => services.serverManager.startNetwork(networkId))
  )
  ipcMain.handle('network:stop', (_e, networkId: string) =>
    wrap(() => services.serverManager.stopNetwork(networkId))
  )
  ipcMain.handle('network:restart', (_e, networkId: string) =>
    wrap(() => services.serverManager.restartNetwork(networkId))
  )

  // Plugins
  ipcMain.handle('plugin:list', (_e, serverId: string) =>
    wrap(() => services.pluginService.listPlugins(serverId))
  )
  ipcMain.handle('plugin:toggle', (_e, serverId: string, fileName: string) =>
    wrap(() => services.pluginService.togglePlugin(serverId, fileName))
  )
  ipcMain.handle('plugin:install', (_e, serverId: string, sourceFilePath: string) =>
    wrap(() => services.pluginService.installPlugin(serverId, sourceFilePath))
  )
  ipcMain.handle('plugin:delete', (_e, serverId: string, fileName: string) =>
    wrap(() => services.pluginService.deletePlugin(serverId, fileName))
  )

  // Build Watchers
  ipcMain.handle('watcher:add', (_e, input: Omit<BuildWatcher, 'id' | 'workspaceId'>) =>
    wrap(() => services.pluginService.addWatcher(input))
  )
  ipcMain.handle('watcher:toggle', (_e, id: string, enabled: boolean) =>
    wrap(() => services.pluginService.toggleWatcher(id, enabled))
  )
  ipcMain.handle('watcher:delete', (_e, id: string) =>
    wrap(() => services.pluginService.removeWatcher(id))
  )
  ipcMain.handle('watcher:deployNow', (_e, id: string) =>
    wrap(() => services.pluginService.deployWatcherNow(id))
  )

  // Configs
  ipcMain.handle('config:list', (_e, serverId: string) =>
    wrap(() => services.configService.listConfigs(serverId))
  )
  ipcMain.handle('config:read', (_e, serverId: string, relativePath: string) =>
    wrap(() => services.configService.readConfig(serverId, relativePath))
  )
  ipcMain.handle('config:write', (_e, serverId: string, relativePath: string, content: string) =>
    wrap(() => services.configService.writeConfig(serverId, relativePath, content))
  )
  ipcMain.handle('config:validateYaml', (_e, content: string) =>
    services.configService.validateYaml(content)
  )

  // Versions & JAR Cache
  ipcMain.handle('version:list', (_e, software: ServerSoftware) =>
    wrap(() => services.versionService.listVersions(software))
  )
  ipcMain.handle('version:download', (_e, software: ServerSoftware, version: string) =>
    wrap(() =>
      services.versionService.downloadAndCacheJar(software, version, (p) =>
        send('download:progress', p)
      )
    )
  )
  ipcMain.handle('version:deleteCached', (_e, id: string) =>
    wrap(() => services.store.removeCachedJar(id))
  )

  // Alts & Client Launcher
  ipcMain.handle(
    'alt:add',
    (_e, input: { username: string; tag?: string; notes?: string; accentColor?: string }) =>
      wrap(() => services.store.addAlt(input))
  )
  ipcMain.handle(
    'alt:update',
    (_e, id: string, patch: { username?: string; tag?: string; notes?: string; accentColor?: string }) =>
      wrap(() => services.store.updateAlt(id, patch))
  )
  ipcMain.handle('alt:delete', (_e, id: string) =>
    wrap(() => services.store.removeAlt(id))
  )
  ipcMain.handle('client:listVersions', (_e, minecraftDir?: string) =>
    services.clientLauncher.listInstalledVersions(minecraftDir)
  )
  ipcMain.handle('client:launch', (_e, input: LaunchClientInput) =>
    wrap(() => services.clientLauncher.launchClient(input))
  )
  ipcMain.handle('client:kill', (_e, pid: number) =>
    wrap(() => services.clientLauncher.killInstance(pid))
  )
  ipcMain.handle('client:getRunning', () => services.clientLauncher.getRunningInstances())

  // AI Agent Bridge (MCP + REST)
  ipcMain.handle('agent:getStatus', () => services.agentBridge.getStatus())
  ipcMain.handle('agent:getCallLogs', () => services.agentBridge.getCallLogs())
  ipcMain.handle('agent:updateConfig', (_e, patch: Partial<AgentBridgeConfig>) =>
    wrap(() => services.agentBridge.updateConfig(patch))
  )
  ipcMain.handle('agent:regenerateToken', () =>
    wrap(() => services.agentBridge.regenerateToken())
  )
}
