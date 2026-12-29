// npm run check 的第二步：檢查「規矩」。每個錯誤都要寫清楚「哪裡錯、怎麼改」，因為讀的人是 AI。
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const problems = []
const walk = (dir) =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.posix.join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : []
  })
const read = (f) => fs.readFileSync(f, 'utf8')
const source = [...walk('app'), ...walk('lib')]

// 規矩 1：app/ 不碰資料庫
for (const f of walk('app')) {
  if (/from ['"](@\/lib\/db|better-sqlite3|.*\/lib\/db)['"]/.test(read(f)))
    problems.push(`${f} 直接用了資料庫。怎麼改：把查詢搬進 lib/reservations.ts 或 lib/products.ts 的函式，這裡只呼叫那個函式。`)
}

// 規矩 2：規則檔裡的錯誤訊息，不能在別的檔案再寫一次
for (const rules of walk('lib').filter((f) => f.endsWith('-rules.ts'))) {
  const messages = new Set([...read(rules).matchAll(/['"`]([^'"`\n]*[\u4e00-\u9fff][^'"`\n]*)['"`]/g)].map((m) => m[1]))
  for (const f of source.filter((x) => x !== rules))
    for (const m of messages)
      if (read(f).includes(m))
        problems.push(`${f} 又寫了一次「${m}」。怎麼改：從 ${rules} export 這個訊息（或會回傳它的函式），在 ${f} import 來用。`)
}

// 規矩 3：既有的測試只能新增
try {
  const diff = execFileSync('git', ['diff', 'HEAD', '--numstat', '--', 'tests/'], { encoding: 'utf8' }).trim()
  for (const line of diff ? diff.split('\n') : []) {
    const [, removed, file] = line.split('\t')
    if (Number(removed) > 0)
      problems.push(`${file} 有 ${removed} 行既有的測試被改掉或刪掉。怎麼改：用 git diff 找出來復原，新的測試另外加；如果是規格變了，停下來跟人說。`)
  }
} catch { /* 還不是 git 專案就略過 */ }

// 規矩 4：打勾的任務（和 loop 正在做的 TASK），列出的 AC 都要有測試
const tests = walk('tests').map(read).join('\n')
for (const dir of fs.readdirSync('specs').filter((d) => fs.existsSync(`specs/${d}/tasks.md`))) {
  for (const block of read(`specs/${dir}/tasks.md`).split(/^- (?=\[)/m).slice(1)) {
    const id = block.match(/\*\*(\w+)/)?.[1]
    if (!block.startsWith('[x]') && id !== process.env.TASK) continue
    for (const ac of (block.match(/^ {2}- 測試：(.*)$/m)?.[1] ?? '').replace(/（.*?）/g, '').match(/AC-\d+/g) ?? [])
      if (!tests.includes(ac))
        problems.push(`${id} 的 ${ac} 沒有測試。怎麼改：在 tests/ 加一個名稱含「${ac}」的測試，情境照 specs/${dir}/spec.md 的驗收條件。`)
  }
}

if (problems.length) {
  console.error(`結構檢查：${problems.length} 個問題\n` + problems.map((p, i) => `${i + 1}. ${p}`).join('\n'))
  process.exit(1)
}
console.log('結構檢查：通過')
