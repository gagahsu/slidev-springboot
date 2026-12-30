import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

// 資料庫檔案：專案根目錄的 data/cafe.db，第一次使用時自動建立（plan §3-3）
const file = process.env.CAFE_DB ?? path.join(process.cwd(), 'data', 'cafe.db')

let db: Database.Database | undefined

export function getDb(): Database.Database {
  if (db) return db
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  db = new Database(file)
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      category    TEXT    NOT NULL,
      name        TEXT    NOT NULL,
      description TEXT,
      price       INTEGER NOT NULL,
      available   INTEGER NOT NULL DEFAULT 1,
      sort_order  INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS reservations (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT    NOT NULL,
      phone        TEXT    NOT NULL,
      reserve_date TEXT    NOT NULL,
      reserve_time TEXT    NOT NULL,
      people       INTEGER NOT NULL,
      note         TEXT,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
      status       TEXT    NOT NULL DEFAULT 'BOOKED'
    );
  `)
  upgrade(db)
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number }
  if (n === 0) seed(db)
  return db
}

// v1.1 的舊資料庫檔沒有 status 欄位，補上後舊訂位都是 BOOKED（002 plan）
function upgrade(db: Database.Database) {
  const columns = db.prepare('PRAGMA table_info(reservations)').all() as { name: string }[]
  if (columns.some((c) => c.name === 'status')) return
  db.exec("ALTER TABLE reservations ADD COLUMN status TEXT NOT NULL DEFAULT 'BOOKED'")
}

function seed(db: Database.Database) {
  const insert = db.prepare(
    'INSERT INTO products (category, name, description, price, available, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
  )
  const rows: [string, string, string | null, number, number, number][] = [
    ['咖啡', '美式咖啡', '深焙豆萃取，加熱水', 90, 1, 1],
    ['咖啡', '拿鐵', '濃縮咖啡加上綿密奶泡', 120, 1, 2],
    ['咖啡', '卡布奇諾', '奶泡比拿鐵更厚', 120, 1, 3],
    ['咖啡', '手沖單品', '每週更換產區，請洽店員', 160, 1, 4],
    ['茶飲', '伯爵紅茶', '佛手柑香氣', 100, 1, 1],
    ['茶飲', '蜂蜜檸檬', null, 110, 1, 2],
    ['茶飲', '抹茶拿鐵', '日本宇治抹茶', 140, 1, 3],
    ['甜點', '原味司康', '附奶油與果醬', 85, 1, 1],
    ['甜點', '巴斯克乳酪', '外焦內軟', 150, 1, 2],
    ['甜點', '季節水果塔', '水果缺貨，暫停供應', 160, 0, 3],
    ['輕食', '火腿起司三明治', null, 130, 1, 1],
    ['輕食', '蔬菜貝果', '全素可', 120, 1, 2],
  ]
  db.transaction(() => rows.forEach((r) => insert.run(...r)))()
}
