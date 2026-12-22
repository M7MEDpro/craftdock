import { ChildProcess, spawn } from 'child_process'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import {
  isProxySoftware,
  type ConsoleLine,
  type CreateLocalServerInput,
  type CreateNetworkInput,
  type CreateRemoteServerInput,
  type DownloadProgress,
  type FolderInspectionResult,
  type ImportLocalServerInput,
  type LogLevel,
  type NetworkConfig,
  type ServerConfig,
  type ServerRuntimeState,
  type ServerSoftware
} from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import { detectJavaRuntimes } from './javaDetector'
import { pterodactylRequest, sendRconCommand } from './remoteService'
import { VersionService } from './versionService'

const AIKAR_FLAGS = [
  '-XX:+UseG1GC',
  '-XX:+ParallelRefProcEnabled',
  '-XX:MaxGCPauseMillis=200',
  '-XX:+UnlockExperimentalVMOptions',
  '-XX:+DisableExplicitGC',
  '-XX:+AlwaysPreTouch',
  '-XX:G1NewSizePercent=30',
  '-XX:G1MaxNewSizePercent=40',
  '-XX:G1HeapRegionSize=8M',
  '-XX:G1ReservePercent=20',
  '-XX:G1HeapWastePercent=5',
  '-XX:G1MixedGCCountTarget=4',
  '-XX:InitiatingHeapOccupancyPercent=15',
  '-XX:G1MixedGCLiveThresholdPercent=90',
  '-XX:G1RSetUpdatingPauseTimePercent=5',
  '-XX:SurvivorRatio=32',
  '-XX:+PerfDisableSharedMem',
  '-XX:MaxTenuringThreshold=1'
]

const MAX_LOG_LINES = 2000

function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
}

function classifyLogLevel(line: string): LogLevel {
  if (/\[(?:.*\/)?ERROR\]|\bERROR\b|Exception|FATAL|SEVERE/i.test(line)) return 'ERROR'
  if (/\[(?:.*\/)?WARN(?:ING)?\]|\bWARN(?:ING)?\b/i.test(line)) return 'WARN'
  if (/\[(?:.*\/)?DEBUG\]|\bDEBUG\b/i.test(line)) return 'DEBUG'
  return 'INFO'
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'server'
  )
}

