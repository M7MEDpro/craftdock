import AdmZip from 'adm-zip'
import chokidar, { type FSWatcher } from 'chokidar'
import fs from 'fs'
import yaml from 'js-yaml'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import type { BuildWatcher, PluginInfo, WatcherDeployEvent } from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import {
  sftpDeleteFile,
  sftpListDir,
  sftpRenameFile,
  sftpUploadFile
} from './remoteService'
import { ServerManager } from './serverManager'

interface RawPluginMeta {
  name?: string
  version?: string | number
  description?: string
  author?: string
  authors?: string[]
  main?: string
  'api-version'?: string | number
}

function readJarMetadata(jarPath: string, fallbackName: string): Omit<PluginInfo, 'fileName' | 'enabled' | 'sizeBytes' | 'modifiedAt' | 'configFolder'> {
  const base = fallbackName.replace(/\.jar(\.disabled)?$/i, '')
  try {
    const zip = new AdmZip(jarPath)
    const ymlNames = ['paper-plugin.yml', 'plugin.yml', 'bungee.yml']
    for (const entryName of ymlNames) {
      const entry = zip.getEntry(entryName)
      if (!entry) continue
      const text = entry.getData().toString('utf-8')
      const doc = (yaml.load(text) || {}) as RawPluginMeta
      const authors = Array.isArray(doc.authors)
        ? doc.authors.map(String)
        : doc.author
          ? [String(doc.author)]
          : undefined
      return {
        name: doc.name ? String(doc.name) : base,
        version: doc.version !== undefined ? String(doc.version) : 'unknown',
        description: doc.description ? String(doc.description) : undefined,
        authors,
        main: doc.main ? String(doc.main) : undefined,
        apiVersion: doc['api-version'] !== undefined ? String(doc['api-version']) : undefined
      }
    }

    const velEntry = zip.getEntry('velocity-plugin.json')
    if (velEntry) {
      const doc = JSON.parse(velEntry.getData().toString('utf-8')) as {
        id?: string
        name?: string
        version?: string
        description?: string
        authors?: string[]
        main?: string
      }
      return {
        name: doc.name || doc.id || base,
        version: doc.version || 'unknown',
        description: doc.description,
        authors: doc.authors,
        main: doc.main
      }
    }
  } catch {
    // Fallback cleanly if JAR is unreadable or corrupt
  }

  return { name: base, version: '—' }
}

export class PluginService {
  private watchers = new Map<string, FSWatcher>()
  private debounceTimers = new Map<string, NodeJS.Timeout>()
  private onDeploy?: (event: WatcherDeployEvent) => void

  constructor(
    private store: WorkspaceStore,
    private serverManager: ServerManager
  ) {}

  public setDeployListener(cb: (event: WatcherDeployEvent) => void): void {
    this.onDeploy = cb
  }

  public initWatchers(): void {
    for (const w of this.store.getWatchers()) {
      if (w.enabled) {
        this.startWatcherInstance(w)
      }
    }
  }

  public async listPlugins(serverId: string): Promise<PluginInfo[]> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') return []
      const entries = await sftpListDir(server.remote, 'plugins')
      const dirNames = new Set(entries.filter((e) => e.isDirectory).map((e) => e.name.toLowerCase()))

