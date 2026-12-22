import { useState } from 'react'
import { FolderOpen, RefreshCw, Sun, Moon, Save } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

export function SettingsView() {
  const { settings, javaRuntimes, refreshState, refreshJava, refreshClientVersions, pushToast } =
    useAppStore()
  const [workspaceRoot, setWorkspaceRoot] = useState(settings.workspaceRoot)
  const [minecraftDir, setMinecraftDir] = useState(settings.minecraftDir)
  const [defaultJavaPath, setDefaultJavaPath] = useState(settings.defaultJavaPath)
  const [theme, setTheme] = useState<'dark' | 'light'>(settings.theme)

  const handleSave = async () => {
    const res = await window.craftdock.settings.update({
      workspaceRoot,
      minecraftDir,
      defaultJavaPath,
      theme
    })
    if (res.ok) {
      await refreshState()
      await refreshClientVersions()
      pushToast({ type: 'success', title: 'Settings saved' })
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-[22px] font-bold tracking-tight text-[var(--cd-text)]">Settings</h1>
        <p className="text-xs text-[var(--cd-muted)] mt-0.5">
          Configure global paths, detected JDK installations, and theme.
        </p>
      </div>

      <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--cd-text)]">Directories</h2>

        <div>
          <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Default Servers Root</label>
          <div className="flex gap-2">
            <input
              value={workspaceRoot}
              onChange={(e) => setWorkspaceRoot(e.target.value)}
              className="flex-1 h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
            />
            <button
              onClick={async () => {
                const dir = await window.craftdock.dialog.pickDirectory()
                if (dir) setWorkspaceRoot(dir)
              }}
              className="h-8.5 px-3 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[var(--cd-muted)] mb-1">.minecraft Directory</label>
          <div className="flex gap-2">
            <input
              value={minecraftDir}
              onChange={(e) => setMinecraftDir(e.target.value)}
              className="flex-1 h-8.5 px-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-xs font-mono-code text-[var(--cd-text)]"
            />
            <button
              onClick={async () => {
                const dir = await window.craftdock.dialog.pickDirectory()
                if (dir) setMinecraftDir(dir)
              }}
              className="h-8.5 px-3 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[var(--cd-muted)] mb-1">Theme</label>
          <div className="flex gap-2">
            <button
              onClick={() => setTheme('dark')}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-accent)]'
                  : 'bg-[var(--cd-elevated)] border-[var(--cd-border)] text-[var(--cd-muted)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark (Midnight Voxel)
            </button>
            <button
              onClick={() => setTheme('light')}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs cursor-pointer ${
                theme === 'light'
                  ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-accent)]'
                  : 'bg-[var(--cd-elevated)] border-[var(--cd-border)] text-[var(--cd-muted)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light (Daylight)
            </button>
          </div>
        </div>

        <button
          onClick={() => void handleSave()}
          className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-md bg-[var(--cd-accent)] hover:bg-[var(--cd-accent-hover)] text-[#0D0F12] text-xs font-semibold cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save Settings
        </button>
      </section>

      <section className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--cd-text)]">
            Detected Java Runtimes ({javaRuntimes.length})
          </h2>
          <button
            onClick={() => void refreshJava()}
            className="flex items-center gap-1 text-[11px] text-[var(--cd-accent)] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Rescan JDKs
          </button>
        </div>
        <div className="space-y-1.5">
          {javaRuntimes.map((j) => (
            <label
              key={j.path}
              className="flex items-center gap-3 p-2.5 rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border)] cursor-pointer"
            >
              <input
                type="radio"
                name="defaultJava"
                checked={defaultJavaPath === j.path || (!defaultJavaPath && j === javaRuntimes[0])}
                onChange={() => setDefaultJavaPath(j.path)}
                className="accent-[#FF6B2B]"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--cd-text)]">
                  Java {j.majorVersion} ({j.version}) · {j.vendor}
                </div>
                <div className="text-[11px] font-mono-code text-[var(--cd-muted)] truncate">{j.path}</div>
              </div>
            </label>
          ))}
        </div>
      </section>
    </div>
  )
}
