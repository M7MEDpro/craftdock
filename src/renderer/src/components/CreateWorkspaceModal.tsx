import { useState } from 'react'
import { X, FolderPlus, FolderOpen } from 'lucide-react'
import clsx from 'clsx'
import { useAppStore } from '../store/useAppStore'

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444']

export function CreateWorkspaceModal() {
  const { createWorkspaceOpen, setCreateWorkspaceOpen, refreshState, setNav, pushToast } =
    useAppStore()
  const [name, setName] = useState('')
  const [rootDir, setRootDir] = useState('')
  const [accentColor, setAccentColor] = useState(COLORS[1])

  if (!createWorkspaceOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const res = await window.craftdock.workspace.create({
      name: name.trim(),
      rootDir: rootDir.trim() || undefined,
      accentColor
    })
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Could not create workspace', message: res.error })
      return
    }
    setName('')
    setRootDir('')
    await refreshState()
    setCreateWorkspaceOpen(false)
    setNav({ kind: 'overview' })
    pushToast({ type: 'success', title: `Created workspace "${res.data?.name}"` })
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-[var(--cd-surface)] border border-[var(--cd-border-strong)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cd-border)]">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[var(--cd-accent)]" />
            <h2 className="font-display text-sm font-bold text-[var(--cd-text)]">New Workspace</h2>
          </div>
          <button
            onClick={() => setCreateWorkspaceOpen(false)}
            className="p-1 rounded hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3">
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Workspace Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Client A — Skyblock Network"
              className="w-full h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1">
              Folder Path (optional)
            </label>
            <div className="flex gap-1.5">
              <input
                value={rootDir}
                onChange={(e) => setRootDir(e.target.value)}
                placeholder="Auto-created under default root"
                className="flex-1 h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
              />
              <button
                type="button"
                onClick={async () => {
                  const dir = await window.craftdock.dialog.pickDirectory()
                  if (dir) setRootDir(dir)
                }}
                className="h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-[var(--cd-muted)] mb-1.5">Accent Color</label>
            <div className="flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccentColor(c)}
                  className={clsx(
                    'w-5 h-5 rounded-full cursor-pointer transition-transform',
                    accentColor === c && 'ring-2 ring-white scale-110'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--cd-border)]">
            <button
              type="button"
              onClick={() => setCreateWorkspaceOpen(false)}
              className="h-8 px-3 rounded-lg cd-btn-subtle text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 px-4 rounded-lg cd-btn-primary text-xs font-bold cursor-pointer"
            >
              Create Workspace
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
