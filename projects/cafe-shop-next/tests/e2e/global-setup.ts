// Playwright 開始前：產生測試圖片（006 T7；檔案都在就不重做）。圖片不 commit（.gitignore 的 /tests/fixtures/images/）。
import { makeTestImages } from '../../scripts/make-test-images';

export default async function globalSetup() {
  await makeTestImages();
}
