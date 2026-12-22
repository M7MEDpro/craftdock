import { useState, useEffect } from 'react'
import { X, Server, FolderInput, Globe, FolderOpen } from 'lucide-react'
import clsx from 'clsx'
import type { ServerSoftware } from '@shared/types'
import { useAppStore } from '../store/useAppStore'

const SOFTWARES: ServerSoftware[] = ['paper', 'purpur', 'folia', 'velocity', 'waterfall', 'bungeecord']

export function CreateServerModal() {
  const {
    createServerOpen,
    createServerMode,
    closeCreateServer,
    servers,
    refreshState,
    setNav,
    pushToast
  } = useAppStore()
  const [mode, setMode] = useState<'new' | 'import' | 'remote'>(createServerMode)
  const [busy, setBusy] = useState(false)

  // New local
  const [name, setName] = useState('')
  const [software, setSoftware] = useState<ServerSoftware>('paper')
  const [versions, setVersions] = useState<string[]>([])
  const [version, setVersion] = useState('')
  const [port, setPort] = useState(25565)
  const [maxRam, setMaxRam] = useState(2048)
  const [onlineMode, setOnlineMode] = useState(false)
  const [jdwp, setJdwp] = useState(false)

  // Import existing
  const [importDir, setImportDir] = useState('')
  const [importName, setImportName] = useState('')
  const [importJar, setImportJar] = useState('')
  const [importJars, setImportJars] = useState<string[]>([])
  const [importSoftware, setImportSoftware] = useState<ServerSoftware>('paper')
  const [importVer, setImportVer] = useState('1.21.4')
  const [importPort, setImportPort] = useState(25565)
  const [importRam, setImportRam] = useState(2048)

  // Remote
  const [remName, setRemName] = useState('')
  const [remProto, setRemProto] = useState<'sftp-rcon' | 'pterodactyl'>('sftp-rcon')
  const [remHost, setRemHost] = useState('')
  const [remSshPort, setRemSshPort] = useState(22)
  const [remUser, setRemUser] = useState('root')
  const [remPass, setRemPass] = useState('')
  const [remPath, setRemPath] = useState('/home/container')
  const [rconPort, setRconPort] = useState(25575)
  const [rconPass, setRconPass] = useState('')
  const [pteroUrl, setPteroUrl] = useState('')
  const [pteroKey, setPteroKey] = useState('')
  const [pteroId, setPteroId] = useState('')

  useEffect(() => {
    setMode(createServerMode)
    if (createServerOpen) {
      const usedPorts = new Set(servers.map((s) => s.port))
      let nextPort = 25565
      while (usedPorts.has(nextPort)) nextPort++
      setPort(nextPort)
    }
  }, [createServerMode, createServerOpen, servers])

  useEffect(() => {
    if (!createServerOpen || mode !== 'new') return
    let cancel = false
    void (async () => {
      const res = await window.craftdock.version.list(software)
      if (!cancel && res.ok && res.data) {
        setVersions(res.data)
        setVersion(res.data[0] || '')
      }
    })()
    return () => {
      cancel = true
    }
  }, [software, createServerOpen, mode])

  if (!createServerOpen) return null

  const pickImportFolder = async () => {
    const dir = await window.craftdock.dialog.pickDirectory()
    if (!dir) return
    setImportDir(dir)
    const folderName = dir.split(/[\\/]/).filter(Boolean).pop() || 'Imported Server'
    setImportName(folderName)
    const res = await window.craftdock.server.inspectFolder(dir)
    if (res.ok && res.data) {
      setImportJars(res.data.jarFiles)
      setImportJar(res.data.suggestedJar)
      setImportSoftware(res.data.suggestedSoftware)
      setImportVer(res.data.suggestedVersion)
      setImportPort(res.data.suggestedPort)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'new') {
        if (!name.trim() || !version) throw new Error('Name and version are required.')
        const res = await window.craftdock.server.createLocal({
          name: name.trim(),
          software,
          version,
          port,
          minRamMb: Math.max(512, Math.round(maxRam / 2)),
          maxRamMb: maxRam,
          aikarFlags: true,
          jdwpDebug: jdwp,
          onlineMode
        })
        if (!res.ok) throw new Error(res.error)
        await refreshState()
        setNav({ kind: 'server', serverId: res.data!.id })
        pushToast({ type: 'success', title: `Created "${res.data!.name}"` })
        closeCreateServer()
      } else if (mode === 'import') {
        if (!importDir || !importName.trim() || !importJar) {
          throw new Error('Pick a server folder and JAR file.')
        }
        const res = await window.craftdock.server.importLocal({
          name: importName.trim(),
          directory: importDir,
          jarFile: importJar,
          software: importSoftware,
          version: importVer,
          port: importPort,
          minRamMb: Math.max(512, Math.round(importRam / 2)),
          maxRamMb: importRam
        })
        if (!res.ok) throw new Error(res.error)
        await refreshState()
        setNav({ kind: 'server', serverId: res.data!.id })
        pushToast({ type: 'success', title: `Imported "${res.data!.name}"` })
        closeCreateServer()
      } else {
        if (!remName.trim()) throw new Error('Display name is required.')
        const res = await window.craftdock.server.createRemote({
          name: remName.trim(),
          software: 'paper',
          version: 'remote',
          port: 25565,
          remote: {
            protocol: remProto,
            host: remHost,
            sshPort: remSshPort,
            username: remUser,
            password: remPass,
            remotePath: remPath,
            rconPort,
            rconPassword: rconPass,
            pteroUrl,
            pteroApiKey: pteroKey,
            pteroServerId: pteroId
          }
        })
        if (!res.ok) throw new Error(res.error)
        await refreshState()
        setNav({ kind: 'server', serverId: res.data!.id })
        pushToast({ type: 'success', title: `Connected "${res.data!.name}"` })
        closeCreateServer()
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to add server',
        message: err instanceof Error ? err.message : String(err)
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-[var(--cd-surface)] border border-[var(--cd-border-strong)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cd-border)]">
          <h2 className="font-display text-sm font-bold text-[var(--cd-text)]">Add Server</h2>
          <button
            onClick={closeCreateServer}
            className="p-1 rounded hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 pt-3 flex gap-1.5">
          {[
            { id: 'new' as const, label: 'New Local', icon: <Server className="w-3.5 h-3.5" /> },
            { id: 'import' as const, label: 'Import Folder', icon: <FolderInput className="w-3.5 h-3.5" /> },
            { id: 'remote' as const, label: 'Remote Host', icon: <Globe className="w-3.5 h-3.5" /> }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={clsx(
                'flex-1 flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-medium border transition-colors cursor-pointer',
                mode === t.id
                  ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-accent)]'
                  : 'bg-[var(--cd-elevated)] border-[var(--cd-border)] text-[var(--cd-muted)] hover:text-[var(--cd-text)]'
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3">
          {mode === 'new' && (
            <>
              <div>
                <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Server Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Paper Test Server"
                  className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Software</label>
                  <select
                    value={software}
                    onChange={(e) => setSoftware(e.target.value as ServerSoftware)}
                    className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
                  >
                    {SOFTWARES.map((s) => (
                      <option key={s} value={s}>{s.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Version</label>
                  <select
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                  >
                    {versions.slice(0, 60).map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Port</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Max RAM (MB)</label>
                  <input
                    type="number"
                    step={512}
                    min={512}
                    value={maxRam}
                    onChange={(e) => setMaxRam(Number(e.target.value))}
                    className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                  />
                </div>
              </div>
              <div className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs text-[var(--cd-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlineMode}
                    onChange={(e) => setOnlineMode(e.target.checked)}
                    className="accent-[#FF6B2B]"
                  />
                  online-mode (off for alt testing)
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--cd-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jdwp}
                    onChange={(e) => setJdwp(e.target.checked)}
                    className="accent-[#FF6B2B]"
                  />
                  JDWP Debug (:5005)
                </label>
              </div>
            </>
          )}

          {mode === 'import' && (
            <>
              <button
                type="button"
                onClick={() => void pickImportFolder()}
                className="w-full flex items-center justify-center gap-2 h-10 rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-dashed border-[var(--cd-border-strong)] text-xs font-medium text-[var(--cd-text-secondary)] cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-[var(--cd-accent)]" />
                <span>{importDir || 'Choose Existing Server Folder…'}</span>
              </button>
              {importDir && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Display Name</label>
                    <input
                      value={importName}
                      onChange={(e) => setImportName(e.target.value)}
                      className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Server JAR</label>
                    {importJars.length > 0 ? (
                      <select
                        value={importJar}
                        onChange={(e) => setImportJar(e.target.value)}
                        className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                      >
                        {importJars.map((j) => (
                          <option key={j} value={j}>{j}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={importJar}
                        onChange={(e) => setImportJar(e.target.value)}
                        placeholder="server.jar"
                        className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Port</label>
                    <input
                      type="number"
                      value={importPort}
                      onChange={(e) => setImportPort(Number(e.target.value))}
                      className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Max RAM (MB)</label>
                    <input
                      type="number"
                      step={512}
                      min={512}
                      value={importRam}
                      onChange={(e) => setImportRam(Number(e.target.value))}
                      className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'remote' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Display Name</label>
                  <input
                    value={remName}
                    onChange={(e) => setRemName(e.target.value)}
                    placeholder="Production VPS"
                    className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
                  />
                </div>
                <div className="col-span-2 flex gap-2">
                  {(['sftp-rcon', 'pterodactyl'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRemProto(p)}
                      className={clsx(
                        'flex-1 h-7.5 rounded border text-xs cursor-pointer',
                        remProto === p
                          ? 'bg-[var(--cd-info-soft)] border-[var(--cd-info)] text-[var(--cd-info)]'
                          : 'bg-[var(--cd-elevated)] border-[var(--cd-border)] text-[var(--cd-muted)]'
                      )}
                    >
                      {p === 'sftp-rcon' ? 'SFTP + RCON' : 'Pterodactyl Panel'}
                    </button>
                  ))}
                </div>
              </div>

              {remProto === 'sftp-rcon' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <input value={remHost} onChange={(e) => setRemHost(e.target.value)} placeholder="Host / IP" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]" />
                  <input type="number" value={remSshPort} onChange={(e) => setRemSshPort(Number(e.target.value))} placeholder="SSH Port" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]" />
                  <input value={remUser} onChange={(e) => setRemUser(e.target.value)} placeholder="SSH Username" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]" />
                  <input type="password" value={remPass} onChange={(e) => setRemPass(e.target.value)} placeholder="SSH Password" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]" />
                  <input value={remPath} onChange={(e) => setRemPath(e.target.value)} placeholder="/home/mc/server" className="col-span-2 h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]" />
                  <input type="number" value={rconPort} onChange={(e) => setRconPort(Number(e.target.value))} placeholder="RCON Port" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]" />
                  <input type="password" value={rconPass} onChange={(e) => setRconPass(e.target.value)} placeholder="RCON Password" className="h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input value={pteroUrl} onChange={(e) => setPteroUrl(e.target.value)} placeholder="https://panel.example.com" className="w-full h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]" />
                  <input value={pteroId} onChange={(e) => setPteroId(e.target.value)} placeholder="Server ID (8-char)" className="w-full h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]" />
                  <input type="password" value={pteroKey} onChange={(e) => setPteroKey(e.target.value)} placeholder="Client API Key (ptlc_...)" className="w-full h-8 px-2.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]" />
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--cd-border)]">
            <button
              type="button"
              onClick={closeCreateServer}
              className="h-8 px-3 rounded-lg cd-btn-subtle text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-8 px-4 rounded-lg cd-btn-primary disabled:opacity-50 text-xs font-bold cursor-pointer"
            >
              {busy ? 'Working…' : mode === 'new' ? 'Create Server' : mode === 'import' ? 'Import Server' : 'Connect Server'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
