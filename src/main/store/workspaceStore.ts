import { app } from 'electron'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import type {
  AltAccount,
  AppSettings,
  BuildWatcher,
  CachedJar,
  NetworkConfig,
  ServerConfig,
  WorkspaceProfile,
  WorkspaceState
} from '@shared/types'

export function generateOfflineUuid(username: string): string {
  const hash = crypto.createHash('md5').update(`OfflinePlayer:${username}`).digest()
  hash[6] = (hash[6] & 0x0f) | 0x30 // version 3
  hash[8] = (hash[8] & 0x3f) | 0x80 // RFC 4122 variant
  const hex = hash.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

const DEFAULT_ALTS: AltAccount[] = [
  {
    id: uuidv4(),
    username: 'DevAdmin',
    uuid: generateOfflineUuid('DevAdmin'),
    tag: 'OP',
    notes: 'Default operator account for testing admin commands and permissions.',
    accentColor: '#10B981'
  },
  {
    id: uuidv4(),
    username: 'DevTester',
    uuid: generateOfflineUuid('DevTester'),
    tag: 'Player',
    notes: 'Default non-OP player account for permission and multiplayer testing.',
    accentColor: '#3B82F6'
  }
]

function createDefaultSettings(): AppSettings {
  return {
    workspaceRoot: path.join(app.getPath('documents'), 'MINECRAFT servers', 'CraftDock-Servers'),
    minecraftDir: path.join(process.env.APPDATA || app.getPath('appData'), '.minecraft'),
    defaultJavaPath: '',
    theme: 'dark',
    clientWidth: 1280,
    clientHeight: 720,
    agentBridge: {
      enabled: true,
      port: 47821,
      token: crypto.randomBytes(12).toString('hex'),
      requireAuth: false
    }
  }
}

function createDefaultWorkspace(rootDir: string): WorkspaceProfile {
  return {
    id: 'ws-default',
    name: 'Default Workspace',
    rootDir,
    accentColor: '#10B981',
    createdAt: new Date().toISOString()
  }
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'workspace'
  )
}

export class WorkspaceStore {
  private filePath: string
  private jarCacheDir: string
  private state: WorkspaceState

  constructor() {
    const userData = app.getPath('userData')
    this.filePath = path.join(userData, 'craftdock-state.json')
    this.jarCacheDir = path.join(userData, 'jar-cache')
    fs.mkdirSync(this.jarCacheDir, { recursive: true })
    this.state = this.load()
    fs.mkdirSync(this.getActiveWorkspace().rootDir, { recursive: true })
  }

  public getJarCacheDir(): string {
    return this.jarCacheDir
  }

  private load(): WorkspaceState {
    const defaultSettings = createDefaultSettings()
    const defaultWs = createDefaultWorkspace(defaultSettings.workspaceRoot)
    const defaults: WorkspaceState = {
      workspaces: [defaultWs],
      activeWorkspaceId: defaultWs.id,
      servers: [],
      networks: [],
      alts: DEFAULT_ALTS,
      watchers: [],
      cachedJars: [],
      settings: defaultSettings
    }

    try {
      if (!fs.existsSync(this.filePath)) {
        this.persist(defaults)
        return defaults
      }
      const raw = fs.readFileSync(this.filePath, 'utf-8')
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>
      const settings: AppSettings = {
        ...defaultSettings,
        ...(parsed.settings || {}),
        agentBridge: {
          ...defaultSettings.agentBridge!,
          ...(parsed.settings?.agentBridge || {})
        }
      }
      const workspaces =
        Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0
          ? parsed.workspaces
          : [createDefaultWorkspace(settings.workspaceRoot)]
      const activeWorkspaceId =
        parsed.activeWorkspaceId && workspaces.some((w) => w.id === parsed.activeWorkspaceId)
          ? parsed.activeWorkspaceId
          : workspaces[0].id

      return {
        workspaces,
        activeWorkspaceId,
        servers: Array.isArray(parsed.servers)
          ? parsed.servers.map((s) => ({ ...s, workspaceId: s.workspaceId || activeWorkspaceId }))
          : [],
        networks: Array.isArray(parsed.networks)
          ? parsed.networks.map((n) => ({ ...n, workspaceId: n.workspaceId || activeWorkspaceId }))
          : [],
        alts: Array.isArray(parsed.alts) && parsed.alts.length > 0 ? parsed.alts : DEFAULT_ALTS,
        watchers: Array.isArray(parsed.watchers)
          ? parsed.watchers.map((w) => ({ ...w, workspaceId: w.workspaceId || activeWorkspaceId }))
          : [],
        cachedJars: Array.isArray(parsed.cachedJars)
          ? parsed.cachedJars.filter((j) => fs.existsSync(j.filePath))
          : [],
        settings
      }
    } catch {
      return defaults
    }
  }

