# 真空腔設計模擬

在瀏覽器裡設計與分析真空腔:匯入 STEP 或直接輸入尺寸建立壓克力腔,計算應力、變形、挫曲、焊道/膠合強度與抽氣時間。

- 自動判讀腔壁、門、視窗、法蘭、肋材;判讀有疑問時不會顯示「設計通過」
- 標準真空法蘭(KF、ISO-K/F、CF、JIS)、改善方案試算、方案比較、報告
- 金屬與壓克力/PC 腔體;壓力單位 Pa、Torr、mbar 與表壓換算

**線上使用:** https://aileoyeh.github.io/vacuum-chamber-sim/ (檔案只在你的瀏覽器內計算,不會上傳)  
**離線版:** https://aileoyeh.github.io/vacuum-chamber-sim/offline.html ,另存到電腦後雙擊即可使用

> **初步設計用。** 材料、焊道與膠合容許值含假設值,尚未與實際量測比對。製造前請由合格技師依適用法規複核。

第三方元件:three.js(MIT)、manifold(Apache-2.0)、occt-import-js 與 Open CASCADE(LGPL-2.1),授權文字見 `web/vendor/`。

瀏覽器內執行的真空腔結構與抽氣分析工具。STEP 檔只在本機計算,不會上傳。

**設計範本:** [design-templates](design-templates/README.md) 有 60 款真空腔 STEP 檔與簡圖,可直接匯入;另有 4 款壓力桶(內壓,不適用本工具計算)

## 執行
`npm start` 後開啟 http://localhost:8080 (需以網頁伺服器開啟,不能直接雙擊 index.html)

離線單檔版:`node tools/offline.mjs` 產生 `dist/真空腔設計模擬_離線版.html`,雙擊即可使用(測試:`OFFLINE=<檔案> node test/ui.mjs main`)

## 複核與匯出
- 壓克力腔可在「模型」頁匯出 STEP(AP214,解析曲面,每片板為獨立零件):`web/js/step.js`
- 實體元素複核(厚板、壓克力腔):`node tools/solid/check.mjs [--mat a6061] [--h 12] [--nozzle] <STP|box300|cyl300|box400>`,需要 python3、gmsh、numpy、scipy、CalculiX(ccx)。結果見 `bench/accuracy/SOLID.md`

## 結構
| 檔案 | 內容 |
|---|---|
| `web/js/geometry.js` | 由 STEP 抽出真空側壁面、偵測開口、量測板厚 |
| `web/js/assembly.js` | 多零件組合件:布林合併(manifold)、剝離門蓋與視窗、外肋轉肋材、接管零件配對 |
| `web/js/remesh.js` | 三角網格重劃、肋材與新抽氣口切割、焊道線辨識 |
| `web/js/fem.js` | 殼元素(OPT 膜 + DKT 彎曲)、多波前 Cholesky、線性挫曲 |
| `web/js/door.js` | 開窗孔門板的平板有限元素,換算成與板厚無關的應力/變形係數 |
| `web/js/rules.js` | 材料庫、焊道/蓋板公式、抽氣曲線、判定準則(修改標準從這裡) |
| `web/js/flanges.js` | 標準法蘭尺寸(KF/ISO-K/ISO-F/CF/JIS)、規格連結、應用情境;第 10 欄是待核對的欄位 |
| `web/js/viewer.js`、`app.js` | 3D 檢視與介面 |
| `tools/make_samples.py` | 產生範例 STEP(需 build123d) |

## 測試
`npm test`:求解器與閉合解比對。`node test/ui.mjs main|cyl|door|flange|short|phone|pane|reviewdoor`(或 `STEP=檔案 … review` 用自己的檔案走判讀流程):瀏覽器流程測試(需 Playwright)。

`node test/batch.mjs <STP 檔…>`:批次匯入、補法蘭與封板、忽略項目、完成分析。

## 分析假設
- 組合件的零件之間視為全滲透焊接;門蓋用簡支平板公式;門上有視窗孔時改用平板有限元素(密封線簡支、孔邊承受視窗反力),銳角孔以半個門板厚的圓角計,腔體模型內的門仍以實心板表示;外罩、腳座、吊環不計入強度。
- 線彈性、小變形;壁面以中面殼元素表示,每個面一個厚度。
- 在工具內新增的接管以管壁殼元素建模並真正開孔(未含補強環)。
- 法蘭與螺栓不進有限元素模型;開口以蓋板封閉,蓋板另用簡支平板公式檢查。
- STEP 內另有接管零件的開口,腔體模型中以封板補平;其環焊以管端公式估算(外壓推力 + 腔壁彎曲與膜變形造成的管根彎矩與剪力,後者屬二次應力、折半計),不含管路重量與螺栓力。
- 不含自重、熱應力、螺栓預力、焊接殘留應力與製造真圓度誤差。挫曲為理想形狀的線性值。
- 材料與出氣率為常用參考值,請以材質證明與實測值取代。

範例 STEP 以 `.txt` 副檔名存放在 `web/samples/`(部分網站主機不提供 `.step`),內容就是 STEP,改名即可用 CAD 開啟。

## 已知限制(2026-12 第二輪)
- 間斷焊未填每段焊長時,焊道受力取 50 mm 長度平均,屬本工具假設;填入後改以一個節距平均。
- 環肋是否在轉角相接由 STEP 判斷(肋材頁可改),不計端部倒角。
- 圓弧形門、作為壁面的螺栓蓋仍視為固定;水套水壓、單側破真空的隔板未支援。
- 題庫第 2 題的判定與標準答案不同:肋在轉角未相接,應力在容許值邊緣。

## 壓克力／PC 腔體
- `web/js/make.js` 依尺寸直接產生方形、圓筒腔;三個常用款與建議板厚。塑膠的容許應力、潛變折減(0.5)、膠合效率(0.7/0.5)為初步設計假設值。
- 實體元素對照:`bench/accuracy/ref_acrylic.py`。圓筒底部接合應力比實體低約 9%。
