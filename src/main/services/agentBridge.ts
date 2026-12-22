import crypto from 'crypto'
import http, { type IncomingMessage, type ServerResponse } from 'http'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import type { AgentBridgeConfig, AgentBridgeStatus, AgentCallLog } from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import { ClientLauncher } from './clientLauncher'
import { ConfigService } from './configService'
import { PluginService } from './pluginService'
import { ServerManager } from './serverManager'

interface JsonRpcRequest {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

export const MCP_TOOLS = [
  {
    name: 'list_workspaces',
    description: 'List all CraftDock workspaces and identify the active one.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_servers',
    description: 'List all Minecraft servers with runtime status, software, version, port, and workspaceId.',
    inputSchema: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Optional workspace ID filter.' }
      }
    }
  },
  {
    name: 'get_server_status',
    description: 'Get runtime status and details for a specific server.',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'start_server',
    description: 'Start a local or remote Minecraft server.',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'stop_server',
    description: 'Gracefully stop a running Minecraft server.',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'restart_server',
    description: 'Restart a Minecraft server (stops cleanly if running, then starts).',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'send_command',
    description: 'Send a console command to a running server (via stdin or RCON/Pterodactyl).',
    inputSchema: {
      type: 'object',
      properties: {
        serverId: { type: 'string' },
        command: { type: 'string' }
      },
      required: ['serverId', 'command']
    }
  },
  {
    name: 'get_logs',
    description: 'Read recent console log lines from a server.',
    inputSchema: {
      type: 'object',
      properties: {
        serverId: { type: 'string' },
        limit: { type: 'number', description: 'Max lines to return (default 80).' },
        level: { type: 'string', enum: ['INFO', 'WARN', 'ERROR', 'DEBUG', 'SYSTEM', 'CMD'] }
      },
      required: ['serverId']
    }
  },
  {
    name: 'list_plugins',
    description: 'List installed plugins and metadata for a server.',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'toggle_plugin',
    description: 'Enable or disable a plugin JAR (.jar <-> .jar.disabled).',
    inputSchema: {
      type: 'object',
      properties: {
        serverId: { type: 'string' },
        fileName: { type: 'string' }
      },
      required: ['serverId', 'fileName']
    }
  },
  {
    name: 'list_configs',
    description: 'List editable config files for a server and its plugins.',
    inputSchema: {
      type: 'object',
      properties: { serverId: { type: 'string' } },
      required: ['serverId']
    }
  },
  {
    name: 'read_config',
    description: 'Read a config file inside a server directory.',
    inputSchema: {
      type: 'object',
      properties: {
        serverId: { type: 'string' },
        relativePath: { type: 'string' }
      },
      required: ['serverId', 'relativePath']
    }
  },
  {
    name: 'write_config',
    description: 'Write content to a config file inside a server directory.',
    inputSchema: {
      type: 'object',
      properties: {
        serverId: { type: 'string' },
        relativePath: { type: 'string' },
        content: { type: 'string' }
      },
      required: ['serverId', 'relativePath', 'content']
    }
  },
  {
    name: 'list_alts',
    description: 'List offline dev alt accounts available for launching.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'launch_alt',
    description: 'Launch an offline Minecraft dev alt client, optionally auto-joining a server address.',
    inputSchema: {
      type: 'object',
      properties: {
        altId: { type: 'string' },
        version: { type: 'string' },
        serverAddress: { type: 'string' }
      },
      required: ['altId', 'version']
    }
  }
]

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('error', reject)
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim()
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>)
      } catch {
        reject(new Error('Invalid JSON request body.'))
      }
    })
  })
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': 'http://127.0.0.1',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  })
  res.end(body)
}

export class AgentBridge {
  private server: http.Server | null = null
  private callLogs: AgentCallLog[] = []
  private onCallLog?: (entry: AgentCallLog) => void
  private stdioScriptPath: string

  constructor(
    private store: WorkspaceStore,
    private serverManager: ServerManager,
    private pluginService: PluginService,
    private configService: ConfigService,
    private clientLauncher: ClientLauncher,
    stdioScriptPath?: string
  ) {
    this.stdioScriptPath =
      stdioScriptPath || path.resolve(process.cwd(), 'scripts', 'craftdock-mcp-stdio.mjs')
  }

  public setCallLogListener(cb: (entry: AgentCallLog) => void): void {
    this.onCallLog = cb
  }

  public getCallLogs(): AgentCallLog[] {
    return this.callLogs
  }

  private getConfig(): AgentBridgeConfig {
    const settings = this.store.getSettings()
    if (!settings.agentBridge) {
      return {
        enabled: true,
        port: 47821,
        token: crypto.randomBytes(12).toString('hex'),
        requireAuth: false
      }
    }
    return settings.agentBridge
  }

