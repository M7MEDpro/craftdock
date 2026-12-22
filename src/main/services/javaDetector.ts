import { execFile } from 'child_process'
import fs from 'fs'
import path from 'path'
import { promisify } from 'util'
import type { JavaRuntime } from '@shared/types'

const execFileAsync = promisify(execFile)

function parseJavaVersion(output: string): { version: string; majorVersion: number; vendor: string } {
  const versionMatch = output.match(/version "([^"]+)"/)
  const version = versionMatch ? versionMatch[1] : 'unknown'

  let majorVersion = 0
  if (version.startsWith('1.')) {
    const parts = version.split('.')
    majorVersion = parseInt(parts[1] || '0', 10)
  } else {
    majorVersion = parseInt(version.split('.')[0] || '0', 10)
  }

  let vendor = 'Unknown'
  const lower = output.toLowerCase()
  if (lower.includes('temurin') || lower.includes('adoptium')) vendor = 'Eclipse Temurin'
  else if (lower.includes('corretto')) vendor = 'Amazon Corretto'
  else if (lower.includes('zulu')) vendor = 'Azul Zulu'
  else if (lower.includes('microsoft')) vendor = 'Microsoft OpenJDK'
  else if (lower.includes('graalvm')) vendor = 'GraalVM'
  else if (lower.includes('oracle') || lower.includes('java(tm)')) vendor = 'Oracle JDK'
  else if (lower.includes('openjdk')) vendor = 'OpenJDK'

  return { version, majorVersion, vendor }
}

async function probeJava(javaPath: string): Promise<JavaRuntime | null> {
  try {
    if (!fs.existsSync(javaPath)) return null
    const { stdout, stderr } = await execFileAsync(javaPath, ['-version'], { timeout: 4000 })
    const combined = `${stderr}\n${stdout}`
    const parsed = parseJavaVersion(combined)
    return {
      path: javaPath,
      ...parsed
    }
  } catch {
    return null
  }
}

export async function detectJavaRuntimes(): Promise<JavaRuntime[]> {
  const candidates = new Set<string>()
  const isWin = process.platform === 'win32'
  const exe = isWin ? 'java.exe' : 'java'

  // JAVA_HOME
  if (process.env.JAVA_HOME) {
    candidates.add(path.join(process.env.JAVA_HOME, 'bin', exe))
  }

  // Standard Windows JDK install roots
  if (isWin) {
    const roots = [
      'C:\\Program Files\\Eclipse Adoptium',
      'C:\\Program Files\\Java',
      'C:\\Program Files\\Zulu',
      'C:\\Program Files\\Microsoft',
      'C:\\Program Files\\BellSoft',
      'C:\\Program Files\\Amazon Corretto',
      path.join(process.env.USERPROFILE || '', '.jdks')
    ]

    for (const root of roots) {
      if (!root || !fs.existsSync(root)) continue
      try {
        const entries = fs.readdirSync(root, { withFileTypes: true })
        for (const entry of entries) {
          if (entry.isDirectory()) {
            candidates.add(path.join(root, entry.name, 'bin', exe))
          }
        }
      } catch {
        // Skip unreadable dirs
      }
    }

    // Also try `where java`
    try {
      const { stdout } = await execFileAsync('where', ['java'], { timeout: 3000 })
      stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((p) => candidates.add(p))
    } catch {
      // ignore
    }
  } else {
    candidates.add('/usr/bin/java')
  }

  const results: JavaRuntime[] = []
  const seenResolved = new Set<string>()

  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue
      const real = fs.realpathSync(candidate).toLowerCase()
      if (seenResolved.has(real)) continue
      seenResolved.add(real)
      const runtime = await probeJava(candidate)
      if (runtime) results.push(runtime)
    } catch {
      // ignore
    }
  }

  // Sort: prefer Java 21 first, then highest major version
  return results.sort((a, b) => {
    if (a.majorVersion === 21 && b.majorVersion !== 21) return -1
    if (b.majorVersion === 21 && a.majorVersion !== 21) return 1
    return b.majorVersion - a.majorVersion
  })
}
