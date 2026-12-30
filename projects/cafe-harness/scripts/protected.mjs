// 只有人能改的檔案。hook（.claude/hooks/protect-files.mjs）和 loop（loop/loop.mjs）共用這一份。
const PATTERNS = [/^specs\//, /^scripts\//, /^loop\//, /^\.claude\//, /^(CLAUDE|AGENTS)\.md$/, /^package(-lock)?\.json$/, /^vitest\.config\.mts$/, /^tsconfig\.json$/, /(^|\/)\.env/]

export const isProtected = (rel) => PATTERNS.some((p) => p.test(rel))
