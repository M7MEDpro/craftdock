import { useState, useEffect } from 'react'
import { X, Network } from 'lucide-react'
import type { ProxySoftware } from '@shared/types'
import { useAppStore } from '../store/useAppStore'

export function CreateNetworkModal() {
  const { createNetworkOpen, setCreateNetworkOpen, refreshState, setNav, pushToast } = useAppStore()
  const [name, setName] = useState('Dev Network')
  const [proxyType, setProxyType] = useState<ProxySoftware>('velocity')
  const [proxyVersion, setProxyVersion] = useState('')
  const [proxyVersions, setProxyVersions] = useState<string[]>([])
  const [backendVersion, setBackendVersion] = useState('')
  const [backendVersions, setBackendVersions] = useState<string[]>([])
  const [backendNamesText, setBackendNamesText] = useState('Lobby, Survival')
  const [proxyPort, setProxyPort] = useState(25565)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!createNetworkOpen) return
    void (async () => {
      const [pRes, bRes] = await Promise.all([
        window.craftdock.version.list(proxyType),
        window.craftdock.version.list('paper')
      ])
      if (pRes.ok && pRes.data) {
        setProxyVersions(pRes.data)
        setProxyVersion(pRes.data[0] || '')
      }
      if (bRes.ok && bRes.data) {
        setBackendVersions(bRes.data)
        setBackendVersion(bRes.data[0] || '')
      }
    })()
  }, [createNetworkOpen, proxyType])

  if (!createNetworkOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const backendNames = backendNamesText.split(',').map((s) => s.trim()).filter(Boolean)
    if (!name.trim() || backendNames.length === 0) return
    setBusy(true)
    const res = await window.craftdock.network.create({
      name: name.trim(),
      proxyType,
      proxyVersion,
      proxyPort,
      proxyRamMb: 512,
      backendSoftware: 'paper',
      backendVersion,
      backendNames,
      backendRamMb: 2048
    })
    setBusy(false)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Could not create network', message: res.error })
      return
    }
    await refreshState()
    setCreateNetworkOpen(false)
    setNav({ kind: 'network', networkId: res.data!.network.id })
    pushToast({ type: 'success', title: `Created "${res.data!.network.name}" network` })
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-[var(--cd-surface)] border border-[var(--cd-border-strong)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cd-border)]">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-[var(--cd-info)]" />
            <h2 className="font-display text-sm font-bold text-[var(--cd-text)]">Create Proxy Network</h2>
          </div>
          <button
            onClick={() => setCreateNetworkOpen(false)}
            className="p-1 rounded hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3">
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Network Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Proxy Software</label>
              <select
                value={proxyType}
                onChange={(e) => setProxyType(e.target.value as ProxySoftware)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
              >
                <option value="velocity">Velocity (Modern)</option>
                <option value="bungeecord">BungeeCord</option>
                <option value="waterfall">Waterfall</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Proxy Version</label>
              <select
                value={proxyVersion}
                onChange={(e) => setProxyVersion(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
              >
                {proxyVersions.slice(0, 30).map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Backend (Paper)</label>
              <select
                value={backendVersion}
                onChange={(e) => setBackendVersion(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
              >
                {backendVersions.slice(0, 40).map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Proxy Port</label>
              <input
                type="number"
                value={proxyPort}
                onChange={(e) => setProxyPort(Number(e.target.value))}
                className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">
              Backend Servers (comma-separated)
            </label>
            <input
              value={backendNamesText}
              onChange={(e) => setBackendNamesText(e.target.value)}
              className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
            />
          </div>
          <p className="text-[11px] text-[var(--cd-muted)]">
            Forwarding secrets, backend ports, <code className="font-mono-code">online-mode=false</code>, and proxy config are wired automatically.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--cd-border)]">
            <button
              type="button"
              onClick={() => setCreateNetworkOpen(false)}
              className="h-8 px-3 rounded-lg cd-btn-subtle text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-8 px-4 rounded-lg cd-btn-primary disabled:opacity-50 text-xs font-bold cursor-pointer"
            >
              {busy ? 'Creating…' : 'Create Network'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
