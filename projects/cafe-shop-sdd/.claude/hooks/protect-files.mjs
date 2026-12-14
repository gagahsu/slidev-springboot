// PreToolUse（Edit|Write）：擋下不該改的檔案。exit 2 = 擋下，stderr 的內容會告訴 Claude 為什麼。
// 1. 已經 commit 過的 Flyway migration（要改資料表就新增 V{n}__*.sql）
// 2. .env、正式環境的設定檔（密鑰）
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const file = input.tool_input?.file_path ?? '';
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const rel = path.relative(root, file).split(path.sep).join('/');

function block(reason) {
  process.stderr.write(reason + '\n');
  process.exit(2);
}

if (/(^|\/)\.env(\..+)?$/.test(rel) || /application-prod\.(properties|ya?ml)$/.test(rel)) {
  block(`不可以修改 ${rel}：這裡放的是密鑰，請叫人自己改。`);
}

if (/db\/migration\/V\d+__.+\.sql$/.test(rel)) {
  let committed = false;
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', rel], { cwd: root, stdio: 'ignore' });
    committed = true;
  } catch {
    committed = false; // 還沒 commit 的新 migration 可以改
  }
  if (committed) {
    block(`不可以修改已經 commit 的 migration ${rel}（constitution 6）。請新增下一個版本號的 V{n}__說明.sql。`);
  }
}
process.exit(0);
