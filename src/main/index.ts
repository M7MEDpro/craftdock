import { app, BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'path'
import { WorkspaceStore } from './store/workspaceStore'
import { AgentBridge } from './services/agentBridge'
import { ClientLauncher } from './services/clientLauncher'
import { ConfigService } from './services/configService'
import { PluginService } from './services/pluginService'
import { ServerManager } from './services/serverManager'
import { VersionService } from './services/versionService'
import { registerIpcHandlers } from './ipc/handlers'

let mainWindow: BrowserWindow | null = null
let serverManager: ServerManager | null = null
let pluginService: PluginService | null = null
let clientLauncher: ClientLauncher | null = null
let agentBridge: AgentBridge | null = null

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 1080,
    minHeight: 700,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#080A0D',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.once('ready-to-show', () => {
    win.show()
    const screenshotPath = process.env.CRAFTDOCK_SCREENSHOT_PATH
    if (screenshotPath) {
      setTimeout(async () => {
        try {
          await win.webContents.executeJavaScript('document.fonts.ready')
          const image = await win.webContents.capturePage()
          fs.mkdirSync(path.dirname(screenshotPath), { recursive: true })
          fs.writeFileSync(screenshotPath, image.toPNG())
          console.log('SCREENSHOT_SAVED:', screenshotPath)
        } catch (err) {
          console.error('SCREENSHOT_ERROR:', err)
        } finally {
          app.quit()
        }
      }, 2200)
    }
  })

  const hash = process.env.CRAFTDOCK_INITIAL_HASH || undefined
  if (process.env.ELECTRON_RENDERER_URL) {
    const url = hash ? `${process.env.ELECTRON_RENDERER_URL}${hash}` : process.env.ELECTRON_RENDERER_URL
    void win.loadURL(url)
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
  }

  return win
}

app.whenReady().then(() => {
  const store = new WorkspaceStore()
  const versionService = new VersionService(store)
  serverManager = new ServerManager(store, versionService)
  pluginService = new PluginService(store, serverManager)
  const configService = new ConfigService(store)
  clientLauncher = new ClientLauncher(store)
  const stdioScriptPath = path.join(app.getAppPath(), 'scripts', 'craftdock-mcp-stdio.mjs')
  agentBridge = new AgentBridge(
    store,
    serverManager,
    pluginService,
    configService,
    clientLauncher,
    stdioScriptPath
  )

  registerIpcHandlers(() => mainWindow, {
    store,
    versionService,
    serverManager,
    pluginService,
    configService,
    clientLauncher,
    agentBridge
  })

  pluginService.initWatchers()
  void agentBridge.start()
  mainWindow = createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow()
    }
  })
})

app.on('before-quit', () => {
  void agentBridge?.stop()
  pluginService?.disposeAll()
  serverManager?.shutdownAll()
  clientLauncher?.killAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
