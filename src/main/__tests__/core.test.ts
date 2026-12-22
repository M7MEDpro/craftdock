import fs from 'fs'
import os from 'os'
import path from 'path'
import { describe, it, expect, vi } from 'vitest'

vi.mock('electron', () => ({
  app: {
    getPath: () => os.tmpdir()
  }
}))

import { isProxySoftware } from '../../shared/types'
import { generateOfflineUuid } from '../store/workspaceStore'
import { ConfigService } from '../services/configService'
import { ServerManager } from '../services/serverManager'
import { AgentBridge, MCP_TOOLS } from '../services/agentBridge'

describe('CraftDock Core Utilities', () => {
  it('generates deterministic Minecraft offline UUIDv3', () => {
    const u1 = generateOfflineUuid('DevAdmin')
    const u2 = generateOfflineUuid('DevAdmin')
    const u3 = generateOfflineUuid('DevTester')

    expect(u1).toBe(u2)
    expect(u1).not.toBe(u3)
    // RFC 4122 version 3 UUID format check
    expect(u1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-3[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('correctly classifies proxy software', () => {
    expect(isProxySoftware('velocity')).toBe(true)
    expect(isProxySoftware('bungeecord')).toBe(true)
    expect(isProxySoftware('waterfall')).toBe(true)
    expect(isProxySoftware('paper')).toBe(false)
    expect(isProxySoftware('purpur')).toBe(false)
    expect(isProxySoftware('folia')).toBe(false)
    expect(isProxySoftware('custom')).toBe(false)
  })

  it('validates YAML syntax and reports line/column on errors', () => {
    const service = new ConfigService({} as never)
    expect(service.validateYaml('server:\n  port: 25565\n  motd: "Hello"')).toEqual({ valid: true })

    const invalid = service.validateYaml('server:\n  port: [unclosed\n  motd: test')
    expect(invalid.valid).toBe(false)
    expect(invalid.error).toBeTruthy()
    expect(typeof invalid.line).toBe('number')
  })

  it('inspects existing local Paper server folder accurately', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'craftdock-paper-test-'))
    try {
      fs.writeFileSync(path.join(tmp, 'paper-1.21.4-212.jar'), '')
      fs.writeFileSync(path.join(tmp, 'server.properties'), 'server-port=25577\nonline-mode=false\n')

      const mgr = new ServerManager({} as never, {} as never)
      const result = mgr.inspectLocalFolder(tmp)
      expect(result.suggestedJar).toBe('paper-1.21.4-212.jar')
      expect(result.suggestedSoftware).toBe('paper')
      expect(result.suggestedVersion).toBe('1.21.4')
      expect(result.suggestedPort).toBe(25577)
      expect(result.onlineMode).toBe(false)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('inspects existing Velocity proxy folder accurately', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'craftdock-vel-test-'))
    try {
      fs.writeFileSync(path.join(tmp, 'velocity-3.4.0.jar'), '')
      fs.writeFileSync(path.join(tmp, 'velocity.toml'), 'bind = "0.0.0.0:25570"\n')

      const mgr = new ServerManager({} as never, {} as never)
      const result = mgr.inspectLocalFolder(tmp)
      expect(result.suggestedSoftware).toBe('velocity')
      expect(result.suggestedPort).toBe(25570)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('serves MCP JSON-RPC initialize, tools/list, and REST health over localhost', async () => {
    const mockStore = {
      getSettings: () => ({
        workspaceRoot: os.tmpdir(),
        minecraftDir: os.tmpdir(),
        defaultJavaPath: '',
        theme: 'dark' as const,
        clientWidth: 1280,
        clientHeight: 720,
        agentBridge: { enabled: true, port: 47899, token: 'test-token', requireAuth: false }
      }),
      updateSettings: () => ({})
    }
    const bridge = new AgentBridge(
      mockStore as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never
    )
    const status = await bridge.start()
    try {
      expect(status.running).toBe(true)

      const healthRes = await fetch(`${status.url}/api/v1/health`)
      const health = (await healthRes.json()) as { ok: boolean; tools: number }
      expect(health.ok).toBe(true)
      expect(health.tools).toBe(MCP_TOOLS.length)

      const initRes = await fetch(status.mcpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
      })
      const init = (await initRes.json()) as { result: { serverInfo: { name: string } } }
      expect(init.result.serverInfo.name).toBe('craftdock')

      const toolsRes = await fetch(status.mcpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
      })
      const toolsData = (await toolsRes.json()) as { result: { tools: Array<{ name: string }> } }
      expect(toolsData.result.tools.some((t) => t.name === 'restart_server')).toBe(true)
      expect(toolsData.result.tools.some((t) => t.name === 'launch_alt')).toBe(true)
    } finally {
      await bridge.stop()
    }
  })
})
