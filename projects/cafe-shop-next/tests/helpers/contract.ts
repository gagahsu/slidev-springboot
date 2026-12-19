// 契約測試工具：用 specs/contracts/openapi.yaml 檢查 API 的回應（plan §3.4）。
// - OpenAPI 3.1 = JSON Schema 2020-12，所以用 ajv/dist/2020 + ajv-formats。
// - 嚴格模式：契約的 object 沒寫 additionalProperties: false，多送欄位也會過；
//   這裡在編譯前替每個 object 加上 unevaluatedProperties: false（只在測試裡，不改 yaml），多一個欄位就失敗。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020, { type ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

type Json = Record<string, unknown>;
export type HttpMethod = 'get' | 'post' | 'put' | 'delete' | 'patch';

// 不用 import.meta.url：Playwright 把 tests/ 當 CommonJS 載入，import.meta 會語法錯誤（T6）。
// Vitest 與 Playwright 都從專案根目錄執行（npm scripts），所以從 cwd 找。
const YAML_PATH = resolve(process.cwd(), 'specs/contracts/openapi.yaml');
const DOC_ID = 'openapi.json';
const METHODS: HttpMethod[] = ['get', 'post', 'put', 'delete', 'patch'];

const doc = parse(readFileSync(YAML_PATH, 'utf8')) as {
  paths: Record<string, Record<string, Json>>;
  components: { schemas: Record<string, Json>; responses: Record<string, Json> };
};

function isObjectSchema(node: Json): boolean {
  const t = node.type;
  return t === 'object' || (Array.isArray(t) && t.includes('object'));
}

/** 深複製 schema：$ref 改指到 openapi.json#/$defs/…；object 沒寫額外欄位規則的，加上 unevaluatedProperties: false */
function strictify(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strictify);
  if (node === null || typeof node !== 'object') return node;
  const out: Json = {};
  for (const [k, v] of Object.entries(node as Json)) {
    if (k === '$ref' && typeof v === 'string') {
      out[k] = v.replace(/^#\/components\/schemas\//, `${DOC_ID}#/$defs/`);
    } else if (k === 'example' || k === 'examples') {
      out[k] = v; // 範例值不是 schema，原樣保留
    } else {
      out[k] = strictify(v);
    }
  }
  if (isObjectSchema(out) && !('additionalProperties' in out) && !('unevaluatedProperties' in out)) {
    out.unevaluatedProperties = false;
  }
  return out;
}

const ajv = new Ajv2020({ strict: true, strictTypes: false, allErrors: true });
addFormats(ajv);
ajv.addKeyword('example');
ajv.addSchema({ $id: DOC_ID, $defs: strictify(doc.components.schemas) as Json });

function resolveResponse(response: Json): Json {
  const ref = response.$ref;
  if (typeof ref !== 'string') return response;
  const name = ref.replace(/^#\/components\/responses\//, '');
  const resolved = doc.components.responses[name];
  if (!resolved) throw new Error(`openapi.yaml 找不到 ${ref}`);
  return resolved;
}

function jsonSchemaOf(method: string, path: string, status: number): Json | undefined {
  const op = doc.paths[path]?.[method] as { responses?: Record<string, Json> } | undefined;
  if (!op) throw new Error(`openapi.yaml 沒有 ${method.toUpperCase()} ${path}`);
  const raw = op.responses?.[String(status)];
  if (!raw) throw new Error(`openapi.yaml 的 ${method.toUpperCase()} ${path} 沒有寫 ${status} 回應`);
  const content = resolveResponse(raw).content as Record<string, { schema?: Json }> | undefined;
  return content?.['application/json']?.schema;
}

/** openapi.yaml 裡所有 application/json 回應 */
export function listResponses(): { method: HttpMethod; path: string; status: number }[] {
  const out: { method: HttpMethod; path: string; status: number }[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = item[method] as { responses?: Record<string, Json> } | undefined;
      for (const status of Object.keys(op?.responses ?? {})) {
        if (jsonSchemaOf(method, path, Number(status))) out.push({ method, path, status: Number(status) });
      }
    }
  }
  return out;
}

const cache = new Map<string, ValidateFunction>();

/** 編譯「path + method + status」的回應 schema（嚴格模式） */
export function compileResponse(method: string, path: string, status: number): ValidateFunction {
  const key = `${method} ${path} ${status}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const schema = jsonSchemaOf(method, path, status);
  if (!schema) throw new Error(`${key} 不是 application/json 回應`);
  const strict = strictify(schema) as Json;
  // 最外層多半是 allOf: [AppResponse, { properties: { data } }]，沒有 type，也要擋多出來的欄位
  if (!('additionalProperties' in strict) && !('unevaluatedProperties' in strict)) {
    strict.unevaluatedProperties = false;
  }
  const validate = ajv.compile(strict);
  cache.set(key, validate);
  return validate;
}

/** 檢查 HTTP 狀態碼、Content-Type、body 符合契約、body.code === HTTP 狀態碼；回傳 body */
export async function expectContract<T = unknown>(
  res: Response,
  method: HttpMethod,
  path: string,
  status: number,
): Promise<T> {
  const where = `${method.toUpperCase()} ${path}`;
  if (res.status !== status) {
    throw new Error(`${where}：HTTP 狀態碼是 ${res.status}，預期 ${status}；body = ${await res.text()}`);
  }
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) {
    throw new Error(`${where}：Content-Type 是「${type}」，預期 application/json`);
  }
  const body = (await res.json()) as T;
  const validate = compileResponse(method, path, status);
  if (!validate(body)) {
    const detail = (validate.errors ?? [])
      .map((e) => `${e.instancePath || '/'} ${e.message} ${JSON.stringify(e.params)}`)
      .join('\n');
    throw new Error(`${where} ${status} 不符合契約：\n${detail}\nbody = ${JSON.stringify(body)}`);
  }
  const code = (body as { code?: unknown }).code;
  if (code !== status) {
    throw new Error(`${where}：body.code 是 ${String(code)}，跟 HTTP 狀態碼 ${status} 不同`);
  }
  return body;
}
