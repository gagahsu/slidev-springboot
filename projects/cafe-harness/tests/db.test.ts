import { afterEach, describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cafe-db-'))

afterEach(() => {
  vi.unstubAllEnvs()
  fs.rmSync(dir, { recursive: true, force: true })
})

// db.ts 在載入時讀 CAFE_DB，所以要重新載入模組（等於重新啟動）
async function start(file: string) {
  vi.stubEnv('CAFE_DB', file)
  vi.resetModules()
  const { getDb } = await import('@/lib/db')
  return getDb()
}

describe('資料庫升級（002）', () => {
  it('AC-213 v1.1 的舊資料庫檔啟動不會壞，舊訂位都是 BOOKED', async () => {
    const file = path.join(dir, 'old.db')
    const old = new Database(file)
    old.exec(`
      CREATE TABLE reservations (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        name         TEXT    NOT NULL,
        phone        TEXT    NOT NULL,
        reserve_date TEXT    NOT NULL,
        reserve_time TEXT    NOT NULL,
        people       INTEGER NOT NULL,
        note         TEXT,
        created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO reservations (name, phone, reserve_date, reserve_time, people)
      VALUES ('王小明', '0912345678', '2026-12-20', '18:30', 4),
             ('陳小華', '0987654321', '2026-12-20', '10:00', 2);
    `)
    old.close()

    const query = 'SELECT name, status FROM reservations ORDER BY id'
    const expected = [
      { name: '王小明', status: 'BOOKED' },
      { name: '陳小華', status: 'BOOKED' },
    ]
    const first = await start(file)
    expect(first.prepare(query).all()).toEqual(expected)
    first.close()

    // 升級過的檔案再啟動一次也不會壞
    const second = await start(file)
    expect(second.prepare(query).all()).toEqual(expected)
    second.close()
  })
})