function updateServerProperty(filePath: string, key: string, value: string): void {
  let content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : ''
  const regex = new RegExp(`^${key}=.*$`, 'm')
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`)
  } else {
    content = content.trimEnd() + (content.length ? '\n' : '') + `${key}=${value}\n`
  }
  fs.writeFileSync(filePath, content, 'utf-8')
}

export class ServerManager {
  private processes = new Map<string, ChildProcess>()
  private states = new Map<string, ServerRuntimeState>()
  private logs = new Map<string, ConsoleLine[]>()
  private lineBuffers = new Map<string, string>()

  private onConsoleLine?: (line: ConsoleLine) => void
  private onStateChange?: (state: ServerRuntimeState) => void
  private onDownloadProgress?: (progress: DownloadProgress) => void

  constructor(
    private store: WorkspaceStore,
    private versionService: VersionService
  ) {}

  public setListeners(listeners: {
    onConsoleLine: (line: ConsoleLine) => void
    onStateChange: (state: ServerRuntimeState) => void
    onDownloadProgress: (progress: DownloadProgress) => void
  }): void {
    this.onConsoleLine = listeners.onConsoleLine
    this.onStateChange = listeners.onStateChange
    this.onDownloadProgress = listeners.onDownloadProgress
  }

  public getRuntimeState(serverId: string): ServerRuntimeState {
    return (
      this.states.get(serverId) || {
        serverId,
        status: 'stopped'
      }
    )
  }

  public getAllRuntimeStates(): Record<string, ServerRuntimeState> {
    const out: Record<string, ServerRuntimeState> = {}
    for (const server of this.store.getServers()) {
      out[server.id] = this.getRuntimeState(server.id)
    }
    return out
  }

  public getLogs(serverId: string): ConsoleLine[] {
    return this.logs.get(serverId) || []
  }

  public clearLogs(serverId: string): void {
    this.logs.set(serverId, [])
  }

  private setState(serverId: string, patch: Partial<ServerRuntimeState>): ServerRuntimeState {
    const current = this.getRuntimeState(serverId)
    const next: ServerRuntimeState = { ...current, ...patch, serverId }
    this.states.set(serverId, next)
    this.onStateChange?.(next)
    return next
  }

  public appendSystemLog(serverId: string, level: LogLevel, text: string): void {
    const line: ConsoleLine = {
      id: uuidv4(),
      serverId,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      level,
      text,
      raw: text
    }
    const buf = this.logs.get(serverId) || []
    buf.push(line)
    if (buf.length > MAX_LOG_LINES) {
      buf.splice(0, buf.length - MAX_LOG_LINES)
    }
    this.logs.set(serverId, buf)
    this.onConsoleLine?.(line)
  }

  private handleOutputChunk(serverId: string, chunk: Buffer, isStderr = false): void {
    const prev = this.lineBuffers.get(serverId) || ''
    const combined = prev + chunk.toString('utf-8')
    const lines = combined.split(/\r?\n/)
    this.lineBuffers.set(serverId, lines.pop() || '')

    for (const rawLine of lines) {
      const clean = stripAnsi(rawLine).trimEnd()
      if (!clean.trim()) continue
      const level = isStderr && !/INFO|WARN/i.test(clean) ? 'ERROR' : classifyLogLevel(clean)
      this.appendSystemLog(serverId, level, clean)

      const state = this.getRuntimeState(serverId)
      if (state.status === 'starting') {
        if (
          /Done \(\d+(\.\d+)?s\)!/i.test(clean) ||
          /Listening on \//i.test(clean) ||
          /Listening on 0\.0\.0\.0/i.test(clean) ||
          /Done! For help, type/i.test(clean)
        ) {
          this.setState(serverId, { status: 'running' })
        }
      }
    }
  }

  private async resolveDefaultJava(preferred?: string): Promise<string> {
    if (preferred && fs.existsSync(preferred)) return preferred
    const settingsDefault = this.store.getSettings().defaultJavaPath
    if (settingsDefault && fs.existsSync(settingsDefault)) return settingsDefault
    const runtimes = await detectJavaRuntimes()
    if (runtimes.length > 0) return runtimes[0].path
    return 'java'
  }

  public inspectLocalFolder(dir: string): FolderInspectionResult {
    if (!fs.existsSync(dir)) {
      throw new Error(`Directory not found: ${dir}`)
    }
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const jarFiles = entries
      .filter((e) => !e.isDirectory() && e.name.toLowerCase().endsWith('.jar'))
      .map((e) => e.name)

    const suggestedJar =
      jarFiles.find((j) => /paper|purpur|folia|velocity|bungee|waterfall|server/i.test(j)) ||
      jarFiles[0] ||
      ''

    let suggestedSoftware: ServerSoftware = 'custom'
    let suggestedVersion = 'unknown'
    const lowerJar = suggestedJar.toLowerCase()
    if (lowerJar.includes('paper')) suggestedSoftware = 'paper'
    else if (lowerJar.includes('purpur')) suggestedSoftware = 'purpur'
    else if (lowerJar.includes('folia')) suggestedSoftware = 'folia'
    else if (lowerJar.includes('velocity')) suggestedSoftware = 'velocity'
    else if (lowerJar.includes('waterfall')) suggestedSoftware = 'waterfall'
    else if (lowerJar.includes('bungee')) suggestedSoftware = 'bungeecord'

    const verMatch = suggestedJar.match(/(\d+\.\d+(?:\.\d+)?)/)
    if (verMatch) suggestedVersion = verMatch[1]

    let suggestedPort = 25565
    let onlineMode = false

    const propsPath = path.join(dir, 'server.properties')
    const velocityPath = path.join(dir, 'velocity.toml')
    const bungeePath = path.join(dir, 'config.yml')

    if (fs.existsSync(propsPath)) {
      const props = fs.readFileSync(propsPath, 'utf-8')
      const portMatch = props.match(/^server-port=(\d+)/m)
      if (portMatch) suggestedPort = parseInt(portMatch[1], 10)
      const onlineMatch = props.match(/^online-mode=(true|false)/m)
      if (onlineMatch) onlineMode = onlineMatch[1] === 'true'
    } else if (fs.existsSync(velocityPath)) {
      if (suggestedSoftware === 'custom') suggestedSoftware = 'velocity'
      const vToml = fs.readFileSync(velocityPath, 'utf-8')
      const bindMatch = vToml.match(/bind\s*=\s*"[^"]*:(\d+)"/)
      if (bindMatch) suggestedPort = parseInt(bindMatch[1], 10)
    } else if (fs.existsSync(bungeePath)) {
      if (suggestedSoftware === 'custom') suggestedSoftware = 'bungeecord'
      const cfg = fs.readFileSync(bungeePath, 'utf-8')
      const hostMatch = cfg.match(/host:\s*[^:\s]+:(\d+)/)
      if (hostMatch) suggestedPort = parseInt(hostMatch[1], 10)
    }

    return {
      directory: dir,
      jarFiles,
      suggestedJar,
      suggestedSoftware,
      suggestedVersion,
      suggestedPort,
      onlineMode
    }
  }

  public async importLocalServer(input: ImportLocalServerInput): Promise<ServerConfig> {
    if (!fs.existsSync(input.directory)) {
      throw new Error(`Directory not found: ${input.directory}`)
    }
    const javaPath = await this.resolveDefaultJava(input.javaPath)
    const activeWs = this.store.getActiveWorkspace()
    const server: ServerConfig = {
      id: uuidv4(),
      workspaceId: activeWs.id,
      name: input.name.trim(),
      kind: 'local',
      software: input.software,
      version: input.version || 'custom',
      jarFile: input.jarFile,
      directory: input.directory,
      port: input.port,
      minRamMb: input.minRamMb,
      maxRamMb: input.maxRamMb,
      javaPath,
      aikarFlags: !isProxySoftware(input.software),
      jdwpDebug: false,
      jdwpPort: 5005,
      onlineMode: Boolean(input.onlineMode),
      createdAt: new Date().toISOString()
    }
    this.store.addServer(server)
    return server
  }

  public async createLocalServer(input: CreateLocalServerInput): Promise<ServerConfig> {
    const activeWs = this.store.getActiveWorkspace()
    const root = activeWs.rootDir
    const dir = input.directory?.trim() || path.join(root, slugify(input.name))
    fs.mkdirSync(dir, { recursive: true })
    fs.mkdirSync(path.join(dir, 'plugins'), { recursive: true })

    let jarFile = 'server.jar'
    let build: string | undefined

    if (input.software === 'custom' && input.customJarPath) {
      jarFile = path.basename(input.customJarPath)
      fs.copyFileSync(input.customJarPath, path.join(dir, jarFile))
    } else if (input.software !== 'custom') {
      const cached = await this.versionService.downloadAndCacheJar(
        input.software,
        input.version,
        (p) => this.onDownloadProgress?.(p)
      )
      jarFile = cached.fileName
      build = cached.build
      fs.copyFileSync(cached.filePath, path.join(dir, jarFile))
    }

    if (!isProxySoftware(input.software)) {
      fs.writeFileSync(path.join(dir, 'eula.txt'), 'eula=true\n', 'utf-8')
      const propsPath = path.join(dir, 'server.properties')
      updateServerProperty(propsPath, 'server-port', String(input.port))
      updateServerProperty(propsPath, 'online-mode', String(Boolean(input.onlineMode)))
      updateServerProperty(propsPath, 'motd', input.name)
    }

    const javaPath = await this.resolveDefaultJava(input.javaPath)
    const server: ServerConfig = {
      id: uuidv4(),
      workspaceId: activeWs.id,
      name: input.name.trim(),
      kind: 'local',
      software: input.software,
      version: input.version,
      build,
      jarFile,
      directory: dir,
      port: input.port,
      minRamMb: input.minRamMb,
      maxRamMb: input.maxRamMb,
      javaPath,
      aikarFlags: Boolean(input.aikarFlags),
      jdwpDebug: Boolean(input.jdwpDebug),
      jdwpPort: input.jdwpPort || 5005,
      onlineMode: Boolean(input.onlineMode),
      createdAt: new Date().toISOString()
    }

    this.store.addServer(server)
    return server
  }

  public createRemoteServer(input: CreateRemoteServerInput): ServerConfig {
    const activeWs = this.store.getActiveWorkspace()
    const server: ServerConfig = {
      id: uuidv4(),
      workspaceId: activeWs.id,
      name: input.name.trim(),
      kind: 'remote',
      software: input.software,
      version: input.version,
      jarFile: '',
      directory: input.remote.remotePath || '/',
      port: input.port || 25565,
      minRamMb: 0,
      maxRamMb: 0,
      javaPath: '',
      aikarFlags: false,
      jdwpDebug: false,
      jdwpPort: 5005,
      onlineMode: true,
      remote: input.remote,
      createdAt: new Date().toISOString()
    }
    this.store.addServer(server)
    return server
  }

  public async createNetwork(input: CreateNetworkInput): Promise<{
    network: NetworkConfig
    proxy: ServerConfig
    backends: ServerConfig[]
  }> {
    const activeWs = this.store.getActiveWorkspace()
    const root = activeWs.rootDir
    const netDir = path.join(root, `net-${slugify(input.name)}`)
    fs.mkdirSync(netDir, { recursive: true })

    const networkId = uuidv4()
    const forwardingSecret = crypto.randomBytes(16).toString('hex')
    const javaPath = await this.resolveDefaultJava(input.javaPath)

    // Pre-fetch proxy and backend JARs once so every backend copies in 0ms
    const proxyJar = await this.versionService.downloadAndCacheJar(
      input.proxyType,
      input.proxyVersion,
      (p) => this.onDownloadProgress?.(p)
    )
    const backendJar = await this.versionService.downloadAndCacheJar(
      input.backendSoftware,
      input.backendVersion,
      (p) => this.onDownloadProgress?.(p)
    )

    // Create backend servers first
    const backends: ServerConfig[] = []
    let nextPort = input.proxyPort + 1
    let nextJdwp = 5006

    const cleanBackendNames = input.backendNames
      .map((n) => n.trim())
      .filter(Boolean)

    for (const bName of cleanBackendNames) {
      const bSlug = slugify(bName)
      const bDir = path.join(netDir, bSlug)
      fs.mkdirSync(path.join(bDir, 'plugins'), { recursive: true })
      fs.copyFileSync(backendJar.filePath, path.join(bDir, backendJar.fileName))
      fs.writeFileSync(path.join(bDir, 'eula.txt'), 'eula=true\n', 'utf-8')

      const propsPath = path.join(bDir, 'server.properties')
      updateServerProperty(propsPath, 'server-port', String(nextPort))
      updateServerProperty(propsPath, 'online-mode', 'false')
      updateServerProperty(propsPath, 'motd', `${input.name} - ${bName}`)

      if (input.proxyType === 'velocity') {
        const paperConfigDir = path.join(bDir, 'config')
        fs.mkdirSync(paperConfigDir, { recursive: true })
        fs.writeFileSync(
          path.join(paperConfigDir, 'paper-global.yml'),
          `proxies:\n  velocity:\n    enabled: true\n    online-mode: false\n    secret: '${forwardingSecret}'\n`,
          'utf-8'
        )
      } else {
        fs.writeFileSync(
          path.join(bDir, 'spigot.yml'),
          `settings:\n  bungeecord: true\n`,
          'utf-8'
        )
      }

      const bServer: ServerConfig = {
        id: uuidv4(),
        workspaceId: activeWs.id,
        name: bName,
        kind: 'local',
        software: input.backendSoftware,
        version: input.backendVersion,
        build: backendJar.build,
        jarFile: backendJar.fileName,
        directory: bDir,
        port: nextPort,
        minRamMb: Math.max(512, Math.round(input.backendRamMb / 2)),
        maxRamMb: input.backendRamMb,
        javaPath,
        aikarFlags: true,
        jdwpDebug: false,
        jdwpPort: nextJdwp++,
        onlineMode: false,
        networkId,
        role: 'backend',
        createdAt: new Date().toISOString()
      }
      this.store.addServer(bServer)
      backends.push(bServer)
      nextPort++
    }

    // Create proxy server
    const proxyDir = path.join(netDir, 'proxy')
    fs.mkdirSync(path.join(proxyDir, 'plugins'), { recursive: true })
    fs.copyFileSync(proxyJar.filePath, path.join(proxyDir, proxyJar.fileName))

    if (input.proxyType === 'velocity') {
      fs.writeFileSync(path.join(proxyDir, 'forwarding.secret'), forwardingSecret, 'utf-8')
      const serversToml = backends
        .map((b) => `${slugify(b.name)} = "127.0.0.1:${b.port}"`)
        .join('\n')
      const firstServer = backends[0] ? slugify(backends[0].name) : 'lobby'
      const velocityToml = [
        `config-version = "2.7"`,
        `bind = "0.0.0.0:${input.proxyPort}"`,
        `motd = "<green>${input.name}</green> <gray>Dev Network</gray>"`,
        `show-max-players = 100`,
        `online-mode = false`,
        `force-key-authentication = false`,
        `player-info-forwarding-mode = "modern"`,
        `forwarding-secret-file = "forwarding.secret"`,
        ``,
        `[servers]`,
        serversToml,
        `try = ["${firstServer}"]`
      ].join('\n')
      fs.writeFileSync(path.join(proxyDir, 'velocity.toml'), velocityToml, 'utf-8')
    } else {
      const serversYaml = backends
        .map(
          (b) =>
            `  ${slugify(b.name)}:\n    motd: '${b.name}'\n    address: 127.0.0.1:${b.port}\n    restricted: false`
        )
        .join('\n')
      const firstServer = backends[0] ? slugify(backends[0].name) : 'lobby'
      const bungeeConfig = [
        `online_mode: false`,
        `ip_forward: true`,
        `listeners:`,
        `  - query_port: ${input.proxyPort}`,
        `    motd: '${input.name} Dev Network'`,
        `    host: 0.0.0.0:${input.proxyPort}`,
        `    priorities:`,
        `      - ${firstServer}`,
        `    force_default_server: true`,
        `    max_players: 100`,
        `servers:`,
        serversYaml
      ].join('\n')
      fs.writeFileSync(path.join(proxyDir, 'config.yml'), bungeeConfig, 'utf-8')
    }

    const proxy: ServerConfig = {
      id: uuidv4(),
      workspaceId: activeWs.id,
      name: `${input.name} Proxy`,
      kind: 'local',
      software: input.proxyType,
      version: input.proxyVersion,
      build: proxyJar.build,
      jarFile: proxyJar.fileName,
      directory: proxyDir,
      port: input.proxyPort,
      minRamMb: Math.max(256, Math.round(input.proxyRamMb / 2)),
      maxRamMb: input.proxyRamMb,
      javaPath,
      aikarFlags: false,
      jdwpDebug: false,
      jdwpPort: 5005,
      onlineMode: false,
      networkId,
      role: 'proxy',
      createdAt: new Date().toISOString()
    }
    this.store.addServer(proxy)

    const network: NetworkConfig = {
      id: networkId,
      workspaceId: activeWs.id,
      name: input.name.trim(),
      proxyType: input.proxyType,
      proxyServerId: proxy.id,
      backendServerIds: backends.map((b) => b.id),
      forwardingSecret,
      createdAt: new Date().toISOString()
    }
    this.store.addNetwork(network)

    return { network, proxy, backends }
  }

  public async switchServerVersion(
    serverId: string,
    software: ServerSoftware,
    version: string
  ): Promise<ServerConfig> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')
    if (server.kind !== 'local') {
      throw new Error('Automatic version switching is only supported for local servers.')
    }
    const state = this.getRuntimeState(serverId)
    if (state.status === 'running' || state.status === 'starting') {
      throw new Error('Stop the server before switching its version.')
    }

    const cached = await this.versionService.downloadAndCacheJar(software, version, (p) =>
      this.onDownloadProgress?.(p)
    )

    const oldJarPath = path.join(server.directory, server.jarFile)
    const newJarPath = path.join(server.directory, cached.fileName)
    fs.copyFileSync(cached.filePath, newJarPath)

    if (server.jarFile && server.jarFile !== cached.fileName && fs.existsSync(oldJarPath)) {
      try {
        fs.unlinkSync(oldJarPath)
      } catch {
        // ignore if locked
      }
    }

    const updated = this.store.updateServer(serverId, {
      software,
      version,
      build: cached.build,
      jarFile: cached.fileName
    })
    this.appendSystemLog(
      serverId,
      'SYSTEM',
      `Switched server version to ${software} ${version} (build ${cached.build}). Worlds, plugins, and configs preserved.`
    )
    return updated!
  }

  public async startServer(serverId: string): Promise<ServerRuntimeState> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (server.remote?.protocol === 'pterodactyl') {
        await pterodactylRequest(server.remote, '/power', 'POST', { signal: 'start' })
        this.appendSystemLog(serverId, 'SYSTEM', 'Sent start signal via Pterodactyl API.')
        return this.setState(serverId, { status: 'running', startedAt: new Date().toISOString() })
      }
      this.appendSystemLog(
        serverId,
        'SYSTEM',
        'Remote SFTP/RCON server connected. Use Console commands via RCON or manage Plugins/Configs directly.'
      )
      return this.setState(serverId, { status: 'running', startedAt: new Date().toISOString() })
    }

    if (this.processes.has(serverId)) {
      return this.getRuntimeState(serverId)
    }

    const jarPath = path.join(server.directory, server.jarFile)
    if (!fs.existsSync(jarPath)) {
      throw new Error(`Server JAR not found: ${jarPath}`)
    }

    const args: string[] = [
      `-Xms${server.minRamMb}M`,
      `-Xmx${server.maxRamMb}M`
    ]
    if (server.aikarFlags && !isProxySoftware(server.software)) {
      args.push(...AIKAR_FLAGS)
    }
    if (server.jdwpDebug) {
      args.push(
        `-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:${server.jdwpPort || 5005}`
      )
    }
    args.push('-jar', server.jarFile)
    if (!isProxySoftware(server.software)) {
      args.push('--nogui')
    }

    const javaExec = server.javaPath && fs.existsSync(server.javaPath) ? server.javaPath : 'java'
    this.appendSystemLog(
      serverId,
      'SYSTEM',
      `Starting ${server.name} (${server.software} ${server.version}) on port ${server.port}...`
    )
    if (server.jdwpDebug) {
      this.appendSystemLog(
        serverId,
        'SYSTEM',
        `Remote JDWP debugger listening on localhost:${server.jdwpPort || 5005} (ready for IntelliJ attach).`
      )
    }

    const proc = spawn(javaExec, args, {
      cwd: server.directory,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    })

    this.processes.set(serverId, proc)
    const state = this.setState(serverId, {
      status: 'starting',
      pid: proc.pid,
      startedAt: new Date().toISOString(),
      error: undefined
    })

    proc.stdout?.on('data', (chunk: Buffer) => this.handleOutputChunk(serverId, chunk, false))
    proc.stderr?.on('data', (chunk: Buffer) => this.handleOutputChunk(serverId, chunk, true))

    proc.on('error', (err) => {
      this.processes.delete(serverId)
      this.appendSystemLog(serverId, 'ERROR', `Failed to start process: ${err.message}`)
      this.setState(serverId, { status: 'error', pid: undefined, error: err.message })
    })

    proc.on('close', (code) => {
      this.processes.delete(serverId)
      const leftover = this.lineBuffers.get(serverId)
      if (leftover && leftover.trim()) {
        this.appendSystemLog(serverId, classifyLogLevel(leftover), stripAnsi(leftover))
      }
      this.lineBuffers.delete(serverId)
      this.appendSystemLog(serverId, 'SYSTEM', `Process exited with code ${code ?? 0}.`)
      this.setState(serverId, { status: 'stopped', pid: undefined, startedAt: undefined })
    })

    return state
  }

  public async stopServer(serverId: string): Promise<void> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (server.remote?.protocol === 'pterodactyl') {
        await pterodactylRequest(server.remote, '/power', 'POST', { signal: 'stop' })
        this.appendSystemLog(serverId, 'SYSTEM', 'Sent stop signal via Pterodactyl API.')
      } else if (server.remote?.rconPassword) {
        const stopCmd = isProxySoftware(server.software) ? 'end' : 'stop'
        await sendRconCommand(server.remote, stopCmd)
        this.appendSystemLog(serverId, 'SYSTEM', `Sent "${stopCmd}" via RCON.`)
      }
      this.setState(serverId, { status: 'stopped', startedAt: undefined })
      return
    }

    const proc = this.processes.get(serverId)
    if (!proc) {
      this.setState(serverId, { status: 'stopped', pid: undefined })
      return
    }

    this.setState(serverId, { status: 'stopping' })
    const stopCmd = isProxySoftware(server.software) ? 'end' : 'stop'
    this.appendSystemLog(serverId, 'CMD', `> ${stopCmd}`)
    try {
      proc.stdin?.write(`${stopCmd}\n`)
    } catch {
      proc.kill()
    }
  }

  public killServer(serverId: string): void {
    const proc = this.processes.get(serverId)
    if (!proc) {
      this.setState(serverId, { status: 'stopped', pid: undefined })
      return
    }
    this.appendSystemLog(serverId, 'WARN', 'Force-killing server process...')
    try {
      proc.kill('SIGKILL')
    } catch {
      proc.kill()
    }
  }

  public async restartServer(serverId: string): Promise<void> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    this.setState(serverId, { status: 'restarting' })
    this.appendSystemLog(serverId, 'SYSTEM', `Restarting ${server.name}...`)

    if (server.kind === 'remote') {
      if (server.remote?.protocol === 'pterodactyl') {
        await pterodactylRequest(server.remote, '/power', 'POST', { signal: 'restart' })
        this.appendSystemLog(serverId, 'SYSTEM', 'Sent restart signal via Pterodactyl API.')
        this.setState(serverId, { status: 'running', startedAt: new Date().toISOString() })
        return
      }
      if (server.remote?.rconPassword) {
        await sendRconCommand(server.remote, 'restart')
        this.appendSystemLog(serverId, 'SYSTEM', 'Sent "restart" via RCON.')
        this.setState(serverId, { status: 'running', startedAt: new Date().toISOString() })
        return
      }
      this.setState(serverId, { status: 'running' })
      return
    }

    const proc = this.processes.get(serverId)
    if (proc) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.killServer(serverId)
          resolve()
        }, 12000)
        proc.once('close', () => {
          clearTimeout(timer)
          resolve()
        })
        void this.stopServer(serverId)
      })
    }
    await this.startServer(serverId)
  }

  public async sendCommand(serverId: string, command: string): Promise<string> {
    const clean = command.trim()
    if (!clean) return ''
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    this.appendSystemLog(serverId, 'CMD', `> ${clean}`)

    if (server.kind === 'remote') {
      if (server.remote?.protocol === 'pterodactyl') {
        await pterodactylRequest(server.remote, '/command', 'POST', { command: clean })
        return 'Command sent'
      }
      if (!server.remote) throw new Error('Remote config missing.')
      const resp = await sendRconCommand(server.remote, clean)
      if (resp) this.appendSystemLog(serverId, 'INFO', stripAnsi(resp))
      return resp
    }

    const proc = this.processes.get(serverId)
    if (!proc || !proc.stdin?.writable) {
      throw new Error('Server is not running.')
    }
    proc.stdin.write(`${clean}\n`)
    return ''
  }

  public async startNetwork(networkId: string): Promise<void> {
    const network = this.store.getNetwork(networkId)
    if (!network) throw new Error('Network not found.')
    for (const bid of network.backendServerIds) {
      await this.startServer(bid)
    }
    await new Promise((r) => setTimeout(r, 1200))
    await this.startServer(network.proxyServerId)
  }

  public async stopNetwork(networkId: string): Promise<void> {
    const network = this.store.getNetwork(networkId)
    if (!network) throw new Error('Network not found.')
    await this.stopServer(network.proxyServerId)
    for (const bid of network.backendServerIds) {
      await this.stopServer(bid)
    }
  }

  public async restartNetwork(networkId: string): Promise<void> {
    await this.stopNetwork(networkId)
    await new Promise((r) => setTimeout(r, 2500))
    await this.startNetwork(networkId)
  }

  public shutdownAll(): void {
    for (const [id, proc] of this.processes.entries()) {
      try {
        proc.kill()
      } catch {
        // ignore
      }
      this.processes.delete(id)
    }
  }
}