  public getStatus(): AgentBridgeStatus {
    const cfg = this.getConfig()
    const base = `http://127.0.0.1:${cfg.port}`
    return {
      running: this.server !== null && this.server.listening,
      port: cfg.port,
      url: base,
      mcpUrl: `${base}/mcp`,
      stdioScriptPath: this.stdioScriptPath,
      token: cfg.token,
      requireAuth: cfg.requireAuth
    }
  }

  private recordCall(source: 'mcp' | 'rest', action: string, summary: string, ok: boolean): void {
    const entry: AgentCallLog = {
      id: uuidv4(),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      source,
      action,
      summary,
      ok
    }
    this.callLogs.unshift(entry)
    if (this.callLogs.length > 50) this.callLogs.pop()
    this.onCallLog?.(entry)
  }

  private isAuthorized(req: IncomingMessage): boolean {
    const cfg = this.getConfig()
    if (!cfg.requireAuth) return true
    const header = req.headers.authorization || ''
    return header === `Bearer ${cfg.token}`
  }

  public async start(): Promise<AgentBridgeStatus> {
    await this.stop()
    const cfg = this.getConfig()
    if (!cfg.enabled) return this.getStatus()

    return new Promise((resolve) => {
      const srv = http.createServer((req, res) => {
        void this.handleRequest(req, res)
      })
      srv.on('error', () => {
        this.server = null
        resolve(this.getStatus())
      })
      srv.listen(cfg.port, '127.0.0.1', () => {
        this.server = srv
        resolve(this.getStatus())
      })
    })
  }

  public async stop(): Promise<void> {
    if (!this.server) return
    const srv = this.server
    this.server = null
    await new Promise<void>((resolve) => srv.close(() => resolve()))
  }

  public async updateConfig(patch: Partial<AgentBridgeConfig>): Promise<AgentBridgeStatus> {
    const current = this.getConfig()
    const next: AgentBridgeConfig = { ...current, ...patch }
    this.store.updateSettings({ agentBridge: next })
    if (next.enabled) await this.start()
    else await this.stop()
    return this.getStatus()
  }

  public async regenerateToken(): Promise<AgentBridgeStatus> {
    return this.updateConfig({ token: crypto.randomBytes(12).toString('hex') })
  }

