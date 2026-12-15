// 種子資料：`npx prisma db seed`。可以重跑（用 email / 分類名稱 / 商品名稱 / SKU 對應，已存在就更新）。
// - ADMIN 只在這裡建立（001 §1）。帳密從環境變數讀，不寫在程式裡（constitution §4）。
// - 不放訂單與付款；整合測試用自己的資料，不依賴這裡的 id。
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, ProductStatus, Role } from '../lib/generated/prisma/client';
import { isProductionEnv, seedAdminPassword, seedDemoUser } from './seed-password';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('請在 .env 設定 DATABASE_URL');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

type SeedVariant = { sku: string; name: string; price: number; stock: number };
type SeedProduct = {
  category: string;
  name: string;
  description: string;
  status?: ProductStatus;
  variants: SeedVariant[];
};

const categories = ['咖啡豆', '濾掛包', '器材'];

// 涵蓋驗收要用的情境：
// 「耶加」關鍵字（002 AC-02）、450 元規格（003 AC-01、004 AC-02）、庫存 3（003 AC-04）、
// 庫存 0 的規格與整個售完的商品、下架商品（002 AC-06、003 AC-05）、超過 12 個上架商品（分頁）、
// 價格從 120 到 1,280（價格排序、滿千免運）。
const products: SeedProduct[] = [
  {
    category: '咖啡豆',
    name: '衣索比亞 耶加雪菲',
    description: '柑橘、茉莉花香，明亮的酸質。',
    variants: [
      { sku: 'BEAN-YIRG-HALF', name: '半磅 / 淺焙', price: 450, stock: 30 },
      { sku: 'BEAN-YIRG-ONE', name: '一磅 / 淺焙', price: 820, stock: 15 },
    ],
  },
  {
    category: '咖啡豆',
    name: '衣索比亞 西達摩',
    description: '莓果、紅茶感，尾韻甜。',
    variants: [
      { sku: 'BEAN-SIDA-HALF', name: '半磅 / 淺焙', price: 420, stock: 20 },
      { sku: 'BEAN-SIDA-ONE', name: '一磅 / 淺焙', price: 780, stock: 10 },
    ],
  },
  {
    category: '咖啡豆',
    name: '肯亞 AA',
    description: '黑醋栗、番茄般的明亮酸味。',
    variants: [
      { sku: 'BEAN-KENYA-HALF', name: '半磅 / 中淺焙', price: 520, stock: 3 },
      { sku: 'BEAN-KENYA-ONE', name: '一磅 / 中淺焙', price: 960, stock: 0 },
    ],
  },
  {
    category: '咖啡豆',
    name: '哥倫比亞 慧蘭',
    description: '焦糖、堅果，平衡好入口。',
    variants: [
      { sku: 'BEAN-HUILA-HALF', name: '半磅 / 中焙', price: 380, stock: 25 },
      { sku: 'BEAN-HUILA-ONE', name: '一磅 / 中焙', price: 700, stock: 12 },
    ],
  },
  {
    category: '咖啡豆',
    name: '瓜地馬拉 安提瓜',
    description: '可可、煙燻感，醇厚。',
    variants: [
      { sku: 'BEAN-ANTI-HALF', name: '半磅 / 中焙', price: 400, stock: 18 },
      { sku: 'BEAN-ANTI-ONE', name: '一磅 / 中焙', price: 740, stock: 8 },
    ],
  },
  {
    category: '咖啡豆',
    name: '巴西 喜拉朵',
    description: '花生、黑糖，適合做義式。',
    variants: [
      { sku: 'BEAN-CERR-HALF', name: '半磅 / 中深焙', price: 333, stock: 40 },
      { sku: 'BEAN-CERR-ONE', name: '一磅 / 中深焙', price: 600, stock: 20 },
    ],
  },
  {
    category: '咖啡豆',
    name: '印尼 黃金曼特寧',
    description: '草本、黑巧克力，厚實低酸。',
    variants: [
      { sku: 'BEAN-MAND-HALF', name: '半磅 / 深焙', price: 460, stock: 0 },
      { sku: 'BEAN-MAND-ONE', name: '一磅 / 深焙', price: 860, stock: 0 },
    ],
  },
  {
    category: '咖啡豆',
    name: '巴拿馬 藝伎',
    description: '佛手柑、蜂蜜，限量。',
    variants: [{ sku: 'BEAN-GEISHA-QTR', name: '1/4 磅 / 淺焙', price: 1200, stock: 5 }],
  },
  {
    category: '咖啡豆',
    name: '季節配方 冬季限定',
    description: '已經過季，下架中。',
    status: ProductStatus.OFF_SHELF,
    variants: [{ sku: 'BEAN-WINTER-HALF', name: '半磅 / 中焙', price: 360, stock: 10 }],
  },
  {
    category: '濾掛包',
    name: '耶加雪菲 濾掛',
    description: '每包 10 g，熱水沖了就能喝。',
    variants: [
      { sku: 'DRIP-YIRG-10', name: '10 入', price: 300, stock: 50 },
      { sku: 'DRIP-YIRG-20', name: '20 入', price: 560, stock: 30 },
    ],
  },
  {
    category: '濾掛包',
    name: '招牌綜合 濾掛',
    description: '店裡最受歡迎的配方。',
    variants: [{ sku: 'DRIP-HOUSE-10', name: '10 入', price: 250, stock: 60 }],
  },
  {
    category: '濾掛包',
    name: '深焙 濾掛',
    description: '苦甜、厚實，加奶也好喝。',
    variants: [{ sku: 'DRIP-DARK-10', name: '10 入', price: 260, stock: 40 }],
  },
  {
    category: '器材',
    name: 'V60 手沖濾杯',
    description: '錐形單孔，入門首選。',
    variants: [
      { sku: 'GEAR-V60-CER', name: '陶瓷 / 白', price: 550, stock: 10 },
      { sku: 'GEAR-V60-RES', name: '樹脂 / 透明', price: 200, stock: 25 },
    ],
  },
  {
    category: '器材',
    name: '細口手沖壺 600 ml',
    description: '不鏽鋼，水流穩定。',
    variants: [{ sku: 'GEAR-KETTLE-600', name: '600 ml / 霧銀', price: 1280, stock: 6 }],
  },
  {
    category: '器材',
    name: '手沖電子秤',
    description: '0.1 g 精度，附計時。',
    variants: [{ sku: 'GEAR-SCALE-STD', name: '標準款', price: 890, stock: 8 }],
  },
  {
    category: '器材',
    name: '錐形濾紙 100 張',
    description: '適用 V60 等錐形濾杯。',
    variants: [{ sku: 'GEAR-FILTER-100', name: '02 號 / 100 張', price: 120, stock: 100 }],
  },
];

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`請在 .env 設定 ${name}`);
  return value;
}

