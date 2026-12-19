(function () {
  const { GR, DOW, pad, ymd, parse, dow, n, addDays, monthWeeks, newRec, dayCalc, isEmptyRec, weekAgg } = window.D2;
  const { WG_FIELDS } = window.D2X;
  const KEY = 'd2.data.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const won = (v) => Math.round(n(v)).toLocaleString('en-US');
  const fmt = (v) => (v === '' || v == null ? '' : won(v));

  // ---------- 저장소 ----------
  let data = load();
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.days) { d.months = d.months || {}; return d; } } catch (e) {}
    return { v: 1, store: '', days: {}, months: {} };
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { toast('저장 공간이 부족합니다'); } }
  function monthRec(key) { return (data.months[key] = data.months[key] || { goals: {}, wg: {}, memo: '' }); }

  // ---------- 상태 ----------
  const now = new Date();
  const TODAY = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const S = { tab: 'input', date: TODAY, my: now.getFullYear(), mm: now.getMonth() + 1 };
  const dlabel = (s) => { const p = parse(s); return `${p.m}월 ${p.d}일 (${DOW[dow(s)]})`; };
  const mkey = () => `${S.my}-${pad(S.mm)}`;

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- 공통 조각 ----------
  const num = (scope, path, val, ph = '0', cls = 'n') =>
    `<input class="${cls}" inputmode="numeric" pattern="[0-9]*" data-s="${scope}" data-p="${path}" value="${fmt(val)}" placeholder="${ph}" autocomplete="off">`;

  // ---------- 오늘 입력 ----------
  function viewInput() {
    const rec = data.days[S.date] || newRec();
    const has = !isEmptyRec(data.days[S.date]);
    const c = dayCalc(rec);
    const isToday = S.date === TODAY;
    const grRows = GR.map((g) => `
      <div class="row"><label>${g.label}</label>
        ${num('day', `g.${g.k}.0`, rec.g[g.k][0], '명')}
        ${num('day', `g.${g.k}.1`, rec.g[g.k][1], '매출')}
      </div>`).join('');
    const pair = (label, key, a, b) => `
      <div class="row pair"><label>${label}</label>
        ${num('day', `${key}.0`, rec[key][0], a)}${num('day', `${key}.1`, rec[key][1], b)}
      </div>`;
    return `
      <div class="datebar">
        <button data-act="prev" aria-label="전날">‹</button>
        <div class="d" data-act="pick"><b>${dlabel(S.date)}</b>
          <span>${isToday ? '오늘 · ' : ''}<span class="pill ${has ? '' : 'off'}" id="state">${has ? '기록됨' : '미입력'}</span></span>
          <input type="date" id="datepick" value="${S.date}"></div>
        <button data-act="next" aria-label="다음날">›</button>
      </div>
      <div class="card"><h2>오늘 합계 <span style="font-weight:400">자동 계산</span></h2>
        <div class="big">
          <div><small>일 미용매출</small><b id="sSales">${won(c.sales)}</b></div>
          <div><small>총 고객수</small><b id="sCust">${c.cust}</b></div>
          <div><small>객단가</small><b id="sAvg">${won(c.avg)}</b></div>
        </div>
        <p class="hint" id="sHint"></p>
      </div>
      <div class="card"><h2>고객 등급별</h2>
        <div class="row hd"><span></span><span>고객수</span><span>매출</span></div>
        ${grRows}
      </div>
      <div class="card"><h2>점판 · 조찬</h2>
        <div class="row one"><label>점판</label>${num('day', 'item', rec.item)}</div>
        <div class="row one"><label>조찬매출</label>${num('day', 'bk', rec.bk)}</div>
      </div>
      <div class="card"><h2>회원권 · 횟수권</h2>
        <div class="row pair hd"><span></span><span>발생 / 앞</span><span>차감 / 뒤</span></div>
        ${pair('회원권 발생/차감', 'mem', '발생', '차감')}
        ${pair('횟수권 발생/차감', 'cnt', '발생', '차감')}
        ${pair('회원권명수/횟수권명수', 'memn', '회원권', '횟수권')}
      </div>
      <details><summary>일 미용매출 직접 입력 (선택)</summary><div class="in">
        <div class="row one"><label>직접 입력</label>${num('day', 'sales', rec.sales, '자동 합계 사용')}</div>
        <p class="hint">등급별로 나누지 않은 매출이 있어 합계가 다를 때만 쓰세요. 비워 두면 등급별 매출의 합이 일 미용매출이 됩니다.</p>
      </div></details>
      <div class="sticky"><button class="btn" data-act="save">저장 (자동 저장됨)</button></div>
      ${has ? '<button class="btn danger" data-act="delday">이 날 기록 지우기</button>' : ''}`;
  }

  function refreshDaySummary() {
    const rec = data.days[S.date] || newRec();
    const c = dayCalc(rec);
    $('#sSales').textContent = won(c.sales); $('#sCust').textContent = c.cust; $('#sAvg').textContent = won(c.avg);
    $('#sHint').textContent = c.manual ? `등급별 합계는 ${won(c.auto)}원, 직접 입력한 값으로 계산 중입니다.` : '';
    const has = !isEmptyRec(rec); const st = $('#state');
    st.textContent = has ? '기록됨' : '미입력'; st.className = 'pill ' + (has ? '' : 'off');
  }

  // ---------- 월 요약 ----------
  function monthStats() {
    const key = mkey(); const mr = monthRec(key); const goals = mr.goals || {};
    const weeks = monthWeeks(S.my, S.mm);
    let sales = 0, item = 0, cust = 0, days = 0;
    const g = {}; GR.forEach((x) => (g[x.k] = 0));
    Object.keys(data.days).forEach((d) => {
      if (!d.startsWith(key) || isEmptyRec(data.days[d])) return;
      const c = dayCalc(data.days[d]);
      sales += c.sales; item += c.item; cust += c.cust; days++;
      GR.forEach((x) => (g[x.k] += n(data.days[d].g[x.k][0])));
    });
    const avg = cust ? Math.round((sales + item) / cust) : 0;
    const goal = n(goals.beauty);
    const pct = goal ? Math.min(100, Math.round((sales / goal) * 100)) : 0;
    const rows = weeks.map((w, k) => {
      const a = weekAgg(data.days, w);
      const t = n(mr.wg && mr.wg[k] && mr.wg[k][2] && mr.wg[k][2][0]);
      const diff = t ? t - a.sales : null;
      const p0 = parse(w[0]), p1 = parse(w[6]);
      return `<tr><td>${k + 1}주차<br><small style="color:var(--mute)">${p0.m}/${p0.d}~${p1.m}/${p1.d}</small></td>
        <td>${won(a.sales)}</td><td>${a.cust}</td><td>${won(a.avg)}</td>
        <td class="${diff > 0 ? 'neg' : ''}">${diff == null ? '-' : won(diff)}</td></tr>`;
    }).join('');
    return `
      <div class="card"><h2>${S.mm}월 누계 <span>${days}일 기록</span></h2>
        <div class="big">
          <div><small>미용매출</small><b>${won(sales)}</b></div>
          <div><small>총 고객수</small><b>${cust}</b></div>
          <div><small>객단가</small><b>${won(avg)}</b></div>
        </div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <p class="hint">${goal ? `미용매출 목표 ${won(goal)}원 중 ${pct}% (남은 금액 ${won(Math.max(0, goal - sales))}원)` : '아래 "월 목표"를 입력하면 달성률이 표시됩니다.'}
        · 점판 ${won(item)}원</p>
      </div>
      <div class="card"><h2>주차별 <span style="font-weight:400">앞뒤 달 날짜 포함</span></h2>
        <table><tr><th>주</th><th>매출</th><th>고객</th><th>객단가</th><th>목표차이</th></tr>${rows}</table>
      </div>`;
  }

  function viewMonth() {
    const key = mkey(); const mr = monthRec(key); const goals = mr.goals;
    const weeks = monthWeeks(S.my, S.mm);
    const cal = ['월', '화', '수', '목', '금', '토', '일'].map((x) => `<b>${x}</b>`).join('') +
      weeks.flat().map((d) => {
        const out = !d.startsWith(key); const has = !isEmptyRec(data.days[d]);
        const c = has ? dayCalc(data.days[d]) : null;
        return `<button data-day="${d}" class="${out ? 'out' : ''} ${has ? 'has' : ''} ${d === TODAY ? 'today' : ''}">${parse(d).d}<small>${has ? Math.round(c.sales / 1000) + 'k' : '&nbsp;'}</small></button>`;
      }).join('');
    const gf = (label, k, ph) => `<div class="row one"><label>${label}</label>${num('goal', k, goals[k], ph)}</div>`;
    const wgBlocks = weeks.map((w, k) => {
      const wg = (mr.wg[k] = mr.wg[k] || {});
      const rows = WG_FIELDS.map((f) => {
        wg[f.o] = wg[f.o] || [];
        const lab = f.cols.length === 2 ? ['인원', '매출'] : [f.o === 11 ? '명' : '원'];
        return `<div class="wg"><span>${f.label}</span>${f.cols.map((c, i) => num('wg', `${k}.${f.o}.${i}`, wg[f.o][i], lab[i])).join('')}${f.cols.length === 1 ? '<span></span>' : ''}</div>`;
      }).join('');
      return `<details><summary>${k + 1}주차 목표</summary><div class="in">${rows}</div></details>`;
    }).join('');
    return `
      <div class="datebar">
        <button data-act="mprev">‹</button>
        <div class="d"><b>${S.my}년 ${S.mm}월</b></div>
        <button data-act="mnext">›</button>
      </div>
      <div id="stats">${monthStats()}</div>
      <div class="card"><h2>날짜를 눌러 입력·수정</h2><div class="days">${cal}</div></div>
      <button class="btn sticky" data-act="export" id="exportBtn">엑셀로 저장 (${S.mm}월 D-2)</button>
      <p class="hint" style="text-align:center">누르면 원본과 같은 양식의 .xlsx 파일이 만들어져 공유 창이 열립니다.</p>
      <details style="margin-top:12px"><summary>월 목표</summary><div class="in">
        ${gf('월목표', 'total', '원')}${gf('미용매출', 'beauty', '원')}${gf('점판', 'item', '원')}
        ${gf('A고객', 'A', '명')}${gf('G/S고객', 'GS', '명')}${gf('B+고객', 'BP', '명')}${gf('B고객', 'B', '명')}
      </div></details>
      ${wgBlocks}
      <details><summary>차이분석 (주요 요인 기재)</summary><div class="in">
        <textarea data-s="memo" data-p="memo" placeholder="이번 달 차이 분석 메모">${esc(mr.memo)}</textarea></div></details>`;
  }

  // ---------- 설정 ----------
  function viewSettings() {
    const cnt = Object.values(data.days).filter((r) => !isEmptyRec(r)).length;
    return `
      <div class="card"><h2>매장</h2>
        <div class="row one"><label>매장명</label><input class="t" data-s="root" data-p="store" value="${esc(data.store)}" placeholder="예: 서현역3호점"></div>
        <p class="hint">엑셀 상단 "매장명"에 들어갑니다.</p></div>
      <div class="card"><h2>백업 <span>기록 ${cnt}일</span></h2>
        <p class="hint" style="margin:0 0 8px">기록은 이 아이폰 안에만 저장됩니다. 가끔 백업 파일을 만들어 두세요. 아이폰을 바꾸거나 앱을 지웠을 때 복원할 수 있습니다.</p>
        <button class="btn sec" data-act="backup">백업 파일 만들기</button>
        <button class="btn sec" data-act="restore">백업 파일에서 복원</button>
        <input type="file" id="file" accept=".json,application/json" hidden>
      </div>
      <div class="card"><h2>데이터 삭제</h2>
        <button class="btn danger" data-act="wipe">모든 기록 지우기</button></div>
      <p class="hint" style="text-align:center">D-2 실적 기록 · 오프라인에서도 동작합니다</p>`;
  }

  // ---------- 렌더 ----------
  function render() {
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
    $('#title').textContent = { input: 'D-2 실적 기록', month: 'D-2 월 요약', settings: '설정' }[S.tab];
    $('#sub').textContent = data.store || '';
    $('#view').innerHTML = S.tab === 'input' ? viewInput() : S.tab === 'month' ? viewMonth() : viewSettings();
    window.scrollTo(0, 0);
  }

  // ---------- 입력 처리 ----------
  function setPath(obj, path, val) {
    const parts = path.split('.'); let o = obj;
    for (let i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = val;
  }
  document.addEventListener('input', (e) => {
    const el = e.target; const s = el.dataset && el.dataset.s; if (!s) return;
    let v = el.value;
    if (el.classList.contains('n')) v = v.replace(/[^0-9]/g, '');
    if (s === 'day') {
      const rec = data.days[S.date] || (data.days[S.date] = newRec());
      setPath(rec, el.dataset.p, v); persist(); refreshDaySummary();
    } else if (s === 'goal') { monthRec(mkey()).goals[el.dataset.p] = v; persist(); $('#stats').innerHTML = monthStats(); }
    else if (s === 'wg') {
      const [k, o, i] = el.dataset.p.split('.'); const mr = monthRec(mkey());
      mr.wg[k] = mr.wg[k] || {}; mr.wg[k][o] = mr.wg[k][o] || []; mr.wg[k][o][i] = v;
      persist(); $('#stats').innerHTML = monthStats();
    } else if (s === 'memo') { monthRec(mkey()).memo = v; persist(); }
    else if (s === 'root') { data[el.dataset.p] = v; persist(); $('#sub').textContent = data.store || ''; }
  });
  document.addEventListener('focusin', (e) => { const el = e.target; if (el.classList && el.classList.contains('n')) el.value = el.value.replace(/,/g, ''); });
  document.addEventListener('focusout', (e) => { const el = e.target; if (el.classList && el.classList.contains('n') && el.value !== '') el.value = fmt(el.value.replace(/[^0-9]/g, '')); });

  // ---------- 동작 ----------
  document.addEventListener('click', async (e) => {
    const tab = e.target.closest('#tabs button'); if (tab) { S.tab = tab.dataset.tab; return render(); }
    const dayBtn = e.target.closest('[data-day]');
    if (dayBtn) { S.date = dayBtn.dataset.day; S.tab = 'input'; return render(); }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'prev') { S.date = addDays(S.date, -1); render(); }
    else if (act === 'next') { S.date = addDays(S.date, 1); render(); }
    else if (act === 'pick') { const dp = $('#datepick'); if (dp.showPicker) { try { dp.showPicker(); } catch (er) { dp.click(); } } else dp.click(); }
    else if (act === 'save') {
      const rec = data.days[S.date] || (data.days[S.date] = newRec()); rec.saved = true; persist(); refreshDaySummary();
      toast(`${dlabel(S.date)} 저장했어요`);
    }
    else if (act === 'delday') { if (confirm(`${dlabel(S.date)} 기록을 지울까요?`)) { delete data.days[S.date]; persist(); render(); } }
    else if (act === 'mprev') { S.mm--; if (S.mm < 1) { S.mm = 12; S.my--; } render(); }
    else if (act === 'mnext') { S.mm++; if (S.mm > 12) { S.mm = 1; S.my++; } render(); }
    else if (act === 'export') exportXlsx();
    else if (act === 'backup') backup();
    else if (act === 'restore') $('#file').click();
    else if (act === 'wipe') {
      if (confirm('모든 기록을 지울까요? 되돌릴 수 없습니다.') && confirm('정말 지울까요? 먼저 백업 파일을 만들어 두셨나요?')) { data = { v: 1, store: data.store, days: {}, months: {} }; persist(); render(); toast('모두 지웠어요'); }
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'datepick' && e.target.value) { S.date = e.target.value; render(); }
    if (e.target.id === 'file' && e.target.files[0]) {
      const f = e.target.files[0]; const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result); const d = j.data || j;
          if (!d || typeof d.days !== 'object') throw new Error('형식 오류');
          if (!confirm(`백업의 기록 ${Object.keys(d.days).length}일로 현재 기록을 바꿀까요?`)) return;
          data = { v: 1, store: d.store || '', days: d.days, months: d.months || {} }; persist(); render(); toast('복원했어요');
        } catch (er) { toast('백업 파일을 읽을 수 없어요'); }
      };
      r.readAsText(f);
    }
  });

  async function shareOrDownload(blob, filename, mime) {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return; }
      catch (er) { if (er && er.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function exportXlsx() {
    const btn = $('#exportBtn'); btn.disabled = true; const old = btn.textContent; btn.textContent = '만드는 중…';
    try {
      const buf = await window.D2X.buildXlsx(window.ExcelJS, window.D2_TEMPLATE_B64, mkey(), data);
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      await shareOrDownload(blob, `D-2_${mkey()}.xlsx`, blob.type);
      toast('엑셀 파일을 만들었어요');
    } catch (er) { console.error(er); toast('엑셀을 만들지 못했어요: ' + er.message); }
    btn.disabled = false; btn.textContent = old;
  }
  async function backup() {
    const blob = new Blob([JSON.stringify({ app: 'd2', v: 1, data }, null, 1)], { type: 'application/json' });
    await shareOrDownload(blob, `D-2_백업_${TODAY}.json`, 'application/json');
  }

  // ---------- 시작 ----------
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__d2 = { S, get data() { return data; }, render };
  render();
})();
