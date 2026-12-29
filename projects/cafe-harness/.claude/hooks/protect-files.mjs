// PreToolUse（Edit|Write）：只有人能改的檔案，擋下來並告訴 Claude 該怎麼辦。exit 2 = 擋下。
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { isProtected } from '../../scripts/protected.mjs'

const input = JSON.parse(readFileSync(0, 'utf8'))
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd
const rel = path.relative(root, input.tool_input?.file_path ?? '').split(path.sep).join('/')
if (isProtected(rel)) {
  process.stderr.write(`${rel} 只有人能改。如果你認為它需要改，停下來，在回報裡寫清楚要改什麼、為什麼。\n`)
  process.exit(2)
}
