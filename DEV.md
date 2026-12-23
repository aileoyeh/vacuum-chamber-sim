# 開發共用說明
瀏覽器內執行的真空腔設計模擬:匯入 STEP → 自動判讀 → 使用者確認/修改 → 薄殼有限元素 → 判定與建議。無建置步驟,純 ES modules。介面為繁體中文(台灣用語)。
- `web/js/geometry.js` extractSkin:真空側壁面、開口、厚度、零件角色;`assembly.js`:布林合併、門蓋剝離、肋材辨識(獨立/一體)、螺栓孔;`remesh.js`:中面殼網格、接管;`fem.js`:OPT/ANDES 膜 + DKT 彎曲、Lanczos 挫曲;`door.js`:開窗孔門板的平板有限元素(係數寫入 opening.win.k);`rules.js`:材料、焊道、蓋板公式、抽氣、判定;`flanges.js` 法蘭庫;`improve.js` 改善方案;`viewer.js` three.js;`app.js` 介面;`worker.js` 背景計算
- 設計狀態 D(app.js defaults):mat、faces[{t}]、ribs[{axis,pos|count,sp,off,h,t,type,faces}]、weld、ports、extra、press、pump{segs}、lim、skip、roles、hide
## 執行與測試
- `npm start`(8080);`node test/verify.mjs`(閉合解,數秒)
- `node test/ui.mjs main|cyl|door|flange|short|phone|pane|reviewdoor|ux`(Playwright,各約 30–100 秒;截圖到 $SHOTS)
- `node test/batch.mjs <STP…>` 批次操作;`node tools/dev/inspect.mjs [--solve] <STP…>` 免瀏覽器看判讀與 FEM
- 頁面測試鉤子 `window.__app`(D、skin、out、view、pre)。機器只有 4 核:每個工作同時最多 1 個重負載程序。單一指令控制在 2 分鐘內。
## 規則
- 頁面受 CSP 限制:只能載入自己的檔案,不能連外。不使用建置工具。新的第三方檔案要附授權。
- 結果要誠實:近似、假設、未涵蓋都要在介面或報告寫明,不得為了通過測試而放寬判定。
