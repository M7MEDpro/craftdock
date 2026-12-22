import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import type { CachedJar, DownloadProgress, ServerSoftware } from '@shared/types'
import { WorkspaceStore } from '../store/workspaceStore'

const USER_AGENT = 'CraftDock/1.0.0 (https://craftdock.local)'

interface PaperProjectResponse {
  project?: { id: string; name: string }
  versions?: Record<string, string[]> | string[]
}

interface PaperBuildEntry {
  id: number
  channel: string
  downloads?: {
    'server:default'?: {
      name: string
      sha256?: string
      url: string
    }
  }
}

const VERSION_CACHE_TTL_MS = 10 * 60 * 1000

export class VersionService {
  private versionCache = new Map<ServerSoftware, { versions: string[]; fetchedAt: number }>()

  constructor(private store: WorkspaceStore) {}

  public async listVersions(software: ServerSoftware): Promise<string[]> {
    if (software === 'custom') return []
    if (software === 'bungeecord') return ['latest']

    const cached = this.versionCache.get(software)
    if (cached && Date.now() - cached.fetchedAt < VERSION_CACHE_TTL_MS) {
      return cached.versions
    }

    if (software === 'purpur') {
      const res = await fetch('https://api.purpurmc.org/v2/purpur', {
        headers: { 'User-Agent': USER_AGENT }
      })
      if (!res.ok) throw new Error(`Purpur API error: ${res.status}`)
      const data = (await res.json()) as { versions?: string[] }
      const versions = (data.versions || []).slice().reverse()
      this.versionCache.set(software, { versions, fetchedAt: Date.now() })
      return versions
    }

    // PaperMC Fill v3 API (paper, folia, velocity, waterfall)
    const res = await fetch(`https://fill.papermc.io/v3/projects/${software}`, {
      headers: { 'User-Agent': USER_AGENT }
    })
    if (!res.ok) throw new Error(`PaperMC API error for ${software}: ${res.status}`)
    const data = (await res.json()) as PaperProjectResponse

    if (Array.isArray(data.versions)) {
      const versions = data.versions.slice().reverse()
      this.versionCache.set(software, { versions, fetchedAt: Date.now() })
      return versions
    }

    if (data.versions && typeof data.versions === 'object') {
      // Versions are ordered newest-first in Fill v3 map, flatten cleanly
      const all: string[] = []
      for (const group of Object.values(data.versions)) {
        if (Array.isArray(group)) {
          for (const v of group) {
            if (!all.includes(v)) all.push(v)
          }
        }
      }
      this.versionCache.set(software, { versions: all, fetchedAt: Date.now() })
      return all
    }

    return []
  }

  public findCachedJar(software: ServerSoftware, version: string): CachedJar | undefined {
    const jars = this.store.getCachedJars()
    return jars.find((j) => j.software === software && j.version === version)
  }

  public async downloadAndCacheJar(
    software: ServerSoftware,
    version: string,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<CachedJar> {
    if (software === 'custom') {
      throw new Error('Cannot download custom server software.')
    }

    onProgress?.({
      software,
      version,
      downloadedBytes: 0,
      totalBytes: 0,
      percent: 0,
      status: 'checking',
      message: 'Checking local JAR cache...'
    })

    // 0-second cache hit!
    const existing = this.findCachedJar(software, version)
    if (existing && fs.existsSync(existing.filePath)) {
      onProgress?.({
        software,
        version,
        build: existing.build,
        downloadedBytes: existing.sizeBytes,
        totalBytes: existing.sizeBytes,
        percent: 100,
        status: 'cached',
        message: `Using cached ${existing.fileName}`
      })
      return existing
    }

    let downloadUrl = ''
    let build = 'latest'
    let fileName = `${software}-${version}.jar`

    if (software === 'purpur') {
      const metaRes = await fetch(`https://api.purpurmc.org/v2/purpur/${encodeURIComponent(version)}`, {
        headers: { 'User-Agent': USER_AGENT }
      })
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as { builds?: { latest?: string } }
        build = meta.builds?.latest || 'latest'
      }
      downloadUrl = `https://api.purpurmc.org/v2/purpur/${encodeURIComponent(version)}/${encodeURIComponent(build)}/download`
      fileName = `purpur-${version}-${build}.jar`
    } else if (software === 'bungeecord') {
      build = 'latest'
      downloadUrl =
        'https://ci.md-5.net/job/BungeeCord/lastSuccessfulBuild/artifact/bootstrap/target/BungeeCord.jar'
      fileName = 'bungeecord-latest.jar'
    } else {
      // PaperMC Fill v3 API
      const buildsRes = await fetch(
        `https://fill.papermc.io/v3/projects/${software}/versions/${encodeURIComponent(version)}/builds`,
        { headers: { 'User-Agent': USER_AGENT } }
      )
      if (!buildsRes.ok) {
        throw new Error(`Failed to fetch builds for ${software} ${version}: ${buildsRes.status}`)
      }
      const builds = (await buildsRes.json()) as PaperBuildEntry[]
      if (!Array.isArray(builds) || builds.length === 0) {
        throw new Error(`No builds available for ${software} ${version}`)
      }
      const chosen =
        builds.find((b) => b.channel === 'STABLE' && b.downloads?.['server:default']?.url) ||
        builds.find((b) => b.downloads?.['server:default']?.url) ||
        builds[0]
      const artifact = chosen.downloads?.['server:default']
      if (!artifact?.url) {
        throw new Error(`No downloadable server JAR found for ${software} ${version} build ${chosen.id}`)
      }
      build = String(chosen.id)
      downloadUrl = artifact.url
      fileName = artifact.name || `${software}-${version}-${build}.jar`
    }

    const cacheDir = this.store.getJarCacheDir()
    fs.mkdirSync(cacheDir, { recursive: true })
    const destPath = path.join(cacheDir, fileName)
    const tmpPath = `${destPath}.downloading`

    const res = await fetch(downloadUrl, {
      headers: { 'User-Agent': USER_AGENT }
    })
    if (!res.ok || !res.body) {
      throw new Error(`Download failed (${res.status}) from ${downloadUrl}`)
    }

    const totalBytes = parseInt(res.headers.get('content-length') || '0', 10)
    let downloadedBytes = 0

    const fileStream = fs.createWriteStream(tmpPath)
    const reader = res.body.getReader()

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (value) {
          fileStream.write(Buffer.from(value))
          downloadedBytes += value.byteLength
          const percent = totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 50
          onProgress?.({
            software,
            version,
            build,
            downloadedBytes,
            totalBytes,
            percent,
            status: 'downloading',
            message: `Downloading ${fileName}...`
          })
        }
      }
      await new Promise<void>((resolve, reject) => {
        fileStream.end((err?: Error | null) => (err ? reject(err) : resolve()))
      })
      fs.renameSync(tmpPath, destPath)
    } catch (err) {
      fileStream.destroy()
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
      } catch {
        // ignore
      }
      onProgress?.({
        software,
        version,
        downloadedBytes,
        totalBytes,
        percent: 0,
        status: 'error',
        message: err instanceof Error ? err.message : String(err)
      })
      throw err
    }

    const stat = fs.statSync(destPath)
    const cached: CachedJar = {
      id: uuidv4(),
      software,
      version,
      build,
      fileName,
      filePath: destPath,
      sizeBytes: stat.size,
      downloadedAt: new Date().toISOString()
    }
    this.store.addCachedJar(cached)

    onProgress?.({
      software,
      version,
      build,
      downloadedBytes: stat.size,
      totalBytes: stat.size,
      percent: 100,
      status: 'done',
      message: `Cached ${fileName}`
    })

    return cached
  }
}
