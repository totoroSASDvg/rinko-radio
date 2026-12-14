# 聽浪 Radio

手機與電腦可用的全球網路電台，包含台灣 A-Line 直播，以及只擷取電台音源的錄音功能。

- 國家切換、熱門推薦／全部電台與名稱搜尋，目錄來源為 Radio Browser 官方 API。
- 每頁 60 筆，可持續載入更多及手動更新，沒有只顯示前 60 台的總量限制。HTTPS 音源與已驗證轉接的電台可在站內播放；其餘 HTTP 音源保留官網／外部收聽入口。全部模式包含目錄檢測未通過的電台，並標示狀態。外部收聽無法在本站錄音。
- 台灣清單提供 A-Line 站內直播，可收藏。
- 支援 A-Line AAC 分段錄音及允許瀏覽器讀取的 MP3／AAC 串流。完全不使用麥克風、螢幕擷取或其他 App 的聲音。
- 錄音結束後產生可試聽、下載的音訊檔。分段直播起訖可能有數秒誤差。
- 收藏與自訂電台存在目前瀏覽器。更換網站網域不會自動轉移原有收藏；錄音下載到使用者裝置。

## GitHub Pages

在儲存庫 Settings → Pages，將 Source 設為 GitHub Actions。`main` 分支的 `public/` 由 Pages workflow 發布；所有靜態資源使用相對路徑，可放在專案子目錄。

GitHub Pages 只負責網頁。A-Line 與部分電台的原始直播為 HTTP，需要 HTTPS 音源轉接，無法直接由 GitHub Pages 執行。`public/config.js` 的 `alineProxyBase` 指向轉接站台。

轉接站台必須允許公開存取 `/aline/`，並針對 GitHub Pages 網站來源設定 CORS。不要將登入權杖或任何私人金鑰放進前端程式碼。轉接未開放時，A-Line 的播放與錄音不能使用；一般 HTTPS 全球電台不依賴轉接。

## 自行部署完整版本

```sh
npm run check
npm run build
npx wrangler deploy
```

Cloudflare Worker 使用 `worker/index.js`，只轉接既定 A-Line 及驗證清單內的電台，直播片段限同一來源與電台路徑，不接受任意目標主機。`scripts/build.mjs` 將靜態頁面嵌入 Worker。

## 本機檢查

```sh
npm run check
npm run dev
```

## 第三方程式

`public/hls.light.min.js` 為 hls.js v1.6.15（Apache-2.0）；相關授權見 `THIRD_PARTY_NOTICES.md` 與 `LICENSE-hls.js.txt`。
