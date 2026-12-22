import fs from 'fs'
import path from 'path'
import yaml from 'js-yaml'
import type { ConfigFileNode, YamlValidationResult } from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'
import { sftpListDir, sftpReadFile, sftpWriteFile } from './remoteService'

const ROOT_CONFIG_FILES = [
  'server.properties',
  'spigot.yml',
  'bukkit.yml',
  'paper.yml',
  'purpur.yml',
  'pufferfish.yml',
  'velocity.toml',
  'config.yml',
  'eula.txt',
  'ops.json',
  'whitelist.json',
  'banned-players.json'
]

const EDITABLE_EXTENSIONS = new Set(['.yml', '.yaml', '.json', '.toml', '.properties', '.txt', '.conf'])

function resolveSafePath(rootDir: string, relativePath: string): string {
  const normalizedRoot = path.resolve(rootDir)
  const target = path.resolve(normalizedRoot, relativePath)
  if (target !== normalizedRoot && !target.startsWith(normalizedRoot + path.sep)) {
    throw new Error('Invalid config file path (outside server directory).')
  }
  return target
}

function scanPluginDirLocal(baseDir: string, relDir: string, depth = 0): ConfigFileNode[] {
  if (depth > 3) return []
  const fullDir = path.join(baseDir, relDir)
  if (!fs.existsSync(fullDir)) return []

  const entries = fs.readdirSync(fullDir, { withFileTypes: true })
  const nodes: ConfigFileNode[] = []

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'logs' || entry.name === 'cache') continue
    const childRel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name)
    const childFull = path.join(baseDir, childRel)

    if (entry.isDirectory()) {
      const children = scanPluginDirLocal(baseDir, childRel, depth + 1)
      if (children.length > 0) {
        nodes.push({
          name: entry.name,
          relativePath: childRel,
          isDirectory: true,
          children
        })
      }
    } else {
      const ext = path.extname(entry.name).toLowerCase()
      if (EDITABLE_EXTENSIONS.has(ext)) {
        const stat = fs.statSync(childFull)
        if (stat.size <= 2 * 1024 * 1024) {
          nodes.push({
            name: entry.name,
            relativePath: childRel,
            isDirectory: false,
            sizeBytes: stat.size
          })
        }
      }
    }
  }

  return nodes.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
    return a.name.localeCompare(b.name)
  })
}

export class ConfigService {
  constructor(private store: WorkspaceStore) {}

  public async listConfigs(serverId: string): Promise<ConfigFileNode[]> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') return []
      const rootEntries = await sftpListDir(server.remote, '')
      const tree: ConfigFileNode[] = []

      const rootFiles = rootEntries
        .filter((e) => !e.isDirectory && ROOT_CONFIG_FILES.includes(e.name))
        .map((e) => ({
          name: e.name,
          relativePath: e.name,
          isDirectory: false,
          sizeBytes: e.sizeBytes
        }))

      if (rootFiles.length > 0) {
        tree.push({ name: 'Server Root', relativePath: '', isDirectory: true, children: rootFiles })
      }

      try {
        const pluginEntries = await sftpListDir(server.remote, 'plugins')
        const pluginDirs: ConfigFileNode[] = []
        for (const p of pluginEntries) {
          if (!p.isDirectory) continue
          try {
            const inner = await sftpListDir(server.remote, `plugins/${p.name}`)
            const files = inner
              .filter(
                (f) => !f.isDirectory && EDITABLE_EXTENSIONS.has(path.extname(f.name).toLowerCase())
              )
              .map((f) => ({
                name: f.name,
                relativePath: `plugins/${p.name}/${f.name}`,
                isDirectory: false,
                sizeBytes: f.sizeBytes
              }))
            if (files.length > 0) {
              pluginDirs.push({
                name: p.name,
                relativePath: `plugins/${p.name}`,
                isDirectory: true,
                children: files
              })
            }
          } catch {
            // ignore inaccessible plugin dir
          }
        }
        if (pluginDirs.length > 0) {
          tree.push({
            name: 'Plugin Configs',
            relativePath: 'plugins',
            isDirectory: true,
            children: pluginDirs
          })
        }
      } catch {
        // plugins dir may not exist yet
      }

      return tree
    }

    // Local server
    const dir = server.directory
    if (!fs.existsSync(dir)) return []

    const tree: ConfigFileNode[] = []

    const rootNodes: ConfigFileNode[] = []
    for (const fileName of ROOT_CONFIG_FILES) {
      const full = path.join(dir, fileName)
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        rootNodes.push({
          name: fileName,
          relativePath: fileName,
          isDirectory: false,
          sizeBytes: fs.statSync(full).size
        })
      }
    }
    if (rootNodes.length > 0) {
      tree.push({
        name: 'Server Root',
        relativePath: '',
        isDirectory: true,
        children: rootNodes
      })
    }

    const paperConfigChildren = scanPluginDirLocal(dir, 'config')
    if (paperConfigChildren.length > 0) {
      tree.push({
        name: 'config/',
        relativePath: 'config',
        isDirectory: true,
        children: paperConfigChildren
      })
    }

    const pluginChildren = scanPluginDirLocal(dir, 'plugins')
    if (pluginChildren.length > 0) {
      tree.push({
        name: 'Plugin Configs',
        relativePath: 'plugins',
        isDirectory: true,
        children: pluginChildren
      })
    }

    return tree
  }

  public async readConfig(serverId: string, relativePath: string): Promise<string> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') {
        throw new Error('Config editing requires an SFTP remote connection.')
      }
      return sftpReadFile(server.remote, relativePath)
    }

    const fullPath = resolveSafePath(server.directory, relativePath)
    return fs.readFileSync(fullPath, 'utf-8')
  }

  public async writeConfig(serverId: string, relativePath: string, content: string): Promise<void> {
    const server = this.store.getServer(serverId)
    if (!server) throw new Error('Server not found.')

    if (server.kind === 'remote') {
      if (!server.remote || server.remote.protocol !== 'sftp-rcon') {
        throw new Error('Config editing requires an SFTP remote connection.')
      }
      await sftpWriteFile(server.remote, relativePath, content)
      return
    }

    const fullPath = resolveSafePath(server.directory, relativePath)
    fs.mkdirSync(path.dirname(fullPath), { recursive: true })
    fs.writeFileSync(fullPath, content, 'utf-8')
  }

  public validateYaml(content: string): YamlValidationResult {
    try {
      yaml.load(content)
      return { valid: true }
    } catch (err) {
      const e = err as { reason?: string; message?: string; mark?: { line?: number; column?: number } }
      return {
        valid: false,
        error: e.reason || e.message || 'Invalid YAML syntax',
        line: typeof e.mark?.line === 'number' ? e.mark.line + 1 : undefined,
        column: typeof e.mark?.column === 'number' ? e.mark.column + 1 : undefined
      }
    }
  }
}
