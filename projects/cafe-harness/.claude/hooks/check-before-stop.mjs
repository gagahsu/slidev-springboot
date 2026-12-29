// Stop：Claude 想結束時，程式有改過就跑 npm run check；沒過就 exit 2，把錯誤交給它繼續修。
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8'))
const cwd = process.env.CLAUDE_PROJECT_DIR ?? input.cwd
if (input.stop_hook_active) process.exit(0) // 已經被擋過一次，這次放行，避免無限迴圈
const changed = execFileSync('git', ['status', '--porcelain', '--', 'app', 'lib', 'tests'], { cwd, encoding: 'utf8' }).trim()
if (!changed) process.exit(0)
const r = spawnSync('npm run -s check', { cwd, shell: true, encoding: 'utf8' })
if (r.status !== 0) {
  process.stderr.write(`還不能結束，npm run check 沒過：\n${r.stdout}${r.stderr}\n先修好；如果是規格的問題修不了，就說明卡在哪裡。\n`)
  process.exit(2)
}
