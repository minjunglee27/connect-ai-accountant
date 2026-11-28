/* AI 세무회계 에이전트 dashboard: chart options (shared with the stage page) and the page itself. Needs window.echarts. */
(function () {
  'use strict';
  var THEMES = {
    dark: {tx: '#EEE6D8', mu: '#A39A8B', dim: '#6F675B', grid: '#2A241C', line2: '#3A3125', panel: '#13100C', gold: '#D6892A', gold2: '#F0B566', bad: '#E07A5F', good: '#8FC1A0',
      s: ['#E0A54A', '#7FA6C9', '#8FC1A0', '#D98B74', '#B7A1D9', '#CDBB8E', '#6FB3B8', '#C98FB0', '#9C9486', '#E3C27A'], tipBg: 'rgba(20,16,12,.96)'},
    light: {tx: '#1D1A16', mu: '#5E564B', dim: '#8D8476', grid: '#E6DFD3', line2: '#D6CCBC', panel: '#FFFFFF', gold: '#A8640F', gold2: '#8A5208', bad: '#B5462E', good: '#2F7A4E',
      s: ['#B9781F', '#3F6E9A', '#3F8A5E', '#B5573D', '#7B5BB0', '#8C7A45', '#2F7F86', '#A0507E', '#6B6256', '#C49A2C'], tipBg: 'rgba(255,255,255,.98)'}
  };
  var FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  function won(n) { n = Math.round(n || 0); return (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('en-US'); }
  function man(n) { var a = Math.abs(n); if (a >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '억'; if (a >= 1e4) return Math.round(n / 1e4).toLocaleString('en-US') + '만'; return won(n); }
  function mlab(m) { return (+m.slice(5, 7)) + '월'; }
  function mfull(m) { return m.slice(0, 4) + '년 ' + (+m.slice(5, 7)) + '월'; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); }
  // p = 1: everything drawn. Below 1 the stage page draws the chart part way (seekable, no timers).
  function reveal(arr, p) {
    if (p >= 1) return arr.slice();
    var n = arr.length, k = p * (n - 1), f = Math.floor(k);
    return arr.map(function (v, i) { return i <= f ? v : i === f + 1 ? arr[f] + (v - arr[f]) * (k - f) : null; });
  }
  function grow(i, n, p) { return ease(p * 1.6 - (i / Math.max(1, n)) * 0.6); }
  function base(T) {
    return {textStyle: {fontFamily: FONT, color: T.tx}, animationDuration: 900, animationEasing: 'cubicOut',
      tooltip: {backgroundColor: T.tipBg, borderColor: T.line2, textStyle: {color: T.tx, fontFamily: FONT, fontSize: 13}, extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);font-variant-numeric:tabular-nums'}};
  }
  function axisTip(T) {
    return function (ps) {
      var h = '<b>' + mfull(ps[0].axisValue.length > 4 ? ps[0].axisValue : (ps[0].data && ps[0].data.m) || ps[0].axisValue) + '</b>';
      ps.forEach(function (p) { if (p.value == null || p.seriesName === '_') return; h += '<br>' + p.marker + p.seriesName + ' <b style="float:right;margin-left:18px">' + won(p.value) + '원</b>'; });
      return h;
    };
  }
  function xMonths(D, T) { return {type: 'category', data: D.months, boundaryGap: false, axisLine: {lineStyle: {color: T.line2}}, axisTick: {show: false}, axisLabel: {color: T.mu, formatter: mlab}}; }
  function yMoney(T, unit) { return {type: 'value', name: unit ? '원' : '', nameGap: 10, nameTextStyle: {color: T.mu, align: 'right'}, axisLabel: {color: T.mu, formatter: man}, splitLine: {lineStyle: {color: T.grid}}}; }
  var opt = {
    trend: function (D, T, p) {
      p = p == null ? 1 : p;
      var tot = D.monthly.map(function (x) { return x.total; }), inc = D.monthly.map(function (x) { return x.income; });
      return Object.assign(base(T), {color: [T.gold, T.s[1]], grid: {left: 56, right: 54, top: 44, bottom: 30}, legend: {top: 0, right: 0, textStyle: {color: T.mu}, itemWidth: 14, itemHeight: 3, data: ['지출', '들어온 돈']},
        tooltip: Object.assign(base(T).tooltip, {trigger: 'axis', formatter: axisTip(T)}), xAxis: xMonths(D, T), yAxis: yMoney(T, true),
        series: [
          {name: '지출', type: 'line', smooth: false, symbol: 'circle', symbolSize: 7, data: reveal(tot, p), lineStyle: {width: 3.2, color: T.gold}, itemStyle: {color: T.gold, borderColor: T.panel, borderWidth: 2},
            areaStyle: {color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{offset: 0, color: T.gold + '66'}, {offset: 1, color: T.gold + '00'}])},
            markPoint: p >= 1 ? {symbol: 'roundRect', symbolSize: [86, 26], symbolOffset: [0, -24], itemStyle: {color: T.gold}, label: {color: '#120c05', fontWeight: 700, formatter: function (x) { return man(x.value) + '원'; }}, data: [{coord: [D.months.length - 1, tot[tot.length - 1]], value: tot[tot.length - 1]}]} : undefined},
          {name: '들어온 돈', type: 'line', smooth: false, symbol: 'none', data: reveal(inc, p), lineStyle: {width: 2, type: [6, 5], color: T.s[1]}, itemStyle: {color: T.s[1]}}
        ]});
    },
    cat: function (D, T, p) {
      p = p == null ? 1 : p;
      var c = D.cats.slice(0, 8).reverse(), n = c.length;
      return Object.assign(base(T), {grid: {left: 6, right: 64, top: 8, bottom: 4, containLabel: true},
        tooltip: Object.assign(base(T).tooltip, {trigger: 'axis', axisPointer: {type: 'shadow'}, formatter: function (ps) { var x = c[ps[0].dataIndex]; return '<b>' + esc(x.cat) + '</b><br>이번 달 <b style="float:right;margin-left:18px">' + won(x.amount) + '원</b><br>지난달 <b style="float:right;margin-left:18px">' + won(x.prev) + '원</b><br>건수 <b style="float:right">' + x.count + '</b>'; }}),
        xAxis: {type: 'value', show: false, max: function (v) { return v.max * 1.05; }},
        yAxis: {type: 'category', data: c.map(function (x) { return x.cat; }), axisLine: {show: false}, axisTick: {show: false}, axisLabel: {color: T.tx, fontSize: 12.5}},
        series: [
          {name: '이번 달', type: 'bar', barWidth: 14, data: c.map(function (x, i) { return {value: x.amount * grow(n - 1 - i, n, p), itemStyle: {color: i === n - 1 ? T.gold : T.gold + 'B0', borderRadius: [0, 7, 7, 0]}}; }),
            label: {show: p > 0.85, position: 'right', color: T.mu, fontSize: 12, formatter: function (x) { return man(c[x.dataIndex].amount); }}},
          {name: '지난달', type: 'scatter', symbol: 'rect', symbolSize: [3, 20], data: c.map(function (x) { return p > 0.6 ? x.prev : null; }), itemStyle: {color: T.tx, opacity: 0.55}, z: 5}
        ]});
    },
    ent: function (D, T, p, ents) {
      p = p == null ? 1 : p;
      return Object.assign(base(T), {color: [T.gold, T.s[1], T.s[2]], grid: {left: 52, right: 10, top: 36, bottom: 28}, legend: {top: 0, left: 0, textStyle: {color: T.mu}, itemWidth: 10, itemHeight: 10},
        tooltip: Object.assign(base(T).tooltip, {trigger: 'axis', axisPointer: {type: 'shadow'}, formatter: axisTip(T)}),
        xAxis: Object.assign(xMonths(D, T), {boundaryGap: true}), yAxis: yMoney(T),
        series: ents.map(function (e, k) { return {name: e.name, type: 'bar', stack: 'e', barWidth: '58%', data: D.monthly.map(function (x, i) { return (x.byEntity[e.id] || 0) * grow(i, D.months.length, p); }), itemStyle: {color: k ? T.s[1] : T.gold, borderRadius: k === ents.length - 1 ? [4, 4, 0, 0] : 0}}; })});
    },
    method: function (D, T, p) {
      p = p == null ? 1 : p;
      var names = ['카드', '계좌이체', '현금영수증'], col = [T.gold, T.s[1], T.s[2]];
      return Object.assign(base(T), {color: col, grid: {left: 52, right: 10, top: 36, bottom: 28}, legend: {top: 0, left: 0, textStyle: {color: T.mu}, itemWidth: 10, itemHeight: 10},
        tooltip: Object.assign(base(T).tooltip, {trigger: 'axis', formatter: axisTip(T)}), xAxis: xMonths(D, T), yAxis: yMoney(T),
        series: names.map(function (nm, k) { return {name: nm, type: 'line', stack: 'm', smooth: false, symbol: 'none', itemStyle: {color: col[k]}, lineStyle: {width: 1.4, color: col[k]}, areaStyle: {color: col[k], opacity: 0.55 - k * 0.1}, data: reveal(D.monthly.map(function (x) { return x.byMethod[nm]; }), p)}; })});
    },
    fixed: function (D, T, p) {
      p = p == null ? 1 : p;
      var f = D.fixed, t = f.total || 1, pc = Math.round((f.fixed / t) * 100);
      return Object.assign(base(T), {tooltip: Object.assign(base(T).tooltip, {trigger: 'item', formatter: function (x) { return x.name === '_' ? '' : x.marker + x.name + ' <b style="margin-left:12px">' + won(x.value / Math.max(ease(p), 1e-6)) + '원</b> (' + Math.round(x.percent / Math.max(ease(p), 1e-6)) + '%)'; }}),
        legend: {bottom: 0, textStyle: {color: T.mu}, itemWidth: 10, itemHeight: 10, data: ['고정비', '변동비']},
        graphic: [{type: 'text', left: 'center', top: '36%', style: {text: Math.round(pc * ease(p)) + '%', fill: T.gold2, font: '600 34px ' + FONT, textAlign: 'center'}}, {type: 'text', left: 'center', top: '52%', style: {text: '고정비 비중', fill: T.mu, font: '13px ' + FONT, textAlign: 'center'}}],
        series: [{type: 'pie', radius: ['58%', '80%'], center: ['50%', '45%'], startAngle: 90, avoidLabelOverlap: true, label: {show: false}, itemStyle: {borderColor: T.panel, borderWidth: 3},
          data: [{name: '고정비', value: f.fixed * ease(p), itemStyle: {color: T.gold}}, {name: '변동비', value: f.variable * ease(p), itemStyle: {color: T.s[1]}}, {name: '_', value: t * (1 - ease(p)), itemStyle: {color: 'transparent'}, tooltip: {show: false}, emphasis: {disabled: true}}]}]});
    },
    waterfall: function (V, T, p) {
      p = p == null ? 1 : p;
      var s = V.sales, a = V.invoices, b = V.cardCash, n = V.net;
      var steps = [[0, s], [s - a, s], [s - a - b, s - a], [Math.min(0, n), Math.max(0, n)]];
      var lab = ['매출세액', '세금계산서\n매입세액', '카드·현금영수증\n매입세액', '자료상 차액'], val = [s, -a, -b, n];
      var col = [T.gold, T.s[1], T.s[1], n >= 0 ? T.gold2 : T.good];
      var ok = steps.map(function (st, i) { return ease(p * 4 - i); });
      return Object.assign(base(T), {grid: {left: 54, right: 8, top: 28, bottom: 44},
        tooltip: Object.assign(base(T).tooltip, {trigger: 'axis', axisPointer: {type: 'shadow'}, formatter: function (ps) { var i = ps[0].dataIndex; return '<b>' + lab[i].replace('\n', ' ') + '</b><br>' + (i && i < 3 ? '- ' : '') + won(Math.abs(val[i])) + '원'; }}),
        xAxis: {type: 'category', data: lab, axisLine: {lineStyle: {color: T.line2}}, axisTick: {show: false}, axisLabel: {color: T.mu, fontSize: 11.5, interval: 0}},
        yAxis: yMoney(T),
        series: [
          {name: '_', type: 'bar', stack: 'w', silent: true, itemStyle: {color: 'transparent'}, data: steps.map(function (st) { return st[0]; })},
          {name: '금액', type: 'bar', stack: 'w', barWidth: '46%', data: steps.map(function (st, i) { return {value: (st[1] - st[0]) * ok[i], itemStyle: {color: col[i], borderRadius: 4}}; }),
            label: {show: true, position: 'top', color: T.tx, fontSize: 12, fontWeight: 600, formatter: function (x) { var v = val[x.dataIndex]; return ok[x.dataIndex] > 0.9 ? (v < 0 ? '-' : '') + man(Math.abs(v)) : ''; }}}
        ]});
    },
    gauge: function (C, T, p, o) {
      p = p == null ? 1 : p; o = o || {};
      var n = C.length;
      return Object.assign(base(T), {series: C.map(function (c, i) {
        var col = c.pct >= 90 ? T.good : c.pct >= 70 ? T.gold : T.bad;
        return {type: 'gauge', center: [((i + 0.5) / n * 100) + '%', n > 1 ? '50%' : '56%'], radius: o.radius || (n > 1 ? '60%' : '82%'), startAngle: 215, endAngle: -35, min: 0, max: 100,
          progress: {show: true, width: 14, roundCap: true, itemStyle: {color: col}}, axisLine: {roundCap: true, lineStyle: {width: 14, color: [[1, T.grid]]}}, axisTick: {show: false}, splitLine: {show: false}, axisLabel: {show: false}, pointer: {show: false}, anchor: {show: false},
          title: {offsetCenter: [0, '92%'], color: T.mu, fontSize: 13}, detail: {offsetCenter: [0, '4%'], fontSize: o.font || (n > 1 ? 26 : 32), fontWeight: 600, color: T.tx, formatter: function (v) { return (Math.round(v * 10) / 10) + '%'; }},
          data: [{value: c.pct * ease(p), name: c.entityName}]};
      })});
    }
  };

  function spark(vals, T, w, h) {
    w = w || 120; h = h || 28;
    var mx = Math.max.apply(null, vals.concat([1])), n = vals.length;
    var pts = vals.map(function (v, i) { return [(i / (n - 1)) * (w - 6) + 3, h - 3 - (v / mx) * (h - 6)]; });
    var d = pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    var last = pts[n - 1];
    return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><path d="' + d + ' L' + last[0].toFixed(1) + ' ' + h + ' L3 ' + h + 'Z" fill="' + T.gold + '22"/><path d="' + d + '" fill="none" stroke="' + T.gold + '" stroke-width="1.6"/>' +
      pts.map(function (q, i) { return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (i === n - 1 ? 2.6 : 5) + '" fill="' + (i === n - 1 ? T.gold : 'transparent') + '"><title>' + mlab(DASH._months[i]) + ' ' + won(vals[i]) + '원</title></circle>'; }).join('') + '</svg>';
  }

  var DASH = window.DASH = {themes: THEMES, opt: opt, won: won, man: man, spark: spark, ease: ease, _months: []};

  // ---------- the page ----------
  var RAW = window.__DASH__;
  if (!RAW || !document.getElementById('kpis')) return;
  var state = {scope: 'all', theme: 'dark', range: 'month', sort: {k: 'amount', dir: 'desc'}};
  try { var saved = localStorage.getItem('acct-dash-theme'); if (saved === 'light') state.theme = 'light'; } catch (e) {}
  var charts = {};
  function chart(id) { var el = document.getElementById(id); if (!el) return null; if (charts[id]) charts[id].dispose(); charts[id] = echarts.init(el, null, {renderer: 'canvas'}); return charts[id]; }
  function entTone(id) { var i = RAW.entities.findIndex(function (e) { return e.id === id; }); return 'e' + (i < 0 ? 0 : i % 2); }
  function render() {
    var D = RAW.scopes[state.scope], T = THEMES[state.theme];
    DASH._months = D.months;
    document.documentElement.setAttribute('data-theme', state.theme);
    var ents = state.scope === 'all' ? RAW.entities : RAW.entities.filter(function (e) { return e.id === state.scope; });
    var k = D.kpi, d = k.total - k.prev, dp = k.prev ? Math.round(Math.abs(d) / k.prev * 1000) / 10 : 0;
    var nx = k.next;
    document.getElementById('kpis').innerHTML = [
      ['이번 달 지출', won(k.total), '원', k.prev ? '<span class="' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '▲' : '▼') + ' ' + dp + '%</span> 지난달 대비' : ''],
      ['들어온 돈', won(k.income), '원', '계좌 입금 (내 계좌끼리 뺌)'],
      ['12개월 지출', man(k.year), '원', mlab(D.months[0]) + '부터 ' + mlab(D.M) + '까지'],
      ['증빙 있는 지출', k.coverage, '%', '이번 달 금액 기준'],
      ['증빙 없는 돈', won(k.missedSum), '원', '<span class="bad">' + k.missedCount + '건</span> 이번 달'],
      ['다음 마감', nx ? 'D-' + nx.dday : '-', '', nx ? esc(nx.title.replace(/\s*\(.*\)$/, '')) : '']
    ].map(function (x, i) { var href = ['#sec-1', '#sec-1', '#sec-1', '#sec-2', '#sec-3', '#cal'][i]; return '<a class="kpi" href="' + href + '"><div class="k">' + x[0] + '</div><div class="v">' + x[1] + '<small>' + x[2] + '</small></div><div class="s">' + x[3] + '</div></a>'; }).join('');
    document.querySelectorAll('[data-read]').forEach(function (el) { var r = D.read[el.getAttribute('data-read')]; el.textContent = Array.isArray(r) ? r.join(' ') : (r || ''); });
    chart('c-trend').setOption(opt.trend(D, T));
    chart('c-cat').setOption(opt.cat(D, T));
    chart('c-ent').setOption(opt.ent(D, T, 1, ents));
    chart('c-method').setOption(opt.method(D, T));
    chart('c-fixed').setOption(opt.fixed(D, T));
    chart('c-gauge').setOption(opt.gauge(D.coverage, T));
    // VAT, one card per business
    var vw = document.getElementById('vat-wrap');
    Object.keys(charts).forEach(function (id) { if (/^c-vat-/.test(id)) { charts[id].dispose(); delete charts[id]; } });
    vw.style.gridTemplateColumns = D.vat.length > 1 ? '1fr 1fr' : '1fr';
    vw.innerHTML = D.vat.map(function (v, i) { return '<article class="card"><header><h3>부가세 그림 · ' + esc(v.entityName) + '</h3><p>' + esc(v.period) + ' · 자료로 본 차액이에요, 신고 세액 아님</p></header><div class="chart" id="c-vat-' + i + '"></div><p class="read">' + esc(D.read.vat[i]) + '</p></article>'; }).join('');
    D.vat.forEach(function (v, i) { chart('c-vat-' + i).setOption(opt.waterfall(v, T)); });
    // merchants
    document.getElementById('t-merchants').innerHTML = D.merchants.length ? '<table><thead><tr><th></th><th>어디서</th><th>사업체</th><th class="n">이번 달</th><th class="n">12개월</th><th class="n">건수</th><th>12개월 흐름</th></tr></thead><tbody>' +
      D.merchants.map(function (m, i) { return '<tr><td class="rank">' + (i + 1) + '</td><td><div class="nm">' + esc(m.name) + '</div><div class="sm">' + esc(m.cat) + '</div></td><td><span class="chip ' + entTone(m.entity) + '">' + esc(m.entityName) + '</span></td><td class="n">' + won(m.thisMonth) + '</td><td class="n"><b>' + won(m.total) + '</b></td><td class="n">' + m.count + '</td><td>' + spark(m.series, T) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">아직 지출이 없어요.</p>';
    // subscriptions
    document.getElementById('t-subs').innerHTML = D.subs.length ? '<table><thead><tr><th>어디서</th><th class="n">한 달</th><th class="n">1년 환산</th><th>다음 결제 (예상)</th><th>최근 6개월</th></tr></thead><tbody>' +
      D.subs.map(function (s) { return '<tr><td><div class="nm">' + esc(s.name) + '</div><div class="sm">' + esc(s.entityName) + ' · ' + esc(s.method) + (s.fx ? ' · ' + esc(s.fx) : '') + '</div></td><td class="n"><b>' + won(s.monthly) + '</b></td><td class="n">' + won(s.yearly) + '</td><td>' + (+s.next.slice(5, 7)) + '월 ' + (+s.next.slice(8, 10)) + '일 <span class="sm">D-' + s.dday + '</span></td><td><div class="dots">' + s.months.map(function (o) { return '<i class="' + (o ? 'on' : '') + '"></i>'; }).join('') + '</div></td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">매달 같은 금액으로 나가는 결제는 아직 안 보여요.</p>';
    cal(D);
    missed(D);
  }
  function cal(D) {
    var today = RAW.today, y = +today.slice(0, 4), m = +today.slice(5, 7) - 1, html = '';
    var byDate = {};
    D.deadlines.forEach(function (x) { (byDate[x.date] = byDate[x.date] || []).push(x); });
    for (var k = 0; k < 3; k++) {
      var dt = new Date(Date.UTC(y, m + k, 1)), Y = dt.getUTCFullYear(), M = dt.getUTCMonth(), first = dt.getUTCDay(), days = new Date(Date.UTC(Y, M + 1, 0)).getUTCDate();
      var g = ['일', '월', '화', '수', '목', '금', '토'].map(function (w) { return '<span class="h">' + w + '</span>'; }).join('');
      for (var i = 0; i < first; i++) g += '<span></span>';
      for (var d = 1; d <= days; d++) {
        var iso = Y + '-' + String(M + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'), hit = byDate[iso];
        g += '<span class="' + (hit ? 'dl ' : '') + (iso === today ? 'today' : '') + '"' + (hit ? ' title="' + esc(hit.map(function (x) { return x.entityName + ' ' + x.title; }).join('\n')) + '"' : '') + '>' + d + '</span>';
      }
      html += '<div class="mon"><h4>' + Y + '년 ' + (M + 1) + '월</h4><div class="g">' + g + '</div></div>';
    }
    html += '<div class="dd-list">' + D.deadlines.slice(0, 5).map(function (x) { return '<div class="it' + (x.dday <= 30 ? ' soon' : '') + '"><b class="dd">D-' + x.dday + '</b><div><div class="t">' + esc(x.title) + '</div><div class="s">' + esc(x.entityName) + ' · ' + (+x.date.slice(5, 7)) + '월 ' + (+x.date.slice(8, 10)) + '일</div></div></div>'; }).join('') + '</div>';
    document.getElementById('cal').innerHTML = html;
  }
  function missed(D) {
    var rows = D.missed.filter(function (x) { return state.range === 'year' || x.month === D.M; });
    var s = state.sort, dir = s.dir === 'asc' ? 1 : -1;
    rows.sort(function (a, b) { var va = a[s.k], vb = b[s.k]; return (va < vb ? -1 : va > vb ? 1 : 0) * dir || b.amount - a.amount; });
    var tot = rows.reduce(function (n, x) { return n + x.amount; }, 0);
    var spend = state.range === 'year' ? D.kpi.year : D.kpi.total, share = spend ? Math.round(tot / spend * 1000) / 10 : 0;
    document.getElementById('mtot').innerHTML = '<div>합계<b>' + won(tot) + '원</b></div><div>건수<b>' + rows.length + '건</b></div><div>' + (state.range === 'year' ? '12개월' : '이번 달') + ' 지출 중<b>' + share + '%</b></div><div class="bar"><div class="tr"><i style="width:' + Math.min(100, share) + '%"></i></div></div>';
    var th = function (k, l, n) { return '<th class="sort' + (n ? ' n' : '') + '" data-k="' + k + '"' + (s.k === k ? ' data-dir="' + s.dir + '"' : '') + '>' + l + '</th>'; };
    document.getElementById('t-missed').innerHTML = rows.length ? '<table><thead><tr>' + th('date', '날짜') + th('entityName', '사업체') + th('desc', '어디로') + th('amount', '금액', 1) + '<th>수단</th><th>왜</th></tr></thead><tbody>' +
      rows.map(function (x) { return '<tr><td class="num">' + x.date.replace(/-/g, '.') + '</td><td><span class="chip ' + entTone(x.entity) + '">' + esc(x.entityName) + '</span></td><td class="nm">' + esc(x.desc) + '</td><td class="n"><b>' + won(x.amount) + '</b>' + (x.fx ? '<div class="sm">' + esc(x.fx) + '</div>' : '') + '</td><td class="sm">' + esc(x.method) + '</td><td>' + x.reasons.map(function (r, i) { return '<span class="chip ' + (i === 0 ? 'r0' : /3만원/.test(r) ? 'r1' : '') + '">' + esc(r) + '</span>'; }).join('') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">증빙 없는 돈이 없어요.</p>';
    document.querySelectorAll('#t-missed th.sort').forEach(function (el) { el.onclick = function () { var kk = el.getAttribute('data-k'); state.sort = {k: kk, dir: state.sort.k === kk && state.sort.dir === 'desc' ? 'asc' : 'desc'}; missed(RAW.scopes[state.scope]); }; });
  }
  document.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { state.scope = b.getAttribute('data-scope'); document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); }); render(); }; });
  document.querySelectorAll('#mrange button').forEach(function (b) { b.onclick = function () { state.range = b.getAttribute('data-r'); document.querySelectorAll('#mrange button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); missed(RAW.scopes[state.scope]); }; });
  var tb = document.getElementById('theme');
  function themeLabel() { tb.textContent = state.theme === 'dark' ? '인쇄용 밝게' : '검정 화면'; }
  tb.onclick = function () { state.theme = state.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('acct-dash-theme', state.theme); } catch (e) {} themeLabel(); render(); };
  document.getElementById('print').onclick = function () { window.print(); };
  var before = null;
  window.addEventListener('beforeprint', function () { before = state.theme; if (state.theme !== 'light') { state.theme = 'light'; render(); Object.keys(charts).forEach(function (id) { charts[id].resize(); }); } });
  window.addEventListener('afterprint', function () { if (before && before !== state.theme) { state.theme = before; render(); } });
  window.addEventListener('resize', function () { Object.keys(charts).forEach(function (id) { charts[id].resize(); }); });
  themeLabel();
  render();
})();