async function upsertUser(email: string, password: string, name: string, role: Role) {
  const normalized = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email: normalized },
    update: { passwordHash, name, role },
    create: { email: normalized, passwordHash, name, role },
  });
  console.log(`  ${role} ${normalized}`);
}

async function seedUsers() {
  console.log('會員：');
  await upsertUser(requireEnv('SEED_ADMIN_EMAIL'), seedAdminPassword(process.env), '林店長', Role.ADMIN);

  const demo = seedDemoUser(process.env);
  if (demo) {
    await upsertUser(demo.email, demo.password, '示範會員', Role.USER);
  } else if (isProductionEnv(process.env)) {
    console.log('  （正式環境不建立示範會員）');
  } else {
    console.log('  （沒有設定 SEED_USER_EMAIL / SEED_USER_PASSWORD，略過示範會員）');
  }
}

async function seedCatalog() {
  const categoryIds = new Map<string, number>();
  for (const [i, name] of categories.entries()) {
    const c = await prisma.category.upsert({
      where: { name },
      update: { sortOrder: i + 1 },
      create: { name, sortOrder: i + 1 },
    });
    categoryIds.set(name, c.id);
  }

  for (const [i, p] of products.entries()) {
    const categoryId = categoryIds.get(p.category);
    if (!categoryId) throw new Error(`找不到分類 ${p.category}`);
    const data = {
      categoryId,
      name: p.name,
      description: p.description,
      imageUrl: null,
      status: p.status ?? ProductStatus.ON_SALE,
      sortOrder: (i + 1) * 10,
      minPrice: Math.min(...p.variants.map((v) => v.price)), // 002 R4
    };

    await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({ where: { name: p.name } });
      const product = existing
        ? await tx.product.update({ where: { id: existing.id }, data })
        : await tx.product.create({ data });

      for (const [j, v] of p.variants.entries()) {
        const variant = { name: v.name, price: v.price, stock: v.stock, sortOrder: j + 1, deletedAt: null };
        await tx.productVariant.upsert({
          where: { sku: v.sku },
          update: { ...variant, productId: product.id },
          create: { ...variant, sku: v.sku, productId: product.id },
        });
      }
    });
  }
  console.log(`分類 ${categories.length} 個、商品 ${products.length} 個（其中 1 個下架）`);
}

async function main() {
  await seedUsers();
  await seedCatalog();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
