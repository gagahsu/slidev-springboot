/**
 * 畫面呼叫店長 API 用的標頭。
 * 中文、全形字、換行放不進 HTTP 標頭，直接放會讓 fetch 在送出前丟 TypeError。
 * 這種密碼一定不對，所以不帶標頭送出，讓 API 照 R1 回它的錯誤訊息。
 */
export function pinHeaders(pin: string): Headers {
  const headers = new Headers()
  try {
    headers.set('x-staff-pin', pin)
  } catch {
    // 不帶標頭
  }
  return headers
}