  private persist(state: WorkspaceState = this.state): void {
    const tmpPath = `${this.filePath}.tmp`
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8')
    fs.renameSync(tmpPath, this.filePath)
  }

  public getState(): WorkspaceState {
    return this.state
  }

  // Workspaces
  public getWorkspaces(): WorkspaceProfile[] {
    return this.state.workspaces
  }

  public getActiveWorkspace(): WorkspaceProfile {
    return (
      this.state.workspaces.find((w) => w.id === this.state.activeWorkspaceId) ||
      this.state.workspaces[0]
    )
  }

  public setActiveWorkspace(id: string): WorkspaceProfile {
    const ws = this.state.workspaces.find((w) => w.id === id)
    if (!ws) throw new Error('Workspace not found.')
    this.state.activeWorkspaceId = ws.id
    this.persist()
    return ws
  }

  public createWorkspace(input: { name: string; rootDir?: string; accentColor?: string }): WorkspaceProfile {
    const cleanName = input.name.trim()
    if (!cleanName) throw new Error('Workspace name is required.')
    const rootDir =
      input.rootDir?.trim() ||
      path.join(this.state.settings.workspaceRoot, slugify(cleanName))
    fs.mkdirSync(rootDir, { recursive: true })

    const ws: WorkspaceProfile = {
      id: `ws-${uuidv4().slice(0, 8)}`,
      name: cleanName,
      rootDir,
      accentColor: input.accentColor || '#3B82F6',
      createdAt: new Date().toISOString()
    }
    this.state.workspaces.push(ws)
    this.state.activeWorkspaceId = ws.id
    this.persist()
    return ws
  }

  public updateWorkspace(
    id: string,
    patch: Partial<Pick<WorkspaceProfile, 'name' | 'rootDir' | 'accentColor'>>
  ): WorkspaceProfile | undefined {
    const idx = this.state.workspaces.findIndex((w) => w.id === id)
    if (idx === -1) return undefined
    this.state.workspaces[idx] = {
      ...this.state.workspaces[idx],
      ...patch,
      id
    }
    if (patch.rootDir) {
      fs.mkdirSync(patch.rootDir, { recursive: true })
    }
    this.persist()
    return this.state.workspaces[idx]
  }

  public deleteWorkspace(id: string): boolean {
    if (this.state.workspaces.length <= 1) {
      throw new Error('Cannot delete the last remaining workspace.')
    }
    const exists = this.state.workspaces.some((w) => w.id === id)
    if (!exists) return false
    this.state.workspaces = this.state.workspaces.filter((w) => w.id !== id)
    this.state.servers = this.state.servers.filter((s) => s.workspaceId !== id)
    this.state.networks = this.state.networks.filter((n) => n.workspaceId !== id)
    this.state.watchers = this.state.watchers.filter((w) => w.workspaceId !== id)
    if (this.state.activeWorkspaceId === id) {
      this.state.activeWorkspaceId = this.state.workspaces[0].id
    }
    this.persist()
    return true
  }

  // Settings
  public getSettings(): AppSettings {
    return this.state.settings
  }

  public updateSettings(patch: Partial<AppSettings>): AppSettings {
    this.state.settings = { ...this.state.settings, ...patch }
    if (patch.workspaceRoot) {
      fs.mkdirSync(this.state.settings.workspaceRoot, { recursive: true })
    }
    this.persist()
    return this.state.settings
  }

  // Servers
  public getServers(): ServerConfig[] {
    return this.state.servers
  }

  public getServer(id: string): ServerConfig | undefined {
    return this.state.servers.find((s) => s.id === id)
  }

  public addServer(server: ServerConfig): ServerConfig {
    const withWs: ServerConfig = {
      ...server,
      workspaceId: server.workspaceId || this.state.activeWorkspaceId
    }
    this.state.servers.push(withWs)
    this.persist()
    return withWs
  }

  public updateServer(id: string, patch: Partial<ServerConfig>): ServerConfig | undefined {
    const idx = this.state.servers.findIndex((s) => s.id === id)
    if (idx === -1) return undefined
    this.state.servers[idx] = { ...this.state.servers[idx], ...patch, id }
    this.persist()
    return this.state.servers[idx]
  }

