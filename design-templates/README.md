# 真空腔 3D 設計範本

60 款真空腔與 4 款壓力桶的 STEP 檔與簡圖。真空腔可直接匯入本工具，或拿來當設計起點與測試檔。單位 mm，格式 STEP AP242（副檔名 `.stp`）。

> **初步設計用，不可直接製造。** 尺寸與板厚為假設值。ISO-F 法蘭的外徑、厚度與螺栓孔對照過公開資料；CF、部分 KF 尺寸與實心件上的 KF 螺絲孔位未經型錄核對。銲道、螺絲、螺紋與 O-ring 未畫出，CF 刀口簡化為凹槽；檔案內沒有材質。

| 資料夾 | 內容 | 數量 |
|---|---|---|
| [`01_machined_standard`](#01) | 實心加工、圓柱封頂、自動化、業界常用 | 10 |
| [`02_sheetmetal_ribbed`](#02) | 方形板金加肋的自動化腔體 | 10 |
| [`03_acrylic`](#03) | 壓克力小型真空腔 | 10 |
| [`04_random_test`](#04) | 亂數產生的腔體，軟體測試用 | 30 |
| [`05_pressure_pot`](#05) | 不鏽鋼壓力桶（內壓，非真空腔） | 4 |

## 要用哪個檔案

| 子資料夾 | 用途 |
|---|---|
| `STP`、`STP_weldment`、`STP_solid` | 腔體實體，門與上蓋為獨立零件。**匯入本工具用這個** |
| `STP_plates` | 每片板、肋、法蘭各自獨立，供拆料或抽中面 |
| `STP_fluid` | 內部真空域，開口已封平，供流場與抽氣模擬 |
| `truth` | JSON 幾何標準答案：體積、面積、重心、開口位置與法向 |
| `src` | 參數化原始碼（build123d，以 cadgen 0.8.2 執行） |

60 款真空腔的實體檔都用 `tools/dev/inspect.mjs` 試讀過，均能判讀為腔體；下表「容積」為該判讀結果。厚實加工件會出現薄殼模型僅供參考的提醒。

<a id="01"></a>
## 01 實心加工與業界常用

左為外觀，右為剖面。

| 簡圖 | 型號 | 內部尺寸 | 特徵 | 容積 L |
|---|---|---|---|---|
| <img src="01_machined_standard/images/01_billet_box_300.png" width="420" alt="01_billet_box_300"> | [01_billet_box_300](01_machined_standard/STP/01_billet_box_300.stp) | 220×220×260，壁 40 | 鋁方腔、上蓋、ISO100 ×2 | 12.49 |
| <img src="01_machined_standard/images/02_billet_process_300mm.png" width="420" alt="02_billet_process_300mm"> | [02_billet_process_300mm](01_machined_standard/STP/02_billet_process_300mm.stp) | Ø420×160 | 300 mm 晶圓製程腔、傳片口 336×50、底部 ISO200 | 23.83 |
| <img src="01_machined_standard/images/03_billet_CF100_cube.png" width="420" alt="03_billet_CF100_cube"> | [03_billet_CF100_cube](01_machined_standard/STP/03_billet_CF100_cube.stp) | 180 立方塊 | 六面 CF100 | 2.68 |
| <img src="01_machined_standard/images/04_cylinder_flat_lid_D400.png" width="420" alt="04_cylinder_flat_lid_D400"> | [04_cylinder_flat_lid_D400](01_machined_standard/STP/04_cylinder_flat_lid_D400.stp) | Ø400×500，壁 6 | 圓筒平蓋、ISO160／ISO100 | 65.15 |
| <img src="01_machined_standard/images/05_cylinder_dished_heads_D600.png" width="420" alt="05_cylinder_dished_heads_D600"> | [05_cylinder_dished_heads_D600](01_machined_standard/STP/05_cylinder_dished_heads_D600.stp) | Ø600，直筒 650，壁 6 | 上下橢圓封頭、四支腳 | 245.96 |
| <img src="01_machined_standard/images/06_loadlock_300mm.png" width="420" alt="06_loadlock_300mm"> | [06_loadlock_300mm](01_machined_standard/STP/06_loadlock_300mm.stp) | 350×360×95 | 進出料腔、前後傳片口、升降軸孔 | 13.92 |
| <img src="01_machined_standard/images/07_hex_transfer_module.png" width="420" alt="07_hex_transfer_module"> | [07_hex_transfer_module](01_machined_standard/STP/07_hex_transfer_module.stp) | Ø800×160 | 六角傳送腔、6 個傳片口、機械手臂法蘭 | 88.6 |
| <img src="01_machined_standard/images/08_inline_carrier_chamber.png" width="420" alt="08_inline_carrier_chamber"> | [08_inline_carrier_chamber](01_machined_standard/STP/08_inline_carrier_chamber.stp) | 900×700×250，壁 20 | 連續式載盤腔、通道 640×60、加強肋 | 165.69 |
| <img src="01_machined_standard/images/09_box_front_door_500.png" width="420" alt="09_box_front_door_500"> | [09_box_front_door_500](01_machined_standard/STP/09_box_front_door_500.stp) | 500×500×525，壁 20 | 前開門、鉸鏈、玻璃視窗 | 133.76 |
| <img src="01_machined_standard/images/10_spherical_UHV_D400.png" width="420" alt="10_spherical_UHV_D400"> | [10_spherical_UHV_D400](01_machined_standard/STP/10_spherical_UHV_D400.stp) | 球 Ø400，壁 5 | 超高真空球腔、26 個 CF 口 | 47.82 |

<a id="02"></a>
## 02 方形板金加肋

材質以 SUS304 設計。各面在 1 atm 下的手算應力與撓度見 `02_sheetmetal_ribbed/hand_calc_1atm.csv`（肋以簡支梁估算，未計開孔與銲道）。S06、S10 約 120 MPa，最接近採用的允許值 137 MPa。

左為外觀，右為剖面。

| 簡圖 | 型號 | 內部寬×深×高 | 板厚／肋高×肋厚 | 特徵 | 容積 L |
|---|---|---|---|---|---|
| <img src="02_sheetmetal_ribbed/images/S01_cube400_front_door.png" width="420" alt="S01_cube400_front_door"> | [S01_cube400_front_door](02_sheetmetal_ribbed/STP_weldment/S01_cube400_front_door.stp) | 400×400×400 | 8／50×8 | 小型前開門、視窗 | 65.24 |
| <img src="02_sheetmetal_ribbed/images/S02_cube600_front_door.png" width="420" alt="S02_cube600_front_door"> | [S02_cube600_front_door](02_sheetmetal_ribbed/STP_weldment/S02_cube600_front_door.stp) | 600×600×600 | 10／60×10 | 標準前開門、視窗 | 221.97 |
| <img src="02_sheetmetal_ribbed/images/S03_loadlock_slit336.png" width="420" alt="S03_loadlock_slit336"> | [S03_loadlock_slit336](02_sheetmetal_ribbed/STP_weldment/S03_loadlock_slit336.stp) | 460×460×180 | 8／50×8 | 進出料腔、傳片口 336×50 | 38.81 |
| <img src="02_sheetmetal_ribbed/images/S04_pass_through_double_door.png" width="420" alt="S04_pass_through_double_door"> | [S04_pass_through_double_door](02_sheetmetal_ribbed/STP_weldment/S04_pass_through_double_door.stp) | 600×800×600 | 10／60×10 | 前後雙門 | 291.25 |
| <img src="02_sheetmetal_ribbed/images/S05_inline_process_module.png" width="420" alt="S05_inline_process_module"> | [S05_inline_process_module](02_sheetmetal_ribbed/STP_weldment/S05_inline_process_module.stp) | 1000×800×300 | 12／80×12 | 連續式製程腔、通道 640×60 | 250.77 |
| <img src="02_sheetmetal_ribbed/images/S06_vertical_carrier_inline.png" width="420" alt="S06_vertical_carrier_inline"> | [S06_vertical_carrier_inline](02_sheetmetal_ribbed/STP_weldment/S06_vertical_carrier_inline.stp) | 1200×300×1200 | 12／100×12 | 直立載盤、通道 60×1050 | 442.78 |
| <img src="02_sheetmetal_ribbed/images/S07_long_buffer_2000.png" width="420" alt="S07_long_buffer_2000"> | [S07_long_buffer_2000](02_sheetmetal_ribbed/STP_weldment/S07_long_buffer_2000.stp) | 2000×700×300 | 12／80×12 | 長型緩衝腔、側邊 16 個 KF40 | 432.37 |
| <img src="02_sheetmetal_ribbed/images/S08_cassette_elevator.png" width="420" alt="S08_cassette_elevator"> | [S08_cassette_elevator](02_sheetmetal_ribbed/STP_weldment/S08_cassette_elevator.stp) | 500×500×900 | 10／60×10 | 晶圓盒升降腔、兩層傳片口 | 228.13 |
| <img src="02_sheetmetal_ribbed/images/S09_vacuum_oven_shelf_800.png" width="420" alt="S09_vacuum_oven_shelf_800"> | [S09_vacuum_oven_shelf_800](02_sheetmetal_ribbed/STP_weldment/S09_vacuum_oven_shelf_800.stp) | 800×800×800 | 12／80×12 | 真空烤箱／脫泡、層架導軌 | 517.61 |
| <img src="02_sheetmetal_ribbed/images/S10_square_transfer_4side.png" width="420" alt="S10_square_transfer_4side"> | [S10_square_transfer_4side](02_sheetmetal_ribbed/STP_weldment/S10_square_transfer_4side.stp) | 900×900×280 | 12／80×12 | 四面傳片口、機械手臂法蘭 | 230.26 |

<a id="03"></a>
## 03 壓克力小型腔

只能抽真空，不可加壓；需加防護罩並避免接觸酒精、丙酮。手算見 `03_acrylic/hand_calc.csv`（允許應力採 7 MPa、短期剛性 3000 MPa，未計潛變）。

左為外觀，右為剖面。

| 簡圖 | 型號 | 內部尺寸 | 壓克力厚 | 特徵 | 容積 L |
|---|---|---|---|---|---|
| <img src="03_acrylic/images/A01_cube150_top_lid.png" width="420" alt="A01_cube150_top_lid"> | [A01_cube150_top_lid](03_acrylic/STP_solid/A01_cube150_top_lid.stp) | 150×150×150 | 12 | 上掀蓋 | 3.38 |
| <img src="03_acrylic/images/A02_cube200_front_door.png" width="420" alt="A02_cube200_front_door"> | [A02_cube200_front_door](03_acrylic/STP_solid/A02_cube200_front_door.stp) | 200×200×200 | 15 | 前開門 | 8 |
| <img src="03_acrylic/images/A03_cube300_front_door.png" width="420" alt="A03_cube300_front_door"> | [A03_cube300_front_door](03_acrylic/STP_solid/A03_cube300_front_door.stp) | 300×300×300 | 20 | 前開門 | 27 |
| <img src="03_acrylic/images/A04_flat300_degas_tray.png" width="420" alt="A04_flat300_degas_tray"> | [A04_flat300_degas_tray](03_acrylic/STP_solid/A04_flat300_degas_tray.stp) | 300×300×100 | 20 | 扁型脫泡盤 | 9 |
| <img src="03_acrylic/images/A05_long400_alu_ends.png" width="420" alt="A05_long400_alu_ends"> | [A05_long400_alu_ends](03_acrylic/STP_solid/A05_long400_alu_ends.stp) | 400×200×150 | 20 | 兩端鋁板 KF25／KF40 | 12.08 |
| <img src="03_acrylic/images/A06_cylinder_D130_jar.png" width="420" alt="A06_cylinder_D130_jar"> | [A06_cylinder_D130_jar](03_acrylic/STP_solid/A06_cylinder_D130_jar.stp) | Ø130×200 | 10 | 圓筒、鋁底座 | 2.67 |
| <img src="03_acrylic/images/A07_cylinder_D200_jar.png" width="420" alt="A07_cylinder_D200_jar"> | [A07_cylinder_D200_jar](03_acrylic/STP_solid/A07_cylinder_D200_jar.stp) | Ø200×250 | 10 | 圓筒、鋁底座 | 7.86 |
| <img src="03_acrylic/images/A08_cylinder_D180_tie_rod.png" width="420" alt="A08_cylinder_D180_tie_rod"> | [A08_cylinder_D180_tie_rod](03_acrylic/STP_solid/A08_cylinder_D180_tie_rod.stp) | Ø180×350 | 10 | 上下鋁板、四支拉桿 | 8.95 |
| <img src="03_acrylic/images/A09_dome_D250_bell.png" width="420" alt="A09_dome_D250_bell"> | [A09_dome_D250_bell](03_acrylic/STP_solid/A09_dome_D250_bell.stp) | Ø250 半球罩 | 10 | 透明鐘罩、鋁底座 | 5.06 |
| <img src="03_acrylic/images/A10_inline_pass_through.png" width="420" alt="A10_inline_pass_through"> | [A10_inline_pass_through](03_acrylic/STP_solid/A10_inline_pass_through.stp) | 250×200×100 | 20 | 自動化直通式、兩端開口 160×30 | 5 |

<a id="04"></a>
## 04 亂數測試腔

四種類型輪流產生，同一種子可重現。參數、開口數與面數見 `04_random_test/index.csv`。這組是軟體測試用，不是設計建議。

| | | |
|---|---|---|
| [<img src="04_random_test/images/R001_ribbed.png" width="260" alt="R001_ribbed">](04_random_test/STP_solid/R001_ribbed.stp) | [<img src="04_random_test/images/R002_billet.png" width="260" alt="R002_billet">](04_random_test/STP_solid/R002_billet.stp) | [<img src="04_random_test/images/R003_cylinder.png" width="260" alt="R003_cylinder">](04_random_test/STP_solid/R003_cylinder.stp) |
| [<img src="04_random_test/images/R004_sphere.png" width="260" alt="R004_sphere">](04_random_test/STP_solid/R004_sphere.stp) | [<img src="04_random_test/images/R005_ribbed.png" width="260" alt="R005_ribbed">](04_random_test/STP_solid/R005_ribbed.stp) | [<img src="04_random_test/images/R006_billet.png" width="260" alt="R006_billet">](04_random_test/STP_solid/R006_billet.stp) |
| [<img src="04_random_test/images/R007_cylinder.png" width="260" alt="R007_cylinder">](04_random_test/STP_solid/R007_cylinder.stp) | [<img src="04_random_test/images/R008_sphere.png" width="260" alt="R008_sphere">](04_random_test/STP_solid/R008_sphere.stp) | [<img src="04_random_test/images/R009_ribbed.png" width="260" alt="R009_ribbed">](04_random_test/STP_solid/R009_ribbed.stp) |
| [<img src="04_random_test/images/R010_billet.png" width="260" alt="R010_billet">](04_random_test/STP_solid/R010_billet.stp) | [<img src="04_random_test/images/R011_cylinder.png" width="260" alt="R011_cylinder">](04_random_test/STP_solid/R011_cylinder.stp) | [<img src="04_random_test/images/R012_sphere.png" width="260" alt="R012_sphere">](04_random_test/STP_solid/R012_sphere.stp) |
| [<img src="04_random_test/images/R013_ribbed.png" width="260" alt="R013_ribbed">](04_random_test/STP_solid/R013_ribbed.stp) | [<img src="04_random_test/images/R014_billet.png" width="260" alt="R014_billet">](04_random_test/STP_solid/R014_billet.stp) | [<img src="04_random_test/images/R015_cylinder.png" width="260" alt="R015_cylinder">](04_random_test/STP_solid/R015_cylinder.stp) |
| [<img src="04_random_test/images/R016_sphere.png" width="260" alt="R016_sphere">](04_random_test/STP_solid/R016_sphere.stp) | [<img src="04_random_test/images/R017_ribbed.png" width="260" alt="R017_ribbed">](04_random_test/STP_solid/R017_ribbed.stp) | [<img src="04_random_test/images/R018_billet.png" width="260" alt="R018_billet">](04_random_test/STP_solid/R018_billet.stp) |
| [<img src="04_random_test/images/R019_cylinder.png" width="260" alt="R019_cylinder">](04_random_test/STP_solid/R019_cylinder.stp) | [<img src="04_random_test/images/R020_sphere.png" width="260" alt="R020_sphere">](04_random_test/STP_solid/R020_sphere.stp) | [<img src="04_random_test/images/R021_ribbed.png" width="260" alt="R021_ribbed">](04_random_test/STP_solid/R021_ribbed.stp) |
| [<img src="04_random_test/images/R022_billet.png" width="260" alt="R022_billet">](04_random_test/STP_solid/R022_billet.stp) | [<img src="04_random_test/images/R023_cylinder.png" width="260" alt="R023_cylinder">](04_random_test/STP_solid/R023_cylinder.stp) | [<img src="04_random_test/images/R024_sphere.png" width="260" alt="R024_sphere">](04_random_test/STP_solid/R024_sphere.stp) |
| [<img src="04_random_test/images/R025_ribbed.png" width="260" alt="R025_ribbed">](04_random_test/STP_solid/R025_ribbed.stp) | [<img src="04_random_test/images/R026_billet.png" width="260" alt="R026_billet">](04_random_test/STP_solid/R026_billet.stp) | [<img src="04_random_test/images/R027_cylinder.png" width="260" alt="R027_cylinder">](04_random_test/STP_solid/R027_cylinder.stp) |
| [<img src="04_random_test/images/R028_sphere.png" width="260" alt="R028_sphere">](04_random_test/STP_solid/R028_sphere.stp) | [<img src="04_random_test/images/R029_ribbed.png" width="260" alt="R029_ribbed">](04_random_test/STP_solid/R029_ribbed.stp) | [<img src="04_random_test/images/R030_billet.png" width="260" alt="R030_billet">](04_random_test/STP_solid/R030_billet.stp) |

產生更多（在 `04_random_test/src` 執行）：

```
cadgen +0.8.2 run random_gen.py --seed 7 --start 1 --count 100
```

產生後在 `04_random_test` 執行 `python src/verify_gmsh.py <名稱>`（需 `pip install gmsh`）確認 STEP 讀回無誤。

<a id="05"></a>
## 05 壓力桶

材質以 SUS304、工作壓力 0.6 MPa（表壓）設計。每個桶蓋有進氣、壓力錶、安全閥與出料口（附吸料管）。左為外觀，右為剖面。

> **承受內壓，本工具依外壓（抽真空）計算，結果不適用於壓力桶。** 只估算過基本壁厚與螺栓受力（見 `05_pressure_pot/hand_calc.csv`），未計開孔補強、銲道、法蘭彎曲與疲勞。實際製作須由合格廠商設計、耐壓測試並裝安全閥，並確認是否屬於法規列管的壓力容器。

| 簡圖 | 型號 | 內徑×直筒高 | 桶身厚 | 桶蓋與螺栓 | 特徵 | 容積 L |
|---|---|---|---|---|---|---|
| <img src="05_pressure_pot/images/P01_pressure_pot_2L.png" width="420" alt="P01_pressure_pot_2L"> | [P01_pressure_pot_2L](05_pressure_pot/STP_solid/P01_pressure_pot_2L.stp) | Ø120×170 | 4 | 平蓋 15，6×M8 | 平底 | 1.9 |
| <img src="05_pressure_pot/images/P02_pressure_pot_10L.png" width="420" alt="P02_pressure_pot_10L"> | [P02_pressure_pot_10L](05_pressure_pot/STP_solid/P02_pressure_pot_10L.stp) | Ø220×230 | 4 | 平蓋 20，8×M10 | 橢圓底 | 10.1 |
| <img src="05_pressure_pot/images/P03_pressure_pot_20L_mixer.png" width="420" alt="P03_pressure_pot_20L_mixer"> | [P03_pressure_pot_20L_mixer](05_pressure_pot/STP_solid/P03_pressure_pot_20L_mixer.stp) | Ø280×270 | 4 | 平蓋 25，8×M12 | 橢圓底、攪拌軸 | 19.4 |
| <img src="05_pressure_pot/images/P04_pressure_pot_40L_legs.png" width="420" alt="P04_pressure_pot_40L_legs"> | [P04_pressure_pot_40L_legs](05_pressure_pot/STP_solid/P04_pressure_pot_40L_legs.stp) | Ø350×340 | 5 | 橢圓蓋，12×M12 | 攪拌軸、三支腳、底部排料 | 43.8 |

P02、P03 為圓底且無腳座，需另配支架。原始碼在 `03_acrylic/src/small.py`（`p01`–`p04`）。
