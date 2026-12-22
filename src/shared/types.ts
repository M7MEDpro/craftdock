export type ServerSoftware =
  | 'paper'
  | 'purpur'
  | 'folia'
  | 'velocity'
  | 'waterfall'
  | 'bungeecord'
  | 'custom'

export type ProxySoftware = 'velocity' | 'bungeecord' | 'waterfall'
export type ServerKind = 'local' | 'remote'
export type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping' | 'restarting' | 'error'
export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG' | 'SYSTEM' | 'CMD'

export interface RemoteConfig {
  protocol: 'sftp-rcon' | 'pterodactyl'
  host: string
  sshPort: number
  username: string
  password?: string
  privateKeyPath?: string
  remotePath: string
  rconHost?: string
  rconPort?: number
  rconPassword?: string
  pteroUrl?: string
  pteroApiKey?: string
  pteroServerId?: string
}

export interface WorkspaceProfile {
  id: string
  name: string
  rootDir: string
  accentColor: string
  createdAt: string
}

export interface ServerConfig {
  id: string
  workspaceId: string
  name: string
  kind: ServerKind
  software: ServerSoftware
  version: string
  build?: string
  jarFile: string
  directory: string
  port: number
  minRamMb: number
  maxRamMb: number
  javaPath: string
  aikarFlags: boolean
  jdwpDebug: boolean
  jdwpPort: number
  onlineMode: boolean
  networkId?: string
  role?: 'proxy' | 'backend'
  remote?: RemoteConfig
  createdAt: string
}

export interface NetworkConfig {
  id: string
  workspaceId: string
  name: string
  proxyType: ProxySoftware
  proxyServerId: string
  backendServerIds: string[]
  forwardingSecret: string
  createdAt: string
}

export interface ServerRuntimeState {
  serverId: string
  status: ServerStatus
  pid?: number
  startedAt?: string
  memoryMb?: number
  playerCount?: number
  error?: string
}

export interface ConsoleLine {
  id: string
  serverId: string
  timestamp: string
  level: LogLevel
  text: string
  raw: string
}

export interface PluginInfo {
  fileName: string
  enabled: boolean
  sizeBytes: number
  modifiedAt: string
  name: string
  version: string
  description?: string
  authors?: string[]
  main?: string
  apiVersion?: string
  configFolder?: string
}

export interface BuildWatcher {
  id: string
  workspaceId: string
  name: string
  sourceGlobOrDir: string
  targetServerIds: string[]
  autoAction: 'none' | 'reload' | 'restart'
  enabled: boolean
  lastDeployedAt?: string
  lastFile?: string
}

export interface WatcherDeployEvent {
  watcherId: string
  watcherName: string
  fileName: string
  targetServerIds: string[]
  targetNames: string[]
  timestamp: string
  autoAction: 'none' | 'reload' | 'restart'
  error?: string
}

export interface ConfigFileNode {
  name: string
  relativePath: string
  isDirectory: boolean
  sizeBytes?: number
  children?: ConfigFileNode[]
}

export interface YamlValidationResult {
  valid: boolean
  error?: string
  line?: number
  column?: number
}

export interface AltAccount {
  id: string
  username: string
  uuid: string
  tag?: string
  notes?: string
  accentColor: string
  lastUsedAt?: string
}

export interface ClientInstance {
  pid: number
  altId: string
  username: string
  version: string
  serverAddress?: string
  startedAt: string
}

export interface JavaRuntime {
  path: string
  version: string
  majorVersion: number
  vendor: string
}

export interface CachedJar {
  id: string
  software: ServerSoftware
  version: string
  build: string
  fileName: string
  filePath: string
  sizeBytes: number
  downloadedAt: string
}

export interface DownloadProgress {
  software: ServerSoftware
  version: string
  build?: string
  downloadedBytes: number
  totalBytes: number
  percent: number
  status: 'checking' | 'downloading' | 'cached' | 'done' | 'error'
  message?: string
}

export interface AgentBridgeConfig {
  enabled: boolean
  port: number
  token: string
  requireAuth: boolean
}

export interface AgentBridgeStatus {
  running: boolean
  port: number
  url: string
  mcpUrl: string
  stdioScriptPath: string
  token: string
  requireAuth: boolean
}

export interface AgentCallLog {
  id: string
  timestamp: string
  source: 'mcp' | 'rest'
  action: string
  summary: string
  ok: boolean
}

export interface AppSettings {
  workspaceRoot: string
  minecraftDir: string
  defaultJavaPath: string
  theme: 'dark' | 'light'
  clientWidth: number
  clientHeight: number
  agentBridge?: AgentBridgeConfig
}

export interface WorkspaceState {
  workspaces: WorkspaceProfile[]
  activeWorkspaceId: string
  servers: ServerConfig[]
  networks: NetworkConfig[]
  alts: AltAccount[]
  watchers: BuildWatcher[]
  cachedJars: CachedJar[]
  settings: AppSettings
}

export interface ImportLocalServerInput {
  name: string
  directory: string
  jarFile: string
  software: ServerSoftware
  version: string
  port: number
  minRamMb: number
  maxRamMb: number
  javaPath?: string
  onlineMode?: boolean
}

export interface FolderInspectionResult {
  directory: string
  jarFiles: string[]
  suggestedJar: string
  suggestedSoftware: ServerSoftware
  suggestedVersion: string
  suggestedPort: number
  onlineMode: boolean
}

export interface CreateLocalServerInput {
  name: string
  software: ServerSoftware
  version: string
  port: number
  minRamMb: number
  maxRamMb: number
  javaPath?: string
  aikarFlags?: boolean
  jdwpDebug?: boolean
  jdwpPort?: number
  onlineMode?: boolean
  directory?: string
  customJarPath?: string
}

export interface CreateRemoteServerInput {
  name: string
  software: ServerSoftware
  version: string
  port: number
  remote: RemoteConfig
}

export interface CreateNetworkInput {
  name: string
  proxyType: ProxySoftware
  proxyVersion: string
  proxyPort: number
  proxyRamMb: number
  backendSoftware: 'paper' | 'purpur' | 'folia'
  backendVersion: string
  backendNames: string[]
  backendRamMb: number
  javaPath?: string
}

export interface LaunchClientInput {
  altId: string
  version: string
  serverAddress?: string
  javaPath?: string
  width?: number
  height?: number
  minRamMb?: number
  maxRamMb?: number
}

export interface InstalledClientVersion {
  id: string
  type?: string
  mainClass?: string
}

export interface ActionResult<T = void> {
  ok: boolean
  data?: T
  error?: string
}

export function isProxySoftware(software: ServerSoftware): boolean {
  return software === 'velocity' || software === 'bungeecord' || software === 'waterfall'
}
