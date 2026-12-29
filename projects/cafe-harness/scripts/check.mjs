// npm run check：型別 → 結構 → 測試。快的先跑；過了只印一行，錯了才印細節（輸出太長會塞滿 AI 的記憶）。
import { spawnSync } from 'node:child_process'

const steps = [
  ['型別檢查', 'npx tsc --noEmit'],
  ['結構檢查', 'node scripts/check-structure.mjs'],
  ['測試', 'npx vitest run --reporter=dot'],
]
for (const [name, command] of steps) {
  const r = spawnSync(command, { shell: true, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } })
  if (r.status !== 0) {
    const lines = (r.stdout + r.stderr).trim().split('\n')
    console.error(`✗ ${name}沒過（${command}）\n${lines.slice(0, 60).join('\n')}`)
    process.exit(1)
  }
  console.log(`✓ ${name}`)
}
