// 標準真空法蘭資料庫。尺寸 mm。id/tube/tw = 接管內徑/外徑/壁厚(供配對與建模)
// q:尚未由公開型錄交叉核對的欄位(介面會標示「待核對」)。來源見 FAMILIES[].links
const L=(n,u)=>({n,u}),LEY=L('Leybold 法蘭型錄 PDF','https://www.leybold.com/content/dam/brands/leybold/downloads/catalogue-chapters-pdf/080_EN_Flange_Fittings.pdf'),KJL='https://www.lesker.com/newweb/flanges/';
export const FAMILIES={
  KF:{name:'ISO-KF 快拆',std:'ISO 2861',seal:'O-ring + 中心環',join:'卡箍',tmax:150,pmin:1e-6,use:'小口徑、常拆裝：前級管、真空計、破真空閥',links:[LEY,L('Lesker KF 焊接法蘭',KJL+'flanges_kf_weld.cfm?pgid=weld2'),L('Lesker KF 公制規格',KJL+'flanges_kf_bored.cfm?pgid=metric'),L('INFICON ISO-KF',"https://www.inficon.com/en/products/vacuum-components/flange-with-tube-medium-stainless-steel-304-iso-kf")]},
  K:{name:'ISO-K 夾爪式',std:'ISO 1609',seal:'O-ring + 中心環',join:'雙爪夾',tmax:150,pmin:1e-6,use:'中大口徑、方位可任意旋轉：泵浦、閥件',links:[L('Lesker ISO 尺寸表',KJL+'flanges_technicalnotes_iso_1.cfm'),LEY,L('ISO 1609 標準','https://www.iso.org/standard/79408.html')]},
  F:{name:'ISO-F 螺栓式',std:'ISO 1609',seal:'O-ring + 中心環',join:'螺栓',tmax:150,pmin:1e-6,use:'中大口徑、需承重：渦輪泵、閘閥',links:[LEY,L('Pfeiffer ISO-F 焊接法蘭','https://vacuum-shop.com/shop/en_US/category/2073050/iso-f-weld-flange.html'),L('ISO 1609 標準','https://www.iso.org/standard/79408.html')]},
  CF:{name:'CF 刀口金屬封',std:'ISO 3669',seal:'無氧銅墊片（單次使用）',join:'螺栓',tmax:450,pmin:1e-11,use:'超高真空、需高溫烘烤',links:[LEY,L('Lesker CF 316LN 規格',KJL+'flanges_cf_316ss.cfm?pgid=rotatablebored'),L('INFICON CF 焊接法蘭','https://www.inficon.com/en/products/vacuum-components/welding-flange-stainless-steel-304l-cf'),L('ISO 3669 標準預覽','https://webstore.ansi.org/preview-pages/ISO/preview_ISO+3669-2026.pdf')]},
  JIS:{name:'JIS VG/VF',std:'JIS B 2290',seal:'O-ring(V 系列)',join:'螺栓',tmax:140,pmin:1e-6,use:'日系設備、與日規管件相接',links:[L('八光產業 VG 盲板尺寸','https://www.yako-sangyo.co.jp/jis_series/vg_blank-flange_page/'),L('八光產業 VG 開孔法蘭','https://www.yako-sangyo.co.jp/jis_series/vg_bored-flange_page/'),L('Adcap VG 與 O-ring 對照','http://www.adcap-vacuum.com/flange/jis/f_adapter/vg.html')]}};
// [DN, 法蘭外徑, 厚, PCD, 孔數, 孔徑, 螺栓, 管內徑, 管外徑, 待核對欄位]
const T={
  // 以下四系列:Leybold Full Line Catalog 2025/02 Flanges and Fittings
  KF:[[16,30,3,0,0,0,'卡箍',16,20,''],[25,40,3,0,0,0,'卡箍',24,28,''],[40,55,3,0,0,0,'卡箍',40.5,44.5,''],[50,75,3,0,0,0,'卡箍',50.6,57,'']],
  K:[[63,95,12,0,4,0,'雙爪夾',71.5,76.1,''],[100,130,12,0,4,0,'雙爪夾',103.4,108,''],[160,180,12,0,4,0,'雙爪夾',154.4,159,''],[200,240,12,0,6,0,'雙爪夾',213.1,219.1,''],[250,290,12,0,6,0,'雙爪夾',261,267,''],[320,370,17,0,8,0,'雙爪夾',318,324,'']],
  F:[[63,130,12,110,4,9,'M8',71.5,76.1,''],[100,165,12,145,8,9,'M8',103.4,108,''],[160,225,16,200,8,11,'M10',154.4,159,''],[200,285,16,260,12,11,'M10',213.1,219.1,''],[250,335,16,310,12,11,'M10',261,267,''],[320,425,20,395,12,14,'M12',318,324,'']],
  CF:[[16,34,7.5,27,6,4.3,'M4',16,18,''],[40,69.5,13,58.7,6,6.6,'M6',36.8,40,''],[63,113.5,17.5,92.2,8,8.4,'M8',66,70,''],[100,152,20,130.3,16,8.4,'M8',104,108,''],[160,202.5,22,181,20,8.4,'M8',155,159,''],[200,253,24.5,231.8,24,8.4,'M8',200,205,''],[250,305,24.5,284,32,8.4,'M8',250,256,'']],
  JIS:[[20,80,8,60,4,10,'M8',22.2,27.2,'管內徑'],[25,90,8,70,4,10,'M8',28,34,'管內徑'],[40,105,10,85,4,10,'M8',42.6,48.6,'管內徑'],[50,120,10,100,4,10,'M8',54.5,60.5,'管內徑'],[65,145,10,120,4,12,'M10',70.3,76.3,'管內徑'],[80,160,12,135,4,12,'M10',83.1,89.1,'管內徑'],[100,185,12,160,8,12,'M10',108.3,114.3,'管內徑'],[125,210,12,185,8,12,'M10',133.8,139.8,'管內徑'],[150,235,12,210,8,12,'M10',159.2,165.2,'管內徑'],[200,300,16,270,8,15,'M12',208.3,216.3,'管內徑'],[250,350,16,320,12,15,'M12',259.4,267.4,'管內徑'],[300,400,16,370,12,15,'M12',309.5,318.5,'管內徑']]};
