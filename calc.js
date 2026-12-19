/* D-2 계산 로직 (화면/엑셀/테스트 공용) */
(function (root) {
  // 엑셀 D-2 양식의 고객 등급 행 (주 블록 시작행 + o)
  const GR = [
    { k: 'A', label: 'A고객', o: 4 },
    { k: 'C', label: 'C고객', o: 5 },
    { k: 'S', label: 'S고객', o: 6 },
    { k: 'M', label: 'M고객', o: 7 },
    { k: 'G', label: 'G고객', o: 8 },
    { k: 'BP', label: 'B+고객', o: 9 },
    { k: 'B', label: 'B고객', o: 10 },
  ];
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
  const dow = (s) => { const p = parse(s); return new Date(p.y, p.m - 1, p.d).getDay(); };
  const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
  const addDays = (s, k) => { const p = parse(s); const d = new Date(p.y, p.m - 1, p.d + k); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); };

  // 월~일 한 줄씩 (최대 6주). 원본 시트처럼 앞뒤 달 날짜도 그 주에 같이 표시한다.
  function monthWeeks(y, m) {
    const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const dim = new Date(y, m, 0).getDate();
    const weeks = [];
    let d = 1 - lead;
    while (d <= dim) {
      const w = [];
      for (let i = 0; i < 7; i++, d++) w.push(ymd(new Date(y, m - 1, d).getFullYear(), new Date(y, m - 1, d).getMonth() + 1, new Date(y, m - 1, d).getDate()));
      weeks.push(w);
    }
    return weeks;
  }

  function newRec() {
    const g = {}; GR.forEach((x) => (g[x.k] = ['', '']));
    return { sales: '', item: '', g, mem: ['', ''], cnt: ['', ''], memn: ['', ''], bk: '' };
  }

  // 하루 계산: 일 미용매출 = 등급별 매출 합, 객단가 = (미용매출+점판)/총고객 (원본 시트 값과 동일)
  function dayCalc(rec) {
    let sales = 0, cust = 0;
    GR.forEach((x) => { const v = (rec.g && rec.g[x.k]) || []; cust += n(v[0]); sales += n(v[1]); });
    const auto = sales;
    if (rec.sales !== '' && rec.sales != null) sales = n(rec.sales); // 직접 입력한 일 매출이 있으면 우선
    const item = n(rec.item);
    const avg = cust ? Math.round((sales + item) / cust) : 0;
    return { sales, auto, cust, item, avg, manual: sales !== auto };
  }

  function isEmptyRec(rec) {
    if (!rec) return true;
    const flat = [rec.sales, rec.item, rec.bk, ...(rec.mem || []), ...(rec.cnt || []), ...(rec.memn || [])];
    Object.values(rec.g || {}).forEach((v) => flat.push(v[0], v[1]));
    return flat.every((v) => v === '' || v == null || n(v) === 0) && !rec.saved;
  }

  // 한 주 합계
  function weekAgg(days, week) {
    const t = { sales: 0, item: 0, cust: 0, bk: 0, days: 0, g: {} };
    GR.forEach((x) => (t.g[x.k] = [0, 0]));
    week.forEach((d) => {
      const r = d && days[d];
      if (!r || isEmptyRec(r)) return;
      const c = dayCalc(r);
      t.sales += c.sales; t.item += c.item; t.cust += c.cust; t.bk += n(r.bk); t.days++;
      GR.forEach((x) => { t.g[x.k][0] += n(r.g[x.k][0]); t.g[x.k][1] += n(r.g[x.k][1]); });
    });
    t.avg = t.cust ? Math.round((t.sales + t.item) / t.cust) : 0;
    return t;
  }

  const api = { GR, DOW, pad, ymd, parse, dow, n, addDays, monthWeeks, newRec, dayCalc, isEmptyRec, weekAgg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
