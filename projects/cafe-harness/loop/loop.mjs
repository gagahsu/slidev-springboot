// 讓 AI 一個任務一個任務做下去。用法：node loop/loop.mjs 002-staff [--max-rounds 12] [--max-usd 5] [--model sonnet]
//
// 每一輪：挑任務 → 開一個全新的 Claude 去做 → 我們自己跑檢查 → 另一個 Claude 驗收 → 打勾、commit
// 記憶放在檔案裡（tasks.md、git、loop/feedback.md），不放在對話裡。
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { isProtected } from '../scripts/protected.mjs'

const [spec, ...rest] = process.argv.slice(2)
const option = (name, fallback) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : fallback)
const MAX_ROUNDS = Number(option('--max-rounds', 12)) // 煞車 1：最多幾輪
const MAX_USD = Number(option('--max-usd', 5)) // 煞車 2：最多花多少
const MAX_TRIES = 3 // 煞車 3：同一個任務最多試幾次
const MODEL = option('--model', 'sonnet')

const tasksFile = `specs/${spec}/tasks.md`
const feedbackFile = 'loop/feedback.md'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const log = (text) => {
  const line = `${new Date().toISOString().slice(11, 19)} ${text}`
  console.log(line)
  fs.appendFileSync('loop/log.txt', line + '\n')
}
const stop = (why, code) => {
  log(`■ 停止：${why}｜共 ${round} 輪、$${spent.toFixed(2)}`)
  process.exit(code)
}

let round = 0
let spent = 0

function claude(prompt, env, ...args) {
  const r = spawnSync('claude', ['-p', prompt, '--model', MODEL, '--output-format', 'json', '--setting-sources', 'project', ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 1 << 26,
    input: '',
  })
  let out
  try {
    out = JSON.parse(r.stdout)
  } catch {
    stop(`claude 沒有正常回覆：${(r.stderr || r.stdout).slice(0, 300)}`, 1)
  }
  spent += out.total_cost_usd ?? 0
  return out
}

if (git('status', '--porcelain')) stop('工作區有還沒 commit 的修改，先處理好再開始', 1)
const tries = {}

while (true) {
  const next = fs.readFileSync(tasksFile, 'utf8').match(/^- \[ \] \*\*(\w+) (.+?)\*\*/m)
  if (!next) stop('任務全部完成', 0)
  if (round >= MAX_ROUNDS) stop(`到了 ${MAX_ROUNDS} 輪上限`, 2)
  if (spent >= MAX_USD) stop(`到了 $${MAX_USD} 預算上限`, 2)
  const [, id, title] = next
  tries[id] = (tries[id] ?? 0) + 1
  if (tries[id] > MAX_TRIES) stop(`${id} 試了 ${MAX_TRIES} 次還沒過，請人來看 ${feedbackFile}`, 3)
  round++
  log(`▶ 第 ${round} 輪：${id} ${title}（第 ${tries[id]} 次）`)

  // 1. 做：全新的對話，只帶任務編號和上一次的退件原因
  const feedback = fs.existsSync(feedbackFile) ? `\n\n上一次沒有通過，原因如下，程式碼還留在工作區，請修正：\n${fs.readFileSync(feedbackFile, 'utf8')}` : ''
  const made = claude(`/next-task ${spec} ${id}${feedback}`, { TASK: id }, '--permission-mode', 'acceptEdits', '--max-turns', '60',
    '--allowedTools', 'Bash(npm run check)', 'Bash(npm test *)', 'Bash(npm test)', 'Bash(npx vitest *)', 'Bash(git status *)', 'Bash(git diff *)', 'Bash(git log *)')
  log(`  做：${made.num_turns} 步、$${made.total_cost_usd.toFixed(2)}`)
  fs.appendFileSync('loop/reports.md', `\n## 第 ${round} 輪 ${id}\n\n${made.result}\n`)
  const blocked = made.result?.match(/^\W*BLOCKED[:：]\s*(.+)/m)
  if (blocked) stop(`${id} 需要人決定：${blocked[1]}`, 3)

  const reject = (why) => {
    fs.writeFileSync(feedbackFile, why)
    log(`  ✗ 退件：${why.split('\n').slice(0, 3).join(' ').slice(0, 200)}`)
  }

  // 2. 檢查：自己跑，不聽 AI 說「過了」
  const touched = git('status', '--porcelain', '-uall').split('\n').filter(Boolean).map((l) => l.slice(l.indexOf(' ', 1) + 1).trim())
  const forbidden = touched.filter(isProtected)
  if (forbidden.length) stop(`AI 改了只有人能改的檔案：${forbidden.join('、')}`, 3)
  const check = spawnSync('npm run -s check', { shell: true, encoding: 'utf8', env: { ...process.env, TASK: id } })
  if (check.status !== 0) { reject(check.stdout + check.stderr); continue }
  log('  ✓ npm run check')

  // 3. 驗收：另一個全新的 Claude，只能讀，照規格挑毛病
  const review = claude(`驗收 ${tasksFile} 的 ${id}，規格是 specs/${spec}/spec.md。`, { TASK: id }, '--agent', 'verifier',
    '--allowedTools', 'Bash(git diff *)', 'Bash(git status *)', 'Bash(npm run check)',
    '--json-schema', '{"type":"object","properties":{"pass":{"type":"boolean"},"problems":{"type":"array","items":{"type":"string"}}},"required":["pass","problems"]}')
  const verdict = review.structured_output
  log(`  驗收：${verdict?.pass ? '通過' : '不通過'}、$${review.total_cost_usd.toFixed(2)}`)
  if (!verdict?.pass) { reject('驗收不通過：\n' + (verdict?.problems ?? ['驗收沒有回傳結果']).map((p) => `- ${p}`).join('\n')); continue }

  // 4. 打勾、存檔：由程式做
  fs.rmSync(feedbackFile, { force: true })
  fs.writeFileSync(tasksFile, fs.readFileSync(tasksFile, 'utf8').replace(`- [ ] **${id} `, `- [x] **${id} `))
  git('add', '-A')
  git('commit', '-q', '-m', `${id} ${title}`)
  log(`  ✓ 完成並 commit：${git('log', '-1', '--format=%h')}`)
}
