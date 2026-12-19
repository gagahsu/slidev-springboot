// PostToolUse（Edit|Write）：改了 api/ 底下的 .java，就馬上編譯一次。
// 編譯失敗時 exit 2，把錯誤訊息交給 Claude（PostToolUse 擋不掉已經做的修改，但 Claude 會看到錯誤並接著修）。
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const file = input.tool_input?.file_path ?? '';
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const rel = path.relative(root, file).split(path.sep).join('/');
if (!rel.startsWith('api/') || !rel.endsWith('.java')) {
  process.exit(0);
}

const win = process.platform === 'win32';
const r = spawnSync(win ? 'gradlew.bat' : './gradlew', ['compileJava', 'compileTestJava', '-q'], {
  cwd: path.join(root, 'api'),
  encoding: 'utf8',
  shell: win,
});
if (r.status !== 0) {
  const out = (r.stdout + r.stderr).split('\n').filter((l) => l.includes('error') || l.includes('.java:')).slice(0, 20);
  process.stderr.write(`改完 ${rel} 之後編譯失敗：\n${out.join('\n')}\n`);
  process.exit(2);
}
process.exit(0);
