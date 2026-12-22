import { useState } from 'react'
import { Eye, Plus, FolderOpen, Trash2, Zap } from 'lucide-react'
import clsx from 'clsx'
import { useAppStore } from '../store/useAppStore'

export function WatchersView() {
  const { watchers, activeWorkspaceId, servers, deployHistory, refreshState, pushToast } =
    useAppStore()

  const wsServers = servers.filter((s) => s.workspaceId === activeWorkspaceId)
  const wsWatchers = watchers.filter((w) => w.workspaceId === activeWorkspaceId)

  const [name, setName] = useState('')
  const [sourceDir, setSourceDir] = useState('')
  const [targetIds, setTargetIds] = useState<string[]>([])
  const [autoAction, setAutoAction] = useState<'none' | 'reload' | 'restart'>('restart')

  const pickDir = async () => {
    const dir = await window.craftdock.dialog.pickDirectory()
    if (dir) setSourceDir(dir)
  }

  const toggleTarget = (id: string) => {
    setTargetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !sourceDir.trim() || targetIds.length === 0) {
      pushToast({ type: 'warning', title: 'Fill watcher name, build folder, and at least one target server.' })
      return
    }
    const res = await window.craftdock.watcher.add({
      name: name.trim(),
      sourceGlobOrDir: sourceDir.trim(),
      targetServerIds: targetIds,
      autoAction,
      enabled: true
    })
    if (res.ok) {
      setName('')
      setSourceDir('')
      setTargetIds([])
      await refreshState()
      pushToast({ type: 'success', title: `Watching ${res.data?.name}` })
    } else {
      pushToast({ type: 'error', title: 'Could not add watcher', message: res.error })
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--cd-text)]">
          Build Watchers & Hot Deploy
        </h1>
        <p className="text-xs text-[var(--cd-muted)] mt-0.5">
          Point to your Gradle <code className="font-mono-code">build/libs</code> or Maven{' '}
          <code className="font-mono-code">target</code> directory to automatically copy fresh JARs and restart servers.
        </p>
      </div>

      {/* Add Watcher Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Watcher name (e.g. MyPlugin Dev)"
            className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
          />
          <div className="flex gap-1.5">
            <input
              value={sourceDir}
              onChange={(e) => setSourceDir(e.target.value)}
              placeholder="C:\project\build\libs"
              className="flex-1 h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)] outline-none"
            />
            <button
              type="button"
              onClick={() => void pickDir()}
              className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          </div>
          <select
            value={autoAction}
            onChange={(e) => setAutoAction(e.target.value as 'none' | 'reload' | 'restart')}
            className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)]"
          >
            <option value="restart">Copy & Auto-Restart</option>
            <option value="reload">Copy & Reload Confirm</option>
            <option value="none">Copy Only</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[var(--cd-muted)]">Target servers:</span>
          {wsServers.length === 0 ? (
            <span className="text-[11px] text-[var(--cd-muted)] italic">Add a server first.</span>
          ) : (
            wsServers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleTarget(s.id)}
                className={clsx(
                  'px-2 py-0.5 rounded text-[11px] border transition-colors cursor-pointer',
                  targetIds.includes(s.id)
                    ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-accent)]'
                    : 'bg-[var(--cd-elevated)] border-[var(--cd-border)] text-[var(--cd-muted)]'
                )}
              >
                {s.name}
              </button>
            ))
          )}
          <button
            type="submit"
            className="ml-auto flex items-center gap-1 h-8 px-3 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            Add Watcher
          </button>
        </div>
      </form>

      {/* Active Watchers */}
      <div className="space-y-2">
        {wsWatchers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--cd-border-strong)] p-8 text-center text-xs text-[var(--cd-muted)]">
            <Eye className="w-6 h-6 mx-auto mb-2 opacity-50" />
            No build watchers configured for this workspace.
          </div>
        ) : (
          wsWatchers.map((w) => (
            <div
              key={w.id}
              className="flex items-center gap-3 p-3.5 rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)]"
            >
              <button
                onClick={async () => {
                  await window.craftdock.watcher.toggle(w.id, !w.enabled)
                  await refreshState()
                }}
                className={clsx(
                  'w-8 h-4.5 rounded-full relative transition-colors cursor-pointer shrink-0',
                  w.enabled ? 'bg-[var(--cd-accent)]' : 'bg-zinc-600'
                )}
              >
                <span
                  className={clsx(
                    'w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform',
                    w.enabled ? 'left-4' : 'left-0.5'
                  )}
                />
              </button>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-[var(--cd-text)]">{w.name}</div>
                <div className="text-[11px] font-mono-code text-[var(--cd-muted)] truncate">
                  {w.sourceGlobOrDir} · action: {w.autoAction}
                </div>
              </div>
              <button
                onClick={async () => {
                  const res = await window.craftdock.watcher.deployNow(w.id)
                  if (!res.ok) pushToast({ type: 'error', title: 'Deploy failed', message: res.error })
                }}
                className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-accent)] cursor-pointer"
              >
                <Zap className="w-3 h-3" />
                Deploy Now
              </button>
              <button
                onClick={async () => {
                  await window.craftdock.watcher.delete(w.id)
                  await refreshState()
                }}
                className="p-1.5 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {deployHistory.length > 0 && (
        <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cd-muted)]">
            Recent Deployments
          </h2>
          <div className="space-y-1.5">
            {deployHistory.slice(0, 10).map((ev, i) => (
              <div key={i} className="text-[11px] font-mono-code flex items-center gap-2 text-[var(--cd-text-secondary)]">
                <span className={ev.error ? 'text-red-400' : 'text-emerald-400'}>●</span>
                <span>{ev.fileName}</span>
                <span className="text-[var(--cd-muted)]">→ {ev.targetNames.join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
