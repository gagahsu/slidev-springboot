// 005 T13 開發用模擬付款通知（規格 R14、AC-21；plan §5.2 方式 A）。不是 API、不會部署。
// 用 .env 的綠界測試商店金鑰簽一筆付款通知，POST 到「本機」的 notify，印出回應。
//
//   npm run ecpay:notify -- CS2612151430001234              成功（RtnCode=1）
//   npm run ecpay:notify -- CS2612151430001234 --fail       失敗（RtnCode=10100248）
//   npm run ecpay:notify -- CS2612151430001234 --pending    10300066（維持 PENDING，R3a）
//   npm run ecpay:notify -- CS2612151430001234 --simulate   模擬付款（SimulatePaid=1）
//   npm run ecpay:notify -- CS2612151430001234 --amount 1   金額不符
//   npm run ecpay:notify -- CS2612151430001234 --bad-mac    檢查碼錯
//   --url http://127.0.0.1:3000                             換目標（只能是 localhost／127.0.0.1）
//
// 目標不是本機、或 ECPAY_MERCHANT_ID 不是測試商店 3002607 → 拒絕執行，不送出（checkNotifyTarget）。
// 不印 HashKey／HashIV／CheckMacValue（security-checklist S12）。
// 目標回 3xx 不跟著轉：印出狀態碼和 Location、exit 1（T22）。
import 'dotenv/config';
import { parseArgs } from 'node:util';
import { randomInt } from 'node:crypto';
import { computeCheckMacValue, type EcpayParams } from '../lib/ecpay/checkmac';
import { getEcpayConfig } from '../lib/ecpay/config';
import { toTaipeiLocalIso } from '../lib/orders/time';
import { checkNotifyTarget } from './ecpay-notify-target';

const DEFAULT_BASE_URL = 'http://localhost:3000';
const NOTIFY_PATH = '/api/payments/ecpay/notify';

const USAGE =
  '用法：npm run ecpay:notify -- <MerchantTradeNo> [--fail | --pending | --simulate] [--amount N] [--bad-mac] [--url http://localhost:3000]';

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Date → 綠界的時間格式 `yyyy/MM/dd HH:mm:ss`（台北時間） */
function toEcpayDate(d: Date): string {
  return toTaipeiLocalIso(d).replace('T', ' ').replaceAll('-', '/');
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      fail: { type: 'boolean', default: false },
      pending: { type: 'boolean', default: false },
      simulate: { type: 'boolean', default: false },
      amount: { type: 'string' },
      'bad-mac': { type: 'boolean', default: false },
      url: { type: 'string', default: DEFAULT_BASE_URL },
    },
  });

  const merchantTradeNo = positionals[0];
  if (positionals.length !== 1 || !merchantTradeNo) fail(USAGE);
  if ([values.fail, values.pending, values.simulate].filter(Boolean).length > 1) {
    fail('--fail、--pending、--simulate 只能選一個');
  }
  let amountOverride: number | undefined;
  if (values.amount !== undefined) {
    if (!/^\d+$/.test(values.amount)) fail('--amount 要是非負整數');
    amountOverride = Number(values.amount);
  }

  // R14 / AC-21：先檢查目標，不通過就不碰資料庫、不送出
  const target = new URL(NOTIFY_PATH, values.url).toString();
  const check = checkNotifyTarget(values.url, process.env.ECPAY_MERCHANT_ID);
  if (!check.ok) fail(`拒絕執行：${check.reason}`);

  const config = getEcpayConfig();

  // 讀這筆付款的金額（動態 import：上面的檢查沒過就不連資料庫）
  const { prisma } = await import('../lib/db');
  let amount: number;
  try {
    const payment = await prisma.payment.findUnique({
      where: { merchantTradeNo },
      select: { amount: true, status: true },
    });
    if (!payment) fail(`找不到付款編號 ${merchantTradeNo}（要先在網站按「前往付款」）`);
    console.log(`付款 ${merchantTradeNo}：金額 ${payment.amount}、目前狀態 ${payment.status}`);
    amount = payment.amount;
  } finally {
    await prisma.$disconnect();
  }

  const now = new Date();
  const [rtnCode, rtnMsg] = values.fail
    ? ['10100248', '模擬：授權失敗']
    : values.pending
      ? ['10300066', '模擬：交易付款結果待確認中']
      : ['1', '交易成功'];
  const fields: EcpayParams = {
    MerchantID: config.merchantId,
    MerchantTradeNo: merchantTradeNo,
    StoreID: '',
    RtnCode: rtnCode,
    RtnMsg: rtnMsg,
    TradeNo: `${now.getTime()}`.slice(-10) + String(randomInt(0, 1_000_000)).padStart(6, '0'),
    TradeAmt: String(amountOverride ?? amount),
    PaymentDate: toEcpayDate(now),
    PaymentType: 'Credit_CreditCard',
    PaymentTypeChargeFee: '0',
    TradeDate: toEcpayDate(now),
    PlatformID: '',
    SimulatePaid: values.simulate ? '1' : '0',
    CustomField1: '',
    CustomField2: '',
    CustomField3: '',
    CustomField4: '',
  };
  const mac = computeCheckMacValue(fields, config.hashKey, config.hashIV);
  // --bad-mac：換掉最後一個字元，長度和格式不變
  fields.CheckMacValue = values['bad-mac'] ? mac.slice(0, -1) + (mac.endsWith('0') ? '1' : '0') : mac;

  const sent = { ...fields, CheckMacValue: '（不印）' };
  console.log(`POST ${target}`);
  console.log(sent);

  // 不跟著轉址（T22，T15-F6）：本機的埠如果是別的程式、而且轉到外部，簽好的通知不能被送出去
  const res = await fetch(target, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
    redirect: 'manual',
  });
  if (res.status >= 300 && res.status < 400) {
    fail(`目標回了轉址 HTTP ${res.status}（Location：${res.headers.get('location') ?? '沒有'}），沒有跟著轉、通知沒有送到別的地方。確認本機的 dev server 有開在這個埠`);
  }
  console.log(`回應：HTTP ${res.status} ${JSON.stringify(await res.text())}`);
}

main().catch((e: unknown) => {
  // fetch 失敗多半是 dev server 沒開
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