  private async executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    switch (name) {
      case 'list_workspaces':
        return {
          activeWorkspaceId: this.store.getState().activeWorkspaceId,
          workspaces: this.store.getWorkspaces()
        }
      case 'list_servers': {
        const wsId = typeof args.workspaceId === 'string' ? args.workspaceId : undefined
        const list = wsId
          ? this.store.getServers().filter((s) => s.workspaceId === wsId)
          : this.store.getServers()
        return list.map((s) => ({
          ...s,
          runtime: this.serverManager.getRuntimeState(s.id)
        }))
      }
      case 'get_server_status': {
        const serverId = String(args.serverId || '')
        const server = this.store.getServer(serverId)
        if (!server) throw new Error(`Server not found: ${serverId}`)
        return { server, runtime: this.serverManager.getRuntimeState(serverId) }
      }
      case 'start_server':
        return this.serverManager.startServer(String(args.serverId || ''))
      case 'stop_server':
        await this.serverManager.stopServer(String(args.serverId || ''))
        return { ok: true }
      case 'restart_server':
        await this.serverManager.restartServer(String(args.serverId || ''))
        return { ok: true }
      case 'send_command':
        return {
          output: await this.serverManager.sendCommand(
            String(args.serverId || ''),
            String(args.command || '')
          )
        }
      case 'get_logs': {
        const serverId = String(args.serverId || '')
        const limit = typeof args.limit === 'number' ? Math.min(500, Math.max(1, args.limit)) : 80
        const level = typeof args.level === 'string' ? args.level : undefined
        let lines = this.serverManager.getLogs(serverId)
        if (level) lines = lines.filter((l) => l.level === level)
        return lines.slice(-limit)
      }
      case 'list_plugins':
        return this.pluginService.listPlugins(String(args.serverId || ''))
      case 'toggle_plugin':
        return {
          nextFileName: await this.pluginService.togglePlugin(
            String(args.serverId || ''),
            String(args.fileName || '')
          )
        }
      case 'list_configs':
        return this.configService.listConfigs(String(args.serverId || ''))
      case 'read_config':
        return {
          content: await this.configService.readConfig(
            String(args.serverId || ''),
            String(args.relativePath || '')
          )
        }
      case 'write_config':
        await this.configService.writeConfig(
          String(args.serverId || ''),
          String(args.relativePath || ''),
          String(args.content || '')
        )
        return { ok: true }
      case 'list_alts':
        return this.store.getAlts()
      case 'launch_alt':
        return this.clientLauncher.launchClient({
          altId: String(args.altId || ''),
          version: String(args.version || ''),
          serverAddress: typeof args.serverAddress === 'string' ? args.serverAddress : undefined
        })
      default:
        throw new Error(`Unknown tool: ${name}`)
    }
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': 'http://127.0.0.1',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
      })
      res.end()
      return
    }

    const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1')
    const pathname = parsedUrl.pathname

    if (pathname === '/api/v1/health' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, service: 'CraftDock Agent Bridge', tools: MCP_TOOLS.length })
      return
    }

    if (!this.isAuthorized(req)) {
      sendJson(res, 401, { error: 'Unauthorized: missing or invalid Bearer token.' })
      return
    }

    // MCP JSON-RPC 2.0 endpoint
    if (pathname === '/mcp' && req.method === 'POST') {
      try {
        const body = (await readJsonBody(req)) as JsonRpcRequest
        const id = body.id ?? null
        const method = body.method || ''

        if (method === 'initialize') {
          this.recordCall('mcp', 'initialize', 'Agent connected via MCP', true)
          sendJson(res, 200, {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: '2024-11-05',
              capabilities: { tools: {} },
              serverInfo: { name: 'craftdock', version: '1.0.0' }
            }
          })
          return
        }

        if (method === 'notifications/initialized') {
          res.writeHead(202)
          res.end()
          return
        }

        if (method === 'tools/list') {
          sendJson(res, 200, {
            jsonrpc: '2.0',
            id,
            result: { tools: MCP_TOOLS }
          })
          return
        }

        if (method === 'tools/call') {
          const toolName = String(body.params?.name || '')
          const toolArgs = (body.params?.arguments || {}) as Record<string, unknown>
          try {
            const output = await this.executeTool(toolName, toolArgs)
            this.recordCall('mcp', toolName, JSON.stringify(toolArgs).slice(0, 80), true)
            sendJson(res, 200, {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: JSON.stringify(output, null, 2) }]
              }
            })
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            this.recordCall('mcp', toolName, msg.slice(0, 80), false)
            sendJson(res, 200, {
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [{ type: 'text', text: msg }]
              }
            })
          }
          return
        }

        sendJson(res, 200, {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${method}` }
        })
      } catch (err) {
        sendJson(res, 400, {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' }
        })
      }
      return
    }

    // REST API v1
    try {
      if (pathname === '/api/v1/servers' && req.method === 'GET') {
        const data = await this.executeTool('list_servers', {})
        this.recordCall('rest', 'GET /servers', 'Listed servers', true)
        sendJson(res, 200, data)
        return
      }

      if (pathname === '/api/v1/alts' && req.method === 'GET') {
        sendJson(res, 200, this.store.getAlts())
        return
      }

      if (pathname === '/api/v1/alts/launch' && req.method === 'POST') {
        const body = await readJsonBody(req)
        const data = await this.executeTool('launch_alt', body)
        this.recordCall('rest', 'POST /alts/launch', `Launched alt ${String(body.altId || '')}`, true)
        sendJson(res, 200, data)
        return
      }

      const srvMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)\/(start|stop|restart|command|logs|plugins)$/)
      if (srvMatch) {
        const [, serverId, action] = srvMatch
        if (action === 'logs' && req.method === 'GET') {
          const limit = Number(parsedUrl.searchParams.get('limit') || '80')
          sendJson(res, 200, await this.executeTool('get_logs', { serverId, limit }))
          return
        }
        if (action === 'plugins' && req.method === 'GET') {
          sendJson(res, 200, await this.executeTool('list_plugins', { serverId }))
          return
        }
        if (req.method === 'POST' && (action === 'start' || action === 'stop' || action === 'restart')) {
          const data = await this.executeTool(`${action}_server`, { serverId })
          this.recordCall('rest', `POST /${action}`, serverId, true)
          sendJson(res, 200, data)
          return
        }
        if (req.method === 'POST' && action === 'command') {
          const body = await readJsonBody(req)
          const data = await this.executeTool('send_command', { serverId, command: body.command })
          this.recordCall('rest', 'POST /command', String(body.command || '').slice(0, 60), true)
          sendJson(res, 200, data)
          return
        }
      }

      const toggleMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)\/plugins\/([^/]+)\/toggle$/)
      if (toggleMatch && req.method === 'POST') {
        const [, serverId, fileEnc] = toggleMatch
        const fileName = decodeURIComponent(fileEnc)
        const data = await this.executeTool('toggle_plugin', { serverId, fileName })
        this.recordCall('rest', 'POST /plugins/toggle', fileName, true)
        sendJson(res, 200, data)
        return
      }

      sendJson(res, 404, { error: 'Not found' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.recordCall('rest', pathname, msg.slice(0, 80), false)
      sendJson(res, 500, { error: msg })
    }
  }
}