export const FLANGES=Object.entries(T).flatMap(([fam,r])=>r.map(([dn,od,t,pcd,n,hole,bolt,id,tube,q])=>({key:fam+dn,fam,dn,od,t,pcd,n,hole,bolt,id,tube,tw:Math.round((tube-id)*50)/100,q,label:{KF:'KF',K:'ISO-K ',F:'ISO-F ',CF:'CF DN',JIS:'JIS VG'}[fam]+dn})));
FAMILIES.X={name:'自訂',std:'自訂尺寸',seal:'O-ring',join:'螺栓',tmax:150,pmin:1e-6,use:'非標準開口',links:[]};
export const flange=k=>FLANGES.find(f=>f.key===k)||null;
/** 依內徑(可加上 STEP 量到的法蘭外徑)找候選 */
export const fits=d=>FLANGES.filter(f=>d>=f.id*.84&&d<=Math.max(f.tube*1.05,f.dn*1.02));
/** 孔列(PCD、孔數)比外徑可靠,優先採用 */
export function identify(d,od,pat){for(const q of pat||[]){const f=fits(d).find(f=>f.pcd&&f.n===q.n&&Math.abs(f.pcd-q.pcd)<1.3);if(f)return f}let b=null;if(od)for(const f of fits(d)){if(pat?.length&&!(f.pcd&&pat.some(q=>Math.abs(q.pcd-f.pcd)<3)))continue;const e=Math.abs(f.od-od);if(e<=Math.max(1.2,f.od*.006)&&(!b||e<Math.abs(b.od-od)))b=f}return b}
/** 沒有畫法蘭的開口:依內徑與偏好系列建議 */
export const suggest=(d,pref='auto',pat)=>{const L=pref==='auto'?(d<=52?['KF']:['F','CF']):pref==='KF'?['KF','K']:[pref,'KF'];for(const fam of L){const f=FLANGES.filter(f=>f.fam===fam&&d>=f.id*.8&&d<=Math.max(f.tube,f.dn)*1.12).sort((a,b)=>Math.abs(a.id-d)-Math.abs(b.id-d))[0];if(f&&!(f.pcd&&pat?.length)&&(d<60||Math.abs(f.id-d)<d*.12))return f}if(pat?.length){const q=pat[0];return{key:'custom',fam:'X',label:`自訂 Ø${Math.round(d)}（量到 PCD ${Math.round(q.pcd)}×${q.n} 孔）`,cf:{od:Math.round(q.pcd+30),id:Math.round(d*10)/10,t:16,pcd:Math.round(q.pcd*10)/10,n:q.n,hole:9},t:16,id:d,tw:3}}return null};
export const nearest=(fam,d)=>FLANGES.filter(f=>f.fam===fam).sort((a,b)=>Math.abs(a.id-d)-Math.abs(b.id-d))[0];
/** 應用情境：常見設計起點(非規範值) */
export const APPS={
  custom:{name:'自訂'},
  rough:{name:'粗真空：脫泡、吸附、搬送',target:100,hv:false,surf:'clean',time:10,fam:['KF','JIS'],mat:null,note:'O-ring 封合即可；重點在循環次數與門的變形'},
  freeze:{name:'冷凍乾燥、真空乾燥',target:10,hv:false,surf:'clean',time:30,fam:['KF','K'],note:'水氣負荷大，抽速要另外預留；大門板需控制撓度'},
  coat:{name:'鍍膜：蒸鍍、濺鍍',target:1e-4,hv:true,surf:'clean',time:120,fam:['KF','F'],ult2:1e-6,leak:1e-5,note:'多用 O-ring;抽氣口盡量大且短，熱負載需另評估'},
  etch:{name:'半導體製程腔',target:1e-3,hv:true,surf:'ep',time:30,fam:['KF','F'],ult2:1e-6,leak:1e-6,note:'鋁腔常見；腐蝕性氣體需表面處理與相容密封'},
  uhv:{name:'超高真空：表面分析、加速器',target:1e-7,hv:true,surf:'bake',time:2880,fam:['CF'],ult2:1e-9,leak:1e-8,note:'全 CF 金屬封並烘烤；避免 O-ring、死角與夾縫'}};