      return entries
        .filter((e) => !e.isDirectory && /\.jar(\.disabled)?$/i.test(e.name))
        .map((e) => {
          const enabled = !e.name.toLowerCase().endsWith('.disabled')
          const cleanName = e.name.replace(/\.jar(\.disabled)?$/i, '')
          const matchedDir = entries.find(
            (d) => d.isDirectory && cleanName.toLowerCase().includes(d.name.toLowerCase())
          )
          return {
            fileName: e.name,
            enabled,
            sizeBytes: e.sizeBytes,
            modifiedAt: e.modifiedAt,
            name: cleanName,
            version: 'remote',
            configFolder: dirNames.has(cleanName.toLowerCase())
              ? `plugins/${cleanName}`
              : matchedDir
                ? `plugins/${matchedDir.name}`
                : undefined
          }
        })
        .sort((a, b) => a.name.localeCompare(b.name))
    }

    const pluginsDir = path.join(server.directory, 'plugins')
    fs.mkdirSync(pluginsDir, { recursive: true })
    const entries = fs.readdirSync(pluginsDir, { withFileTypes: true })
    const folders = entries.filter((e) => e.isDirectory()).map((e) => e.name)

    const plugins: PluginInfo[] = []
    for (const entry of entries) {
      if (entry.isDirectory()) continue
      if (!/\.jar(\.disabled)?$/i.test(entry.name)) continue

      const fullPath = path.join(pluginsDir, entry.name)
      const stat = fs.statSync(fullPath)
      const enabled = !entry.name.toLowerCase().endsWith('.disabled')
      const meta = readJarMetadata(fullPath, entry.name)

      const matchedFolder = folders.find(
        (f) => f.toLowerCase() === meta.name.toLowerCase()
      ) || folders.find((f) => entry.name.toLowerCase().startsWith(f.toLowerCase()))

      plugins.push({
        fileName: entry.name,
        enabled,
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
        ...meta,
        configFolder: matchedFolder ? `plugins/${matchedFolder}` : undefined
      })
    }

    return plugins.sort((a, b) => a.name.localeCompare(b.name))
  }

  public async togglePlugin(serverId: string, fileName: string): Promise<string> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    const isDisabled = fileName.toLowerCase().endsWith('.disabled')
    const nextName = isDisabled ? fileName.replace(/\.disabled$/i, '') : `${fileName}.disabled`

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') {
        throw new Error('Remote plugin toggle requires SFTP connection.')
      }
      await sftpRenameFile(server.remote, `plugins/${fileName}`, `plugins/${nextName}`)
      return nextName
    }

    const pluginsDir = path.join(server.directory, 'plugins')
    fs.renameSync(path.join(pluginsDir, fileName), path.join(pluginsDir, nextName))
    this.serverManager.appendSystemLog(
      serverId,
      'SYSTEM',
      `${isDisabled ? 'Enabled' : 'Disabled'} plugin: ${nextName}`
    )
    return nextName
  }

  public async installPlugin(serverId: string, sourceFilePath: string): Promise<string> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')
    if (!fs.existsSync(sourceFilePath)) throw new Error('Source JAR file does not exist.')

    const fileName = path.basename(sourceFilePath)

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') {
        throw new Error('Remote plugin upload requires SFTP connection.')
      }
      await sftpUploadFile(server.remote, sourceFilePath, `plugins/${fileName}`)
      return fileName
    }

    const pluginsDir = path.join(server.directory, 'plugins')
    fs.mkdirSync(pluginsDir, { recursive: true })
    fs.copyFileSync(sourceFilePath, path.join(pluginsDir, fileName))
    this.serverManager.appendSystemLog(serverId, 'SYSTEM', `Installed plugin: ${fileName}`)
    return fileName
  }

  public async deletePlugin(serverId: string, fileName: string): Promise<void> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') {
        throw new Error('Remote plugin delete requires SFTP connection.')
      }
      await sftpDeleteFile(server.remote, `plugins/${fileName}`)
      return
    }

    const target = path.join(server.directory, 'plugins', fileName)
    if (fs.existsSync(target)) {
      fs.unlinkSync(target)
      this.serverManager.appendSystemLog(serverId, 'SYSTEM', `Deleted plugin: ${fileName}`)
    }
  }

  // Build Watchers (Gradle / Maven auto-deploy)
  public addWatcher(input: Omit<BuildWatcher, 'id' | 'workspaceId'>): BuildWatcher {
    const watcher: BuildWatcher = {
      id: uuidv4(),
      workspaceId: this.store.getActiveWorkspace().id,
      ...input
    }
    this.store.addWatcher(watcher)
    if (watcher.enabled) {
      this.startWatcherInstance(watcher)
    }
    return watcher
  }

  public toggleWatcher(id: string, enabled: boolean): BuildWatcher | undefined {
    const updated = this.store.updateWatcher(id, { enabled })
    if (!updated) return undefined
    if (enabled) this.startWatcherInstance(updated)
    else this.stopWatcherInstance(id)
    return updated
  }

  public removeWatcher(id: string): boolean {
    this.stopWatcherInstance(id)
    return this.store.removeWatcher(id)
  }

  public async deployWatcherNow(id: string): Promise<void> {
    const watcher = this.store.getWatchers().find((w) => w.id === id)
    if (!watcher) throw new Error('Watcher not found.')
    const target = watcher.sourceGlobOrDir
    if (!fs.existsSync(target)) throw new Error(`Path not found: ${target}`)

    let jarPath = target
    if (fs.statSync(target).isDirectory()) {
      const jars = fs
        .readdirSync(target)
        .filter((f) => f.endsWith('.jar') && !f.endsWith('-sources.jar') && !f.endsWith('-javadoc.jar'))
        .map((f) => ({ name: f, full: path.join(target, f), mtime: fs.statSync(path.join(target, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime)
      if (jars.length === 0) throw new Error('No .jar files found in watcher directory.')
      jarPath = jars[0].full
    }
    await this.executeDeploy(watcher, jarPath)
  }

  private startWatcherInstance(watcher: BuildWatcher): void {
    this.stopWatcherInstance(watcher.id)
    if (!watcher.sourceGlobOrDir || !fs.existsSync(watcher.sourceGlobOrDir)) return

    const fsWatcher = chokidar.watch(watcher.sourceGlobOrDir, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 600, pollInterval: 100 }
    })

    const onFile = (filePath: string) => {
      const base = path.basename(filePath)
      if (!base.endsWith('.jar')) return
      if (base.endsWith('-sources.jar') || base.endsWith('-javadoc.jar') || base.startsWith('original-')) return

      const existingTimer = this.debounceTimers.get(watcher.id)
      if (existingTimer) clearTimeout(existingTimer)
      this.debounceTimers.set(
        watcher.id,
        setTimeout(() => {
          const latest = this.store.getWatchers().find((w) => w.id === watcher.id)
          if (latest && latest.enabled) {
            void this.executeDeploy(latest, filePath)
          }
        }, 700)
      )
    }

    fsWatcher.on('add', onFile)
    fsWatcher.on('change', onFile)
    this.watchers.set(watcher.id, fsWatcher)
  }

  private stopWatcherInstance(id: string): void {
    const existing = this.watchers.get(id)
    if (existing) {
      void existing.close()
      this.watchers.delete(id)
    }
    const timer = this.debounceTimers.get(id)
    if (timer) {
      clearTimeout(timer)
      this.debounceTimers.delete(id)
    }
  }

  private async executeDeploy(watcher: BuildWatcher, filePath: string): Promise<void> {
    const fileName = path.basename(filePath)
    const targetNames: string[] = []
    let errorMsg: string | undefined

    for (const serverId of watcher.targetServerIds) {
      const server = this.store.getServer(serverId)
      if (!server) continue
      try {
        await this.installPlugin(serverId, filePath)
        targetNames.push(server.name)

        const state = this.serverManager.getRuntimeState(serverId)
        if (state.status === 'running') {
          if (watcher.autoAction === 'reload') {
            await this.serverManager.sendCommand(serverId, 'reload confirm').catch(() => {})
          } else if (watcher.autoAction === 'restart') {
            await this.serverManager.restartServer(serverId).catch(() => {})
          }
        }
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : String(err)
      }
    }

    const now = new Date().toISOString()
    this.store.updateWatcher(watcher.id, { lastDeployedAt: now, lastFile: fileName })

    this.onDeploy?.({
      watcherId: watcher.id,
      watcherName: watcher.name,
      fileName,
      targetServerIds: watcher.targetServerIds,
      targetNames,
      timestamp: now,
      autoAction: watcher.autoAction,
      error: errorMsg
    })
  }

  public disposeAll(): void {
    for (const id of Array.from(this.watchers.keys())) {
      this.stopWatcherInstance(id)
    }
  }
}
