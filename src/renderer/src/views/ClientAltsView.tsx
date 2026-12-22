import { useState } from 'react'
import { Gamepad2, Plus, Trash2, Play, Skull, RefreshCw, Users } from 'lucide-react'
import clsx from 'clsx'
import { useAppStore } from '../store/useAppStore'

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#06B6D4', '#F97316']

export function ClientAltsView() {
  const {
    alts,
    servers,
    activeWorkspaceId,
    installedClientVersions,
    runningClients,
    javaRuntimes,
    settings,
    refreshState,
    refreshClientVersions,
    pushToast
  } = useAppStore()

  const wsServers = servers.filter((s) => s.workspaceId === activeWorkspaceId)

  const [selectedAltId, setSelectedAltId] = useState(alts[0]?.id || '')
  const [version, setVersion] = useState(installedClientVersions[0]?.id || '')
  const [serverAddress, setServerAddress] = useState(
    wsServers[0] ? `127.0.0.1:${wsServers[0].port}` : '127.0.0.1:25565'
  )
  const [resolution, setResolution] = useState('854x480')
  const [maxRam, setMaxRam] = useState(2048)
  const [javaPath, setJavaPath] = useState(settings.defaultJavaPath || javaRuntimes[0]?.path || '')
  const [launching, setLaunching] = useState(false)

  // New alt form
  const [newName, setNewName] = useState('')
  const [newTag, setNewTag] = useState('')
  const [newColor, setNewColor] = useState(COLORS[0])

  const handleAddAlt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const res = await window.craftdock.alt.add({
      username: newName.trim(),
      tag: newTag.trim() || undefined,
      accentColor: newColor
    })
    if (res.ok && res.data) {
      setNewName('')
      setNewTag('')
      setSelectedAltId(res.data.id)
      await refreshState()
      pushToast({ type: 'success', title: `Added alt "${res.data.username}"` })
    }
  }

  const handleDeleteAlt = async (id: string) => {
    await window.craftdock.alt.delete(id)
    await refreshState()
  }

  const handleLaunch = async () => {
    const altId = selectedAltId || alts[0]?.id
    if (!altId) {
      pushToast({ type: 'warning', title: 'Add an alt profile first' })
      return
    }
    const ver = version || installedClientVersions[0]?.id
    if (!ver) {
      pushToast({
        type: 'warning',
        title: 'No installed client version detected',
        message: `Checked ${settings.minecraftDir}\\versions`
      })
      return
    }
    const [wStr, hStr] = resolution.split('x')
    setLaunching(true)
    const res = await window.craftdock.client.launch({
      altId,
      version: ver,
      serverAddress: serverAddress.trim() || undefined,
      javaPath: javaPath || undefined,
      width: Number(wStr) || 1280,
      height: Number(hStr) || 720,
      minRamMb: 512,
      maxRamMb: maxRam
    })
    setLaunching(false)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Launch failed', message: res.error })
    } else {
      pushToast({
        type: 'success',
        title: `Launching ${res.data?.username} (${ver})`,
        message: serverAddress ? `Auto-joining ${serverAddress}` : 'Opening main menu'
      })
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--cd-text)]">
          Client & Offline Alt Accounts
        </h1>
        <p className="text-xs text-[var(--cd-muted)] mt-0.5">
          Spin up multiple test accounts simultaneously with fast G1GC flags and direct Quick Play server join.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Alt Deck */}
        <section className="lg:col-span-5 rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cd-muted)]">
            Alt Profiles ({alts.length})
          </h2>

          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {alts.map((alt) => (
              <div
                key={alt.id}
                onClick={() => setSelectedAltId(alt.id)}
                className={clsx(
                  'flex items-center gap-2.5 p-2 rounded-md border transition-colors cursor-pointer',
                  selectedAltId === alt.id
                    ? 'bg-[var(--cd-elevated)] border-[var(--cd-accent)]'
                    : 'bg-[var(--cd-canvas)] border-[var(--cd-border)] hover:bg-[var(--cd-elevated)]'
                )}
              >
                <span
                  className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold text-white shrink-0"
                  style={{ backgroundColor: alt.accentColor }}
                >
                  {alt.username[0]?.toUpperCase() || 'A'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[var(--cd-text)] truncate">
                      {alt.username}
                    </span>
                    {alt.tag && (
                      <span className="text-[9.5px] font-mono-code px-1 py-0.2 rounded bg-[var(--cd-surface)] border border-[var(--cd-border)] text-[var(--cd-muted)]">
                        {alt.tag}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono-code text-[var(--cd-muted)] truncate">
                    {alt.uuid}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleDeleteAlt(alt.id)
                  }}
                  className="p-1 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void handleAddAlt(e)} className="pt-3 border-t border-[var(--cd-border)] space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Username"
                className="col-span-2 h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
              />
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Tag (OP)"
                className="h-8 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={clsx(
                      'w-4 h-4 rounded-full cursor-pointer transition-transform',
                      newColor === c && 'ring-2 ring-white scale-110'
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="flex items-center gap-1 h-7.5 px-3 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Add Alt
              </button>
            </div>
          </form>
        </section>

        {/* Fast Direct-Launch */}
        <section className="lg:col-span-7 rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cd-muted)]">
              Fast Direct Launch
            </h2>
            <button
              onClick={() => void refreshClientVersions()}
              className="flex items-center gap-1 text-[11px] text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Rescan .minecraft
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Client Version</label>
              <select
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
              >
                {installedClientVersions.length === 0 ? (
                  <option value="">No versions found in .minecraft</option>
                ) : (
                  installedClientVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Window Preset</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
              >
                <option value="854x480">854×480 (Side-by-side multi-test)</option>
                <option value="1280x720">1280×720 (HD Compact)</option>
                <option value="1920x1080">1920×1080 (Full HD)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">
                Auto-Join Server Address (Quick Play)
              </label>
              <div className="flex gap-2">
                <input
                  value={serverAddress}
                  onChange={(e) => setServerAddress(e.target.value)}
                  placeholder="127.0.0.1:25565 (leave empty for main menu)"
                  className="flex-1 h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
                />
                {wsServers.slice(0, 2).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setServerAddress(`127.0.0.1:${s.port}`)}
                    className="hidden sm:block h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-muted)] cursor-pointer truncate max-w-[130px]"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Java Runtime</label>
              <select
                value={javaPath}
                onChange={(e) => setJavaPath(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
              >
                {javaRuntimes.map((j) => (
                  <option key={j.path} value={j.path}>
                    Java {j.majorVersion} ({j.vendor})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-[var(--cd-muted)]">Client RAM</span>
                <span className="font-mono-code text-[var(--cd-text)]">{maxRam} MB</span>
              </div>
              <input
                type="range"
                min={1024}
                max={8192}
                step={512}
                value={maxRam}
                onChange={(e) => setMaxRam(Number(e.target.value))}
                className="w-full accent-[#FF6B2B] mt-1.5"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => void handleLaunch()}
              disabled={launching}
              className="flex-1 flex items-center justify-center gap-2 h-9 rounded-md cd-btn-primary disabled:opacity-50 text-xs font-semibold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{launching ? 'Launching Minecraft…' : 'Launch Client'}</span>
            </button>
            {alts.length >= 2 && (
              <button
                onClick={async () => {
                  const ver = version || installedClientVersions[0]?.id
                  if (!ver) {
                    pushToast({ type: 'warning', title: 'No installed client version detected' })
                    return
                  }
                  setLaunching(true)
                  for (const alt of alts.slice(0, 2)) {
                    await window.craftdock.client.launch({
                      altId: alt.id,
                      version: ver,
                      serverAddress: serverAddress.trim() || undefined,
                      javaPath: javaPath || undefined,
                      width: 854,
                      height: 480,
                      minRamMb: 512,
                      maxRamMb: maxRam
                    })
                  }
                  setLaunching(false)
                  pushToast({ type: 'success', title: 'Launching 2 alts side-by-side (854×480)' })
                }}
                disabled={launching}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-md cd-btn-subtle text-xs font-medium cursor-pointer shrink-0"
                title="Launch the first 2 alts simultaneously in 854×480 windows"
              >
                <Users className="w-3.5 h-3.5" />
                Launch 2 Alts
              </button>
            )}
          </div>

          {/* Running Clients */}
          <div className="pt-3 border-t border-[var(--cd-border)]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cd-muted)] mb-2">
              Running Clients ({runningClients.length})
            </h3>
            {runningClients.length === 0 ? (
              <div className="text-xs text-[var(--cd-muted)]">No client instances launched yet.</div>
            ) : (
              <div className="space-y-1.5">
                {runningClients.map((inst) => (
                  <div
                    key={inst.pid}
                    className="flex items-center gap-2.5 p-2 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)]"
                  >
                    <Gamepad2 className="w-4 h-4 text-[var(--cd-accent)] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-[var(--cd-text)]">
                        {inst.username} · <span className="font-mono-code text-[var(--cd-muted)]">{inst.version}</span>
                      </div>
                      <div className="text-[10.5px] font-mono-code text-[var(--cd-muted)]">
                        PID {inst.pid}{inst.serverAddress ? ` · ${inst.serverAddress}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => void window.craftdock.client.kill(inst.pid)}
                      className="flex items-center gap-1 h-7 px-2 rounded bg-[var(--cd-danger-soft)] text-[11px] text-[var(--cd-danger)] cursor-pointer"
                    >
                      <Skull className="w-3 h-3" />
                      Kill
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
