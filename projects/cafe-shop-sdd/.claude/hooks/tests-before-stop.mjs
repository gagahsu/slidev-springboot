// Stop：Claude 說「做完了」之前，如果 api/ 有改過，就跑一次 ./gradlew test。
// 沒過就 exit 2：Claude 不能停下來，要先把測試修好。stop_hook_active = true 表示已經因為這個 hook 繼續過一次，就不再擋，避免無限迴圈。
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
if (input.stop_hook_active) {
  process.exit(0);
}
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const changed = execFileSync('git', ['status', '--porcelain', '--', 'api/'], { cwd: root, encoding: 'utf8' }).trim();
if (!changed) {
  process.exit(0);
}

const win = process.platform === 'win32';
const r = spawnSync(win ? 'gradlew.bat' : './gradlew', ['test', '--console=plain'], {
  cwd: path.join(root, 'api'),
  encoding: 'utf8',
  shell: win,
});
if (r.status !== 0) {
  const lines = (r.stdout + r.stderr).split('\n').filter((l) => / FAILED$|Tests:|expected:|but was/.test(l)).slice(0, 20);
  process.stderr.write(`api/ 有修改，但 ./gradlew test 沒有通過，先修好再結束：\n${lines.join('\n')}\n`);
  process.exit(2);
}
process.exit(0);
