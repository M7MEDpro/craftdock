import fs from 'fs'
import path from 'path'
import { Client as SshClient, type SFTPWrapper } from 'ssh2'
import { Rcon } from 'rcon-client'
import type { RemoteConfig } from '@shared/types'

function joinRemote(base: string, rel: string): string {
  const cleanBase = base.replace(/\\/g, '/').replace(/\/+$/, '')
  const cleanRel = rel.replace(/\\/g, '/').replace(/^\/+/, '')
  return cleanRel ? `${cleanBase}/${cleanRel}` : cleanBase
}

function buildSshConnectConfig(remote: RemoteConfig) {
  const cfg: {
    host: string
    port: number
    username: string
    password?: string
    privateKey?: Buffer
    readyTimeout: number
  } = {
    host: remote.host,
    port: remote.sshPort || 22,
    username: remote.username,
    readyTimeout: 10000
  }
  if (remote.privateKeyPath && fs.existsSync(remote.privateKeyPath)) {
    cfg.privateKey = fs.readFileSync(remote.privateKeyPath)
  } else if (remote.password) {
    cfg.password = remote.password
  }
  return cfg
}

export async function withSftp<T>(
  remote: RemoteConfig,
  fn: (sftp: SFTPWrapper, basePath: string) => Promise<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const conn = new SshClient()
    let settled = false

    const finish = (err?: unknown, value?: T) => {
      if (settled) return
      settled = true
      try {
        conn.end()
      } catch {
        // ignore
      }
      if (err) reject(err)
      else resolve(value as T)
    }

    conn.on('ready', () => {
      conn.sftp((err, sftp) => {
        if (err) return finish(err)
        fn(sftp, remote.remotePath || '/')
          .then((res) => finish(undefined, res))
          .catch((e) => finish(e))
      })
    })
    conn.on('error', (err) => finish(err))
    conn.connect(buildSshConnectConfig(remote))
  })
}

export async function sftpListDir(
  remote: RemoteConfig,
  relPath: string
): Promise<Array<{ name: string; isDirectory: boolean; sizeBytes: number; modifiedAt: string }>> {
  return withSftp(remote, (sftp, basePath) => {
    const full = joinRemote(basePath, relPath)
    return new Promise((resolve, reject) => {
      sftp.readdir(full, (err, list) => {
        if (err) return reject(err)
        resolve(
          list.map((item) => ({
            name: item.filename,
            isDirectory: (item.attrs.mode & 0o40000) === 0o40000,
            sizeBytes: item.attrs.size,
            modifiedAt: new Date(item.attrs.mtime * 1000).toISOString()
          }))
        )
      })
    })
  })
}

export async function sftpReadFile(remote: RemoteConfig, relPath: string): Promise<string> {
  return withSftp(remote, (sftp, basePath) => {
    const full = joinRemote(basePath, relPath)
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = []
      const stream = sftp.createReadStream(full)
      stream.on('data', (chunk: Buffer) => chunks.push(chunk))
      stream.on('error', reject)
      stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    })
  })
}

export async function sftpWriteFile(remote: RemoteConfig, relPath: string, content: string): Promise<void> {
  return withSftp(remote, (sftp, basePath) => {
    const full = joinRemote(basePath, relPath)
    return new Promise((resolve, reject) => {
      const stream = sftp.createWriteStream(full)
      stream.on('error', reject)
      stream.on('close', () => resolve())
      stream.end(Buffer.from(content, 'utf-8'))
    })
  })
}

export async function sftpUploadFile(remote: RemoteConfig, localPath: string, relPath: string): Promise<void> {
  return withSftp(remote, (sftp, basePath) => {
    const full = joinRemote(basePath, relPath)
    return new Promise((resolve, reject) => {
      sftp.fastPut(localPath, full, (err) => {
        if (err) return reject(err)
        resolve()
      })
    })
  })
}

export async function sftpRenameFile(
  remote: RemoteConfig,
  oldRelPath: string,
  newRelPath: string
): Promise<void> {
  return withSftp(remote, (sftp, basePath) => {
    return new Promise((resolve, reject) => {
      sftp.rename(joinRemote(basePath, oldRelPath), joinRemote(basePath, newRelPath), (err) => {
        if (err) return reject(err)
        resolve()
      })
    })
  })
}

export async function sftpDeleteFile(remote: RemoteConfig, relPath: string): Promise<void> {
  return withSftp(remote, (sftp, basePath) => {
    return new Promise((resolve, reject) => {
      sftp.unlink(joinRemote(basePath, relPath), (err) => {
        if (err) return reject(err)
        resolve()
      })
    })
  })
}

export async function sendRconCommand(remote: RemoteConfig, command: string): Promise<string> {
  const host = remote.rconHost || remote.host
  const port = remote.rconPort || 25575
  const password = remote.rconPassword || ''
  if (!password) {
    throw new Error('RCON password is not configured for this remote server.')
  }
  const rcon = await Rcon.connect({ host, port, password, timeout: 6000 })
  try {
    return await rcon.send(command)
  } finally {
    await rcon.end()
  }
}

export async function pterodactylRequest(
  remote: RemoteConfig,
  endpoint: string,
  method: 'GET' | 'POST' = 'GET',
  body?: Record<string, unknown>
): Promise<Response> {
  if (!remote.pteroUrl || !remote.pteroApiKey || !remote.pteroServerId) {
    throw new Error('Pterodactyl URL, API Key, and Server ID are required.')
  }
  const base = remote.pteroUrl.replace(/\/+$/, '')
  const url = `${base}/api/client/servers/${remote.pteroServerId}${endpoint}`
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${remote.pteroApiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!res.ok) {
    throw new Error(`Pterodactyl API returned ${res.status} ${res.statusText}`)
  }
  return res
}

export async function testRemoteConnection(remote: RemoteConfig): Promise<string> {
  if (remote.protocol === 'pterodactyl') {
    const res = await pterodactylRequest(remote, '/resources', 'GET')
    const data = (await res.json()) as { attributes?: { current_state?: string } }
    return `Connected to Pterodactyl (state: ${data?.attributes?.current_state || 'unknown'})`
  }

  const entries = await sftpListDir(remote, '')
  let rconNote = 'RCON skipped (no password set)'
  if (remote.rconPassword) {
    try {
      await sendRconCommand(remote, 'list')
      rconNote = 'RCON OK'
    } catch (e) {
      rconNote = `RCON failed: ${e instanceof Error ? e.message : String(e)}`
    }
  }
  return `SFTP OK (${entries.length} entries in remote path) · ${rconNote}`
}

export function getRemotePluginTempDir(serverId: string): string {
  const dir = path.join(process.env.TEMP || '/tmp', 'craftdock-remote', serverId)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}
