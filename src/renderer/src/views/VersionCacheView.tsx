import { useState, useEffect } from 'react'
import { Download, Trash2, Archive } from 'lucide-react'
import type { ServerSoftware } from '@shared/types'
import { useAppStore } from '../store/useAppStore'

const SOFTWARES: ServerSoftware[] = ['paper', 'purpur', 'folia', 'velocity', 'waterfall', 'bungeecord']

export function VersionCacheView() {
  const { cachedJars, refreshState, pushToast } = useAppStore()
  const [software, setSoftware] = useState<ServerSoftware>('paper')
  const [versions, setVersions] = useState<string[]>([])
  const [selectedVer, setSelectedVer] = useState('')
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let cancel = false
    void (async () => {
      const res = await window.craftdock.version.list(software)
      if (!cancel && res.ok && res.data) {
        setVersions(res.data)
        setSelectedVer(res.data[0] || '')
      }
    })()
    return () => {
      cancel = true
    }
  }, [software])

  const totalMb = (cachedJars.reduce((acc, j) => acc + j.sizeBytes, 0) / (1024 * 1024)).toFixed(1)

  const handleDownload = async () => {
    if (!selectedVer) return
    setDownloading(true)
    const res = await window.craftdock.version.download(software, selectedVer)
    setDownloading(false)
    if (res.ok) {
      await refreshState()
      pushToast({ type: 'success', title: `Cached ${res.data?.fileName}` })
    } else {
      pushToast({ type: 'error', title: 'Download failed', message: res.error })
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--cd-text)]">
            Version JAR Cache
          </h1>
          <p className="text-xs text-[var(--cd-muted)] mt-0.5">
            Pre-download Paper, Purpur, Folia, Velocity, or BungeeCord JARs once and switch any server in milliseconds.
          </p>
        </div>
        <span className="text-xs font-mono-code text-[var(--cd-muted)] tabular-nums">
          {cachedJars.length} JARs · {totalMb} MB
        </span>
      </div>

      {/* Pre-download bar */}
      <div className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 flex flex-wrap items-center gap-3">
        <select
          value={software}
          onChange={(e) => setSoftware(e.target.value as ServerSoftware)}
          className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
        >
          {SOFTWARES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={selectedVer}
          onChange={(e) => setSelectedVer(e.target.value)}
          className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] min-w-[140px]"
        >
          {versions.slice(0, 60).map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <button
          onClick={() => void handleDownload()}
          disabled={downloading || !selectedVer}
          className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] disabled:opacity-50 text-[#0D0F12] text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{downloading ? 'Downloading…' : 'Pre-download & Cache'}</span>
        </button>
      </div>

      {cachedJars.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--cd-border-strong)] p-10 text-center text-xs text-[var(--cd-muted)]">
          <Archive className="w-7 h-7 mx-auto mb-2 opacity-50" />
          No cached server JARs yet.
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] divide-y divide-[var(--cd-border)]">
          {cachedJars.map((j) => (
            <div key={j.id} className="flex items-center gap-3 px-4 py-2.5">
              <Archive className="w-4 h-4 text-[var(--cd-accent)] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-[var(--cd-text)]">
                  {j.software.toUpperCase()} {j.version}{' '}
                  <span className="font-mono-code text-[10.5px] text-[var(--cd-muted)]">
                    build {j.build}
                  </span>
                </div>
                <div className="text-[11px] font-mono-code text-[var(--cd-muted)] truncate">
                  {j.fileName} · {(j.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                </div>
              </div>
              <button
                onClick={async () => {
                  await window.craftdock.version.deleteCached(j.id)
                  await refreshState()
                }}
                className="p-1.5 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