  public removeServer(id: string): boolean {
    const prev = this.state.servers.length
    this.state.servers = this.state.servers.filter((s) => s.id !== id)
    this.state.watchers = this.state.watchers.map((w) => ({
      ...w,
      targetServerIds: w.targetServerIds.filter((tid) => tid !== id)
    }))
    this.state.networks = this.state.networks.map((n) => ({
      ...n,
      backendServerIds: n.backendServerIds.filter((bid) => bid !== id)
    }))
    const changed = this.state.servers.length !== prev
    if (changed) this.persist()
    return changed
  }

  // Networks
  public getNetworks(): NetworkConfig[] {
    return this.state.networks
  }

  public getNetwork(id: string): NetworkConfig | undefined {
    return this.state.networks.find((n) => n.id === id)
  }

  public addNetwork(network: NetworkConfig): NetworkConfig {
    const withWs: NetworkConfig = {
      ...network,
      workspaceId: network.workspaceId || this.state.activeWorkspaceId
    }
    this.state.networks.push(withWs)
    this.persist()
    return withWs
  }

  public removeNetwork(id: string): boolean {
    const prev = this.state.networks.length
    this.state.networks = this.state.networks.filter((n) => n.id !== id)
    const changed = this.state.networks.length !== prev
    if (changed) this.persist()
    return changed
  }

  // Alts (shared across workspaces)
  public getAlts(): AltAccount[] {
    return this.state.alts
  }

  public getAlt(id: string): AltAccount | undefined {
    return this.state.alts.find((a) => a.id === id)
  }

  public addAlt(input: {
    username: string
    tag?: string
    notes?: string
    accentColor?: string
  }): AltAccount {
    const cleanName = input.username.trim()
    const alt: AltAccount = {
      id: uuidv4(),
      username: cleanName,
      uuid: generateOfflineUuid(cleanName),
      tag: input.tag?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      accentColor: input.accentColor || '#10B981'
    }
    this.state.alts.push(alt)
    this.persist()
    return alt
  }

  public updateAlt(
    id: string,
    patch: Partial<Omit<AltAccount, 'id' | 'uuid'>>
  ): AltAccount | undefined {
    const idx = this.state.alts.findIndex((a) => a.id === id)
    if (idx === -1) return undefined
    const nextUsername = patch.username ? patch.username.trim() : this.state.alts[idx].username
    this.state.alts[idx] = {
      ...this.state.alts[idx],
      ...patch,
      id,
      username: nextUsername,
      uuid: generateOfflineUuid(nextUsername)
    }
    this.persist()
    return this.state.alts[idx]
  }

  public removeAlt(id: string): boolean {
    const prev = this.state.alts.length
    this.state.alts = this.state.alts.filter((a) => a.id !== id)
    const changed = this.state.alts.length !== prev
    if (changed) this.persist()
    return changed
  }

  // Build watchers
  public getWatchers(): BuildWatcher[] {
    return this.state.watchers
  }

  public addWatcher(watcher: BuildWatcher): BuildWatcher {
    const withWs: BuildWatcher = {
      ...watcher,
      workspaceId: watcher.workspaceId || this.state.activeWorkspaceId
    }
    this.state.watchers.push(withWs)
    this.persist()
    return withWs
  }

  public updateWatcher(id: string, patch: Partial<BuildWatcher>): BuildWatcher | undefined {
    const idx = this.state.watchers.findIndex((w) => w.id === id)
    if (idx === -1) return undefined
    this.state.watchers[idx] = { ...this.state.watchers[idx], ...patch, id }
    this.persist()
    return this.state.watchers[idx]
  }

  public removeWatcher(id: string): boolean {
    const prev = this.state.watchers.length
    this.state.watchers = this.state.watchers.filter((w) => w.id !== id)
    const changed = this.state.watchers.length !== prev
    if (changed) this.persist()
    return changed
  }

  // Cached JARs (shared across workspaces)
  public getCachedJars(): CachedJar[] {
    this.state.cachedJars = this.state.cachedJars.filter((j) => fs.existsSync(j.filePath))
    return this.state.cachedJars
  }

  public addCachedJar(jar: CachedJar): CachedJar {
    this.state.cachedJars = this.state.cachedJars.filter(
      (j) => !(j.software === jar.software && j.version === jar.version && j.build === jar.build)
    )
    this.state.cachedJars.unshift(jar)
    this.persist()
    return jar
  }

  public removeCachedJar(id: string): boolean {
    const target = this.state.cachedJars.find((j) => j.id === id)
    if (!target) return false
    try {
      if (fs.existsSync(target.filePath)) fs.unlinkSync(target.filePath)
    } catch {
      // Ignore unlink error if file busy
    }
    this.state.cachedJars = this.state.cachedJars.filter((j) => j.id !== id)
    this.persist()
    return true
  }
}
