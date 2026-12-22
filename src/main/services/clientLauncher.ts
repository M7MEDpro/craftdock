import { ChildProcess } from 'child_process'
import fs from 'fs'
import path from 'path'
import { launch } from '@xmcl/core'
import type { ClientInstance, InstalledClientVersion, LaunchClientInput } from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import { detectJavaRuntimes } from './javaDetector'

export class ClientLauncher {
  private instances = new Map<number, { info: ClientInstance; proc: ChildProcess }>()
  private onChange?: (instances: ClientInstance[]) => void

  constructor(private store: WorkspaceStore) {}

  public setChangeListener(cb: (instances: ClientInstance[]) => void): void {
    this.onChange = cb
  }

  private emitChange(): void {
    this.onChange?.(this.getRunningInstances())
  }

  public getRunningInstances(): ClientInstance[] {
    return Array.from(this.instances.values()).map((i) => i.info)
  }

  public listInstalledVersions(minecraftDir?: string): InstalledClientVersion[] {
    const dir = minecraftDir || this.store.getSettings().minecraftDir
    const versionsDir = path.join(dir, 'versions')
    if (!fs.existsSync(versionsDir)) return []

    const list: InstalledClientVersion[] = []
    for (const entry of fs.readdirSync(versionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const jsonPath = path.join(versionsDir, entry.name, `${entry.name}.json`)
      if (!fs.existsSync(jsonPath)) continue
      try {
        const meta = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as {
          id?: string
          type?: string
          mainClass?: string
        }
        list.push({
          id: meta.id || entry.name,
          type: meta.type,
          mainClass: meta.mainClass
        })
      } catch {
        list.push({ id: entry.name })
      }
    }

    return list.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))
  }

  private parseQuickPlayAddress(serverAddress: string): { host: string; port?: number } {
    const trimmed = serverAddress.trim()
    if (!trimmed) return { host: '' }
    const lastColon = trimmed.lastIndexOf(':')
    if (lastColon > 0 && !trimmed.endsWith(']')) {
      const host = trimmed.slice(0, lastColon)
      const port = parseInt(trimmed.slice(lastColon + 1), 10)
      if (!Number.isNaN(port)) return { host, port }
    }
    return { host: trimmed }
  }

  private isModernQuickPlayVersion(versionId: string): boolean {
    const match = versionId.match(/1\.(\d+)/)
    if (!match) return true
    const minor = parseInt(match[1], 10)
    return minor >= 20
  }

  public async launchClient(input: LaunchClientInput): Promise<ClientInstance> {
    const settings = this.store.getSettings()
    const alt = this.store.getAlt(input.altId)
    if (!alt) throw new Error('Selected alt account not found.')

    let javaPath = input.javaPath || settings.defaultJavaPath
    if (!javaPath || !fs.existsSync(javaPath)) {
      const runtimes = await detectJavaRuntimes()
      if (runtimes.length === 0) {
        throw new Error('No Java installation detected. Configure a JDK path in Settings.')
      }
      javaPath = runtimes[0].path
    }

    const gamePath = settings.minecraftDir
    if (!fs.existsSync(path.join(gamePath, 'versions', input.version))) {
      throw new Error(`Minecraft version "${input.version}" was not found in ${gamePath}\\versions.`)
    }

    const width = input.width || settings.clientWidth || 1280
    const height = input.height || settings.clientHeight || 720
    const minRamMb = input.minRamMb || 1024
    const maxRamMb = input.maxRamMb || 2048

    const launchOptions: Parameters<typeof launch>[0] = {
      gamePath,
      version: input.version,
      javaPath,
      minMemory: minRamMb,
      maxMemory: maxRamMb,
      resolution: { width, height },
      gameProfile: {
        name: alt.username,
        id: alt.uuid
      },
      accessToken: '0',
      userType: 'legacy',
      properties: {},
      extraJVMArgs: [
        '-XX:+UseG1GC',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:G1NewSizePercent=20',
        '-XX:G1ReservePercent=20',
        '-XX:MaxGCPauseMillis=50'
      ],
      extraExecOption: {
        detached: false
      }
    }

    if (input.serverAddress?.trim()) {
      const cleanAddr = input.serverAddress.trim()
      if (this.isModernQuickPlayVersion(input.version)) {
        launchOptions.extraMCArgs = ['--quickPlayMultiplayer', cleanAddr]
      } else {
        const { host, port } = this.parseQuickPlayAddress(cleanAddr)
        launchOptions.server = { ip: host, port }
      }
    }

    const proc = await launch(launchOptions)
    const pid = proc.pid || Date.now()

    const info: ClientInstance = {
      pid,
      altId: alt.id,
      username: alt.username,
      version: input.version,
      serverAddress: input.serverAddress?.trim() || undefined,
      startedAt: new Date().toISOString()
    }

    this.instances.set(pid, { info, proc })
    this.store.updateAlt(alt.id, { lastUsedAt: new Date().toISOString() })
    this.emitChange()

    proc.on('close', () => {
      this.instances.delete(pid)
      this.emitChange()
    })
    proc.on('error', () => {
      this.instances.delete(pid)
      this.emitChange()
    })

    return info
  }

  public killInstance(pid: number): boolean {
    const entry = this.instances.get(pid)
    if (!entry) return false
    try {
      entry.proc.kill('SIGTERM')
    } catch {
      try {
        entry.proc.kill()
      } catch {
        // ignore
      }
    }
    this.instances.delete(pid)
    this.emitChange()
    return true
  }

  public killAll(): void {
    for (const pid of Array.from(this.instances.keys())) {
      this.killInstance(pid)
    }
  }
}
