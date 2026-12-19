// 원본 6월 시트 -> 앱 데이터 -> 엑셀 내보내기 -> 원본과 값 비교
const path = require('path'); const fs = require('fs');
const ExcelJS = require(process.env.EXCELJS_PATH || 'exceljs');
const D2 = require('../site/calc.js'); const X = require('../site/export.js');
const src = process.argv[2];
const tpl = /'([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../site/template.js'), 'utf8'))[1];
(async () => {
  const OV = JSON.parse(fs.readFileSync(src, 'utf8'));
  const num = (a) => { const v = OV[a]; return v === undefined ? '' : v; };
  const weeks = D2.monthWeeks(2026, 6);
  const days = {};
  weeks.forEach((w, k) => w.forEach((d, i) => {
    if (!d) return;
    const b = 4 + 17 * k, c = 2 + 2 * i, A = (cc, r) => String.fromCharCode(64 + cc) + (b + r);
    const g = {}; let any = false;
    D2.GR.forEach((x) => { g[x.k] = [num(A(c, x.o)), num(A(c + 1, x.o))]; if (g[x.k][0] !== '') any = true; });
    if (!any && num(A(c, 2)) === '') return;
    const sum = D2.GR.reduce((a, x) => a + (Number(g[x.k][1]) || 0), 0);
    const typed = num(A(c, 2));
    days[d] = { sales: typed !== '' && typed !== sum ? typed : '', item: num(A(c, 3)), g, mem: [num(A(c, 13)), num(A(c + 1, 13))], cnt: [num(A(c, 14)), num(A(c + 1, 14))], memn: [num(A(c, 15)), num(A(c + 1, 15))], bk: num(A(c, 16)), saved: true };
  }));
  const data = { store: '서현역3호점', days, months: { '2026-06': { goals: { total: 4000000, beauty: 3700000, item: 300000, A: 15, GS: 10, B: 30 }, wg: {}, memo: '' } } };
  fs.writeFileSync(path.join(__dirname, 'june_backup.json'), JSON.stringify({ app: 'd2', v: 1, data }, null, 1));
  console.log('days imported:', Object.keys(days).length);
  const buf = await X.buildXlsx(ExcelJS, tpl, '2026-06', data);
  fs.writeFileSync(path.join(__dirname, 'out_2026-06.xlsx'), Buffer.from(buf));
  // 비교
  const out = new ExcelJS.Workbook(); await out.xlsx.load(Buffer.from(buf));
  const wo = out.getWorksheet('D-2');
  let diff = 0, same = 0;
  const get = (w, a) => { const v = w.getCell(a).value; return v && typeof v === 'object' && v.formula !== undefined ? (v.result === undefined ? 0 : v.result) : v; };
  for (let r = 4; r <= 88; r++) for (let c = 2; c <= 26; c++) {
    const a = String.fromCharCode(64 + c) + r;
    const cc = wo.getCell(a); if (cc.isMerged && cc.master.address !== a) continue;
    const o = OV[a], p = get(wo, a);
    const on = (o === null || o === undefined || o === '') ? 0 : o, pn = (p === null || p === undefined || p === '') ? 0 : p;
    if (on === pn || (typeof on === 'string' && String(on).trim() === String(pn).trim())) same++;
    else { diff++; if (diff <= 40) console.log('DIFF', a, JSON.stringify(o), '->', JSON.stringify(p)); }
  }
  console.log('same', same, 'diff', diff);
})();
