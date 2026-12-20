/* D-2 엑셀 만들기: 원본 양식(template.js)에 입력값을 채우고, 수식 결과값까지 미리 계산해 넣는다. */
(function (root) {
  const D2 = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./calc.js') : root.D2;
  const { GR, DOW, n, parse, monthWeeks, dayCalc, isEmptyRec } = D2;
  const BLOCK = 17;
  const DAYCOLS = [2, 4, 6, 8, 10, 12, 14]; // B D F H J L N
  const colName = (c) => { let s = ''; while (c > 0) { const r = (c - 1) % 26; s = String.fromCharCode(65 + r) + s; c = Math.floor((c - 1) / 26); } return s; };
  const colNum = (s) => s.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);

  // 주 목표 칸 정의 (o = 블록 안 행 번호, cols = 목표를 적는 열)
  const WG_FIELDS = [
    { o: 2, label: '미용매출', cols: ['T'] },
    { o: 3, label: '점판', cols: ['T'] },
    ...GR.map((g) => ({ o: g.o, label: g.label, cols: ['T', 'U'] })),
    { o: 11, label: '총고객수', cols: ['T'] },
  ];

  function evalFormulas(ws, ExcelJS) {
    const memo = {};
    const isSlave = (c) => c.isMerged && c.master && c.master.address !== c.address;
    const val = (addr) => {
      if (addr in memo) return memo[addr];
      const c = ws.getCell(addr);
      if (isSlave(c)) return (memo[addr] = 0);
      const v = c.value;
      let out = 0;
      if (v && typeof v === 'object' && v.formula) { memo[addr] = 0; out = run(v.formula); }
      else if (typeof v === 'number') out = v;
      else if (v && typeof v === 'object' && typeof v.result === 'number') out = v.result;
      return (memo[addr] = out);
    };
    const range = (a, b) => {
      const ma = /([A-Z]+)(\d+)/.exec(a), mb = /([A-Z]+)(\d+)/.exec(b);
      const out = [];
      for (let r = +ma[2]; r <= +mb[2]; r++) for (let c = colNum(ma[1]); c <= colNum(mb[1]); c++) out.push(val(colName(c) + r));
      return out;
    };
    const S = (...a) => a.flat(Infinity).reduce((x, y) => x + (Number(y) || 0), 0);
    const IF = (c, a, b) => (c ? a : b);
    const ROUND = (x, d) => { const f = Math.pow(10, d); return Math.round(x * f) / f; };
    function run(f) {
      let js = f.replace(/^=/, '').replace(/([A-Z]{1,2}\d+):([A-Z]{1,2}\d+)|([A-Z]{1,2}\d+)/g, (m, a, b, c) => (c ? `V("${c}")` : `R("${a}","${b}")`));
      js = js.replace(/\bSUM\(/g, 'S(').replace(/(^|[^=<>!])=(?!=)/g, '$1==').replace(/<>/g, '!=');
      return new Function('V', 'R', 'S', 'IF', 'ROUND', `return (${js});`)(val, range, S, IF, ROUND);
    }
    const targets = [];
    ws.eachRow({ includeEmpty: false }, (row) => row.eachCell({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      if (v && typeof v === 'object' && v.formula && !isSlave(cell)) targets.push(cell);
    }));
    targets.forEach((cell) => {
      const f = cell.value.formula;
      let r = 0;
      try { r = val(cell.address); } catch (e) { r = 0; }
      if (!Number.isFinite(r)) r = 0;
      cell.value = { formula: f.replace(/^=/, ''), result: r };
    });
  }

  function b64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') return Buffer.from(b64, 'base64');
    const bin = atob(b64); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  /** @returns ArrayBuffer/Buffer of xlsx */
  async function buildXlsx(ExcelJS, templateB64, monthKey, data) {
    const [y, m] = monthKey.split('-').map(Number);
    const days = data.days || {};
    const mrec = (data.months && data.months[monthKey]) || { goals: {}, wg: {}, memo: '' };
    const goals = mrec.goals || {};
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(b64ToBytes(templateB64));
    const ws = wb.getWorksheet('D-2');
    const set = (addr, v) => { ws.getCell(addr).value = v; };
    const numOrNull = (v) => (v === '' || v == null ? null : n(v));

    // 상단
    set('A2', `${y}년 (    ${m})월`);
    if (data.store) set('F2', ' ' + data.store);
    [['B3', 'total'], ['E3', 'beauty'], ['I3', 'item'], ['M3', 'A'], ['P3', 'GS'], ['S3', 'BP'], ['U3', 'B']].forEach(([a, k]) => {
      const v = numOrNull(goals[k]); if (v != null) set(a, v);
    });

    const weeks = monthWeeks(y, m);
    let mSales = 0, mItem = 0, mCust = 0;
    for (let k = 0; k < 6; k++) {
      const b = 4 + BLOCK * k;
      if (k >= weeks.length) { for (let r = b; r < b + BLOCK; r++) ws.getRow(r).hidden = true; continue; }
      DAYCOLS.forEach((c, i) => {
        const date = weeks[k][i];
        if (!date) return;
        const p = parse(date);
        const col = colName(c), col2 = colName(c + 1);
        set(`${col}${b + 1}`, `${p.m}/${p.d}(${DOW[new Date(p.y, p.m - 1, p.d).getDay()]})`);
        const rec = days[date];
        if (!rec || isEmptyRec(rec)) return;
        const cc = dayCalc(rec);
        if (date.startsWith(monthKey)) { mSales += cc.sales; mItem += cc.item; mCust += cc.cust; }
        const manual = rec.sales !== '' && rec.sales != null;
        set(`${col}${b + 2}`, manual ? cc.sales : { formula: GR.map((g) => `${col2}${b + g.o}`).join('+'), result: cc.sales });
        set(`${col}${b + 3}`, n(rec.item));
        GR.forEach((g) => {
          const v = rec.g[g.k] || [];
          set(`${col}${b + g.o}`, n(v[0]));
          set(`${col2}${b + g.o}`, n(v[1]));
        });
        set(`${col}${b + 12}`, { formula: `IF(${col}${b + 11}=0,0,ROUND((${col}${b + 2}+${col}${b + 3})/${col}${b + 11},0))`, result: cc.avg });
        [[13, 'mem'], [14, 'cnt'], [15, 'memn']].forEach(([o, key]) => {
          const v = rec[key] || [];
          set(`${col}${b + o}`, n(v[0])); set(`${col2}${b + o}`, n(v[1]));
        });
        set(`${col}${b + 16}`, n(rec.bk));
      });
      // 주 목표
      const wg = (mrec.wg && mrec.wg[k]) || {};
      WG_FIELDS.forEach((f) => f.cols.forEach((c, i) => {
        let v = numOrNull(wg[f.o] && wg[f.o][i]);
        if (v == null && i === 0) {                       // 직접 안 넣었으면 월 설정의 주 목표 사용
          const gk = (GR.find((x) => x.o === f.o) || {}).k;
          v = f.o === 2 ? numOrNull(goals.wkSales) : gk ? numOrNull(goals['wk_' + gk]) : null;
        }
        if (v != null) set(`${c}${b + f.o}`, v);
      }));
    }
    if (mCust) {
      set('W3', mCust);
      set('Z3', Math.round((mSales + mItem) / mCust));
    }
    if (mrec.memo) set('A108', mrec.memo);

    evalFormulas(ws, ExcelJS);
    wb.calcProperties = { fullCalcOnLoad: true };
    return wb.xlsx.writeBuffer();
  }

  const api = { buildXlsx, WG_FIELDS, evalFormulas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D2X = api;
})(typeof window !== 'undefined' ? window : globalThis);
