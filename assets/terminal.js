/**
 * 麻糬足球研究終端｜原創「球場戰術誌 Matchday Studio」前端
 * 嚴格只呈現「通過 V1 算法驗證之信心首選（最多 5 場）」與「檢討牆」，零冗餘、預設展開、428px 手機優先。
 */

const LAST_HEALTHY_KEY = 'mochi_football_last_healthy_v4';
const THEME_KEY = 'mochi_football_theme_v4';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'hidden') node.hidden = Boolean(v);
    else if (k === 'href') {
      if (/^https?:\/\//i.test(String(v))) node.setAttribute('href', String(v));
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const c of Array.isArray(children) ? children : [children]) {
    if (c == null) continue;
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

function clearNode(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

function fmtPct(v, d = 1) {
  return typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(d)}%` : '—';
}

function fmtNum(v, d = 2) {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—';
}

function buildPitchCrestSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (t, a) => { const n = document.createElementNS(ns, t); Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v))); return n; };
  svg.appendChild(mk('rect', { x: 2.5, y: 4, width: 19, height: 16, rx: 2.5 }));
  svg.appendChild(mk('line', { x1: 12, y1: 4, x2: 12, y2: 20 }));
  svg.appendChild(mk('circle', { cx: 12, cy: 12, r: 3.2 }));
  return svg;
}

function buildVerdictRingSvg(probPct, marketLabel, isPreview) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'verdict-svg');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (t, a) => { const n = document.createElementNS(ns, t); Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v))); return n; };

  const cx = 50, cy = 50, r = 41;
  const circ = 2 * Math.PI * r;
  const arcColor = isPreview ? 'var(--gold)' : 'var(--pitch)';

  svg.appendChild(mk('circle', { cx, cy, r, fill: 'var(--surface-2)', stroke: 'var(--track)', 'stroke-width': 6.5 }));
  svg.appendChild(mk('circle', {
    cx, cy, r, fill: 'none', stroke: arcColor, 'stroke-width': 6.5, 'stroke-linecap': 'round',
    'stroke-dasharray': `${((circ * Math.max(0, Math.min(100, probPct))) / 100).toFixed(2)} ${circ.toFixed(2)}`,
    transform: `rotate(-90 ${cx} ${cy})`,
  }));

  const t1 = mk('text', { x: cx, y: 44, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: arcColor });
  t1.textContent = marketLabel;
  svg.appendChild(t1);

  const t2 = mk('text', { x: cx, y: 63, 'text-anchor': 'middle', 'font-size': 16.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--ink)' });
  t2.textContent = `${probPct.toFixed(1)}%`;
  svg.appendChild(t2);

  return svg;
}

function formDots(seq) {
  const zh = { W: '勝', D: '和', L: '負' };
  return el('span', { className: 'dot-seq' }, (seq || []).map((c) => el('span', { className: `f-dot f-${c}`, text: zh[c] || c })));
}

function kvTable(rows) {
  return el('table', { className: 'kv-tbl' }, [
    el('tbody', {}, rows.map(([k, v]) => el('tr', {}, [el('th', { text: k }), el('td', { text: v })]))),
  ]);
}

function matchTable(title, formBlock, summary) {
  const zh = { W: '勝', D: '和', L: '負' };
  const season = Array.isArray(formBlock?.season) ? `${formBlock.season[0]}場 ${formBlock.season[1]}:${formBlock.season[2]}` : '待核';
  const rows = (formBlock?.last || []).map((m) => [
    String(m.date || '').slice(5, 10),
    m.side === 'H' ? '主' : '客',
    m.opponent || '—',
    `${m.gf}-${m.ga}`,
    m.result || (m.gf > m.ga ? 'W' : m.gf === m.ga ? 'D' : 'L'),
  ]);
  return el('div', {}, [
    el('div', { style: 'font-weight:700;color:var(--ink);margin-bottom:3px;font-size:0.74rem;', text: `${title}（近${summary.sampleCount}場 ${summary.wdlText} · 進${summary.gf}失${summary.ga}｜賽季 ${season}）` }),
    el('table', { className: 'match-tbl' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: '日期' }), el('th', { className: 'c', text: '主客' }), el('th', { text: '對手' }), el('th', { className: 'r', text: '比分' }), el('th', { className: 'c', text: '果' })])]),
      el(
        'tbody',
        {},
        rows.length > 0
          ? rows.map(([d, s, o, sc, r]) =>
              el('tr', {}, [
                el('td', { className: 'num', text: d }),
                el('td', { className: 'c', text: s }),
                el('td', { text: o }),
                el('td', { className: 'r num', text: sc }),
                el('td', { className: 'c' }, [el('span', { className: `f-dot f-${r}`, text: zh[r] || r })]),
              ])
            )
          : [el('tr', {}, [el('td', { colspan: '5', text: '尚無同賽事完場紀錄' })])]
      ),
    ]),
  ]);
}

function getFormSummary(pick) {
  if (pick.recentFormSummary?.home && pick.recentFormSummary?.away) return pick.recentFormSummary;
  const rf = pick.details?.referenceOnly?.recentForm;
  if (!rf) return null;
  const sum = (block) => {
    const last = block?.last || [];
    let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0;
    const wdlSeq = [];
    for (const m of last) {
      const r = m.result || (m.gf > m.ga ? 'W' : m.gf === m.ga ? 'D' : 'L');
      if (r === 'W') wins++; else if (r === 'D') draws++; else losses++;
      gf += Number(m.gf || 0);
      ga += Number(m.ga || 0);
      wdlSeq.push(r);
    }
    return { sampleCount: last.length, wins, draws, losses, gf, ga, wdlSeq, wdlText: `${wins}勝${draws}和${losses}負` };
  };
  return { home: sum(rf.home), away: sum(rf.away) };
}

function initThemeButton() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');

  const btn = el('button', {
    type: 'button',
    className: 'ctrl-btn',
    text: document.documentElement.getAttribute('data-theme') === 'dark' ? '日間' : '夜場',
  });
  btn.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem(THEME_KEY, 'light');
      btn.textContent = '夜場';
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem(THEME_KEY, 'dark');
      btn.textContent = '日間';
    }
  });
  return btn;
}

function renderMasthead(container, data) {
  clearNode(container);
  const meta = data.meta || {};
  const cov = meta.coverage || { leagues: [] };
  const okLeagues = (cov.leagues || []).filter((l) => l.status !== 'FETCH_FAILED').length;
  const totalLeagues = (cov.leagues || []).length || 8;

  const covBtn = el('button', { type: 'button', className: 'ctrl-btn num', 'aria-expanded': 'false', 'aria-controls': 'cov-drawer', text: `${okLeagues}/${totalLeagues} 聯賽 ▾` });
  const themeBtn = initThemeButton();

  const covDrawer = el('div', { id: 'cov-drawer', className: 'cov-drawer', hidden: true });
  if (cov.leagues?.length) {
    covDrawer.appendChild(
      el(
        'div',
        { className: 'cov-grid' },
        cov.leagues.map((lg) => {
          const cls = lg.status === 'OK' ? 'cov-tile ok' : lg.status === 'FETCH_FAILED' ? 'cov-tile failed' : 'cov-tile';
          const lbl = lg.status === 'OK' ? `${lg.fetchedCount} 場` : lg.status === 'NO_MATCHES' ? '無賽程' : lg.status === 'PARTIAL' ? '部分' : '失敗';
          return el('div', { className: cls, title: lg.note || '' }, [el('strong', { text: lg.nameZh }), el('span', { text: lbl })]);
        })
      )
    );
  }

  covBtn.addEventListener('click', () => {
    const open = covBtn.getAttribute('aria-expanded') === 'true';
    covBtn.setAttribute('aria-expanded', String(!open));
    covDrawer.hidden = open;
    covBtn.textContent = open ? `${okLeagues}/${totalLeagues} 聯賽 ▾` : `${okLeagues}/${totalLeagues} 聯賽 ▴`;
  });

  container.appendChild(
    el('div', { className: 'masthead-inner' }, [
      el('div', { className: 'logo-wrap' }, [
        el('span', { className: 'crest-badge' }, [buildPitchCrestSvg()]),
        el('div', { className: 'logo-text' }, [
          el('h1', { className: 'logo-title', text: '麻糬足球' }),
          el('div', { className: 'logo-sub', text: `${meta.periodDate || '—'} · Matchday V1` }),
        ]),
      ]),
      el('div', { className: 'head-controls' }, [covBtn, themeBtn]),
    ])
  );
  container.appendChild(covDrawer);
}

function renderStatusBar(container, data, extraError = null) {
  clearNode(container);
  const meta = data.meta || {};
  const picks = data.todayPicks || [];
  const nextPeriod = (data.preview || []).map((x) => x.targetPeriodDate).filter(Boolean).sort()[0] || null;
  const isOffDay = picks.length === 0;

  const statusText = !isOffDay
    ? `今日正式鎖定 ${picks.length} 場 · 截至 ${meta.dataAsOfTaipei || '—'}`
    : `${meta.periodDate || '今日'} 八大賽事休賽 · 下期 ${nextPeriod || '待定'} 06:00 自動鎖單`;

  const children = [
    el('div', { className: 'status-main' }, [
      el('span', { className: `live-dot num ${isOffDay ? 'gold' : ''}`, text: statusText }),
    ]),
  ];

  if (extraError) {
    children.push(el('div', { className: 'err-strip', role: 'alert', text: `讀取異常（${extraError}），沿用上次健康快照（${meta.publishedAtTaipei || '未知'}）。` }));
  } else if (meta.concentrationRisk?.triggered) {
    children.push(el('div', { className: 'conc-strip' }, [el('span', { text: '⚠' }), el('span', { text: meta.concentrationRisk.message })]));
  } else if (meta.publicState === 'partial' || meta.publicState === 'stale') {
    children.push(el('div', { className: 'conc-strip' }, [el('span', { text: '!' }), el('span', { text: meta.statusReason })]));
  }

  container.appendChild(el('div', { className: 'status-bar' }, children));
}

function formatPrimaryPickLabel(primaryMarket, homeName, awayName) {
  if (primaryMarket === '主勝') return `主勝（${homeName} 勝）`;
  if (primaryMarket === '客勝') return `客勝（${awayName} 勝）`;
  if (primaryMarket === '和局') return '和局（90 分鐘平手）';
  if (primaryMarket === '大 2.5') return '大 2.5（全場進球 ≥ 3 球）';
  if (primaryMarket === '小 2.5') return '小 2.5（全場進球 ≤ 2 球）';
  return primaryMarket || '待定';
}

function buildMatchdayCard(item, { isPreview = false } = {}) {
  const rank = isPreview ? item.previewRank : item.rank;
  const rankStr = String(rank).padStart(2, '0');
  const vp = isPreview ? item.v1Preview : null;
  const probs = isPreview ? vp.probs : item.probs;
  const pct3 = isPreview ? vp.displayPctThreeWay : item.displayPctThreeWay;
  const corners = isPreview ? vp.corners : item.corners;
  const lambdas = isPreview ? vp.lambdas : item.modelLambdas;
  const modeScore = isPreview ? vp.modeScore : item.modeScore;
  const primaryMarket = isPreview ? vp.primaryMarket : item.primaryMarket;
  const primaryProb = isPreview ? vp.primaryProb : item.primaryProb;
  const threeWayTop = isPreview ? vp.threeWayTop : item.threeWayTop;
  const stats = isPreview ? vp.stats : item.details?.inModel?.stats;
  const fs = isPreview ? item.recentFormSummary : getFormSummary(item);

  const ms = isPreview ? {} : (item.marketSummary || {});
  const edgePp = ms.primaryEdgePp;
  const hasEdge = !isPreview && typeof edgePp === 'number' && Number.isFinite(edgePp);
  const pillText = hasEdge ? `去水 ${edgePp >= 0 ? '+' : ''}${edgePp.toFixed(1)}pp` : (isPreview ? '未鎖・預研試算' : '首選缺盤');
  const pillCls = isPreview ? 'gold' : (!hasEdge ? 'muted' : edgePp >= 0 ? 'pos' : 'neg');

  const homeInitial = String(item.homeName || '主').slice(0, 1);
  const awayInitial = String(item.awayName || '客').slice(0, 1);
  const pickReadable = formatPrimaryPickLabel(primaryMarket, item.homeName, item.awayName);

  const bodyKids = [
    // Prominent Verdict Banner: Unmistakable Primary Pick + Prob
    el('div', { className: `mc-verdict ${isPreview ? 'is-preview' : ''}` }, [
      el('div', { className: 'mc-verdict-left' }, [
        el('span', { className: 'mc-verdict-kicker', text: `信心首選 #${rank}（五項機率最高）` }),
        el('span', { className: 'mc-verdict-pick', text: `${rank}. ${pickReadable}` }),
      ]),
      el('span', { className: 'mc-verdict-prob', text: fmtPct(primaryProb, 1) }),
    ]),

    // Compact Scoreboard Matchup
    el('div', { className: 'mc-matchup' }, [
      el('div', { className: 'team-line' }, [
        el('span', { className: 'team-crest home', 'aria-hidden': 'true', text: homeInitial }),
        el('div', { className: 'team-txt' }, [
          el('div', { className: 'team-zh', text: `${item.homeName}` }),
          el('div', { className: 'team-en', text: `主 · ${item.homeEn || item.homeNameEn || ''}` }),
        ]),
      ]),
      el('span', { className: 'vs-pill', text: 'VS' }),
      el('div', { className: 'team-line away' }, [
        el('span', { className: 'team-crest away', 'aria-hidden': 'true', text: awayInitial }),
        el('div', { className: 'team-txt' }, [
          el('div', { className: 'team-zh', text: `${item.awayName}` }),
          el('div', { className: 'team-en', text: `客 · ${item.awayEn || item.awayNameEn || ''}` }),
        ]),
      ]),
    ]),

    // 1X2 Pill Distribution Bar
    el('div', { className: 'mc-1x2' }, [
      el('div', { className: 'mc-1x2-row' }, [
        el('div', { className: 'mc-1x2-vals' }, [
          el('span', { className: 'v-h', text: `主勝 ${pct3.home}%` }),
          el('span', { className: 'v-d', text: `和局 ${pct3.draw}%` }),
          el('span', { className: 'v-a', text: `客勝 ${pct3.away}%` }),
        ]),
        el('span', { className: 'mc-1x2-top', text: `勝負傾向：${threeWayTop}` }),
      ]),
      el('div', { className: 'pill-track', 'aria-hidden': 'true' }, [
        el('div', { className: 'seg-h', style: `width:${pct3.home}%;` }),
        el('div', { className: 'seg-d', style: `width:${pct3.draw}%;` }),
        el('div', { className: 'seg-a', style: `width:${pct3.away}%;` }),
      ]),
    ]),

    // 3 Spacious Rounded Football Stat Cards
    el('div', { className: 'mc-pills' }, [
      el('div', { className: 'stat-card' }, [
        el('span', { className: 'stat-lbl', text: '大小 2.5' }),
        el('span', { className: 'stat-val', text: `${(probs.over25 * 100).toFixed(1)} / ${(probs.under25 * 100).toFixed(1)}%` }),
        el('span', { className: 'stat-sub', text: '大球 / 小球' }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('span', { className: 'stat-lbl', text: '角球預測（獨立）' }),
        el('span', { className: 'stat-val', text: `${fmtNum(corners.mean, 1)} 顆` }),
        el('span', { className: 'stat-sub', text: `區間 ${corners.rangeText}` }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('span', { className: 'stat-lbl', text: '進球 λ · 眾數' }),
        el('span', { className: 'stat-val', text: `${fmtNum(lambdas.home, 2)} : ${fmtNum(lambdas.away, 2)}` }),
        el('span', { className: 'stat-sub', text: `最可能 ${modeScore}` }),
      ]),
    ]),
  ];

  // Last 5 Form (circular dots)
  if (fs?.home && fs?.away) {
    bodyKids.push(
      el('div', { className: 'mc-forms' }, [
        el('div', { className: 'form-pill' }, [
          el('div', { className: 'fp-head' }, [
            el('span', { className: 'fp-team', text: `主 · ${item.homeName}` }),
            el('span', { className: 'fp-wdl', text: fs.home.wdlText }),
          ]),
          el('div', { className: 'fp-bot' }, [
            el('span', { className: 'fp-goals', text: `近${fs.home.sampleCount}場 進${fs.home.gf}失${fs.home.ga}` }),
            formDots(fs.home.wdlSeq),
          ]),
        ]),
        el('div', { className: 'form-pill' }, [
          el('div', { className: 'fp-head' }, [
            el('span', { className: 'fp-team', text: `客 · ${item.awayName}` }),
            el('span', { className: 'fp-wdl', text: fs.away.wdlText }),
          ]),
          el('div', { className: 'fp-bot' }, [
            el('span', { className: 'fp-goals', text: `近${fs.away.sampleCount}場 進${fs.away.gf}失${fs.away.ga}` }),
            formDots(fs.away.wdlSeq),
          ]),
        ]),
      ])
    );
  }

  if (Array.isArray(stats) && stats.length === 6) {
    bodyKids.push(
      el('div', { className: 'mc-proof' }, [
        el('span', { text: `V1 驗證 · 主${stats[0]}場(${stats[1]}:${stats[2]}) 客${stats[3]}場(${stats[4]}:${stats[5]})` }),
        el('span', { text: isPreview ? '主客 ≥5 場通過' : (item.lineupStatus || '先發未公布') }),
      ])
    );
  }

  // 4-Pill Inspector for official locked picks
  if (!isPreview) {
    const inM = item.details?.inModel || {};
    const ref = item.details?.referenceOnly || {};
    const cs = inM.cornerSampling || {};
    const fairPct = typeof ms.primaryFairProb === 'number' ? ms.primaryFairProb * 100 : null;
    const inspDrawer = el('div', { className: 'insp-drawer', hidden: true });
    const panels = {
      odds: () => [
        kvTable([
          ['盤口業者', ms.bookmaker ? `${ms.bookmaker}（${ms.quotedAtNote}）` : '首選缺盤'],
          ['1X2 十進位', ms.threeWayOdds ? ms.threeWayOdds.map((x) => x.toFixed(2)).join(' / ') : '無'],
          ['大 2.5 / 小 2.5', ms.ou25Odds ? ms.ou25Odds.map((x) => x.toFixed(2)).join(' / ') : '無'],
          ['首選去水 / 差值', fairPct != null ? `${fairPct.toFixed(2)}% / ${pillText}（非獲利率）` : '首選缺盤'],
          ['三向市場對照', ms.threeWayDivergence ? (ms.threeWayDivergence.divergent ? `分歧（模型${ms.threeWayDivergence.modelTop} vs 市場${ms.threeWayDivergence.marketTop}）` : `一致（${ms.threeWayDivergence.modelTop}）`) : '無完整三向盤'],
        ]),
      ],
      corners: () => [
        kvTable([
          ['主隊主場角球均值', inM.corners ? `${fmtNum(inM.corners[0], 2)}（樣本 ${cs.homeCovered ?? '?'}/${cs.homeEligible ?? '?'}）` : '待核'],
          ['客隊客場角球均值', inM.corners ? `${fmtNum(inM.corners[1], 2)}（樣本 ${cs.awayCovered ?? '?'}/${cs.awayEligible ?? '?'}）` : '待核'],
          ['預期總角球 μ', `${fmtNum(corners.mean, 2)} 顆`],
          ['10%–90% 區間', `${corners.rangeText} 顆（獨立 Poisson，不進首選）`],
        ]),
      ],
      form: () => [
        ref.recentForm?.home && fs?.home ? matchTable(`主隊 ${item.homeName}`, ref.recentForm.home, fs.home) : el('div', { text: '主隊近況待核' }),
        ref.recentForm?.away && fs?.away ? matchTable(`客隊 ${item.awayName}`, ref.recentForm.away, fs.away) : el('div', { text: '客隊近況待核' }),
      ],
      v1: () => [
        kvTable([
          ['先驗平滑 (5場)', inM.priors ? `主 ${inM.priors[0]} / 客 ${inM.priors[1]}` : '1.5 / 1.2'],
          ['比分眾數（≠勝率）', `${modeScore}（${fmtPct(inM.modeScoreProb, 1)}）`],
          ['主要未定疑點', item.keyRisk?.factor || '先發未公布'],
        ]),
        ...(item.details?.sources || []).slice(0, 3).map((s) =>
          el('div', { style: 'font-size:0.71rem;overflow-wrap:anywhere;' }, [
            `[${s.provider}] `,
            s.url ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: `${s.fieldName} ↗` }) : s.fieldName,
          ])
        ),
      ],
    };

    let activeKey = null;
    const tabBtns = [];
    const tabDefs = [
      ['odds', '國際賠率', hasEdge ? `${edgePp >= 0 ? '+' : ''}${edgePp.toFixed(1)}pp` : '缺盤'],
      ['corners', '角球樣本', `${fmtNum(corners.mean, 1)}`],
      ['form', '近5明細', '逐場'],
      ['v1', '來源與V1', '驗證'],
    ];
    bodyKids.push(
      el(
        'div',
        { className: 'inspector-bar' },
        tabDefs.map(([key, lbl, sub]) => {
          const b = el('button', { type: 'button', className: 'insp-tab', 'aria-expanded': 'false' }, [
            el('span', { text: lbl }),
            el('span', { className: 'insp-sub', text: sub }),
          ]);
          b.addEventListener('click', () => {
            if (activeKey === key) {
              activeKey = null;
              inspDrawer.hidden = true;
              tabBtns.forEach((x) => x.setAttribute('aria-expanded', 'false'));
              return;
            }
            activeKey = key;
            tabBtns.forEach((x) => x.setAttribute('aria-expanded', String(x === b)));
            clearNode(inspDrawer);
            for (const ch of panels[key]()) inspDrawer.appendChild(ch);
            inspDrawer.hidden = false;
          });
          tabBtns.push(b);
          return b;
        })
      ),
      inspDrawer
    );
  }

  return el('article', { id: `qcard-${rank}`, className: 'mcard' }, [
    el('div', { className: 'mc-top' }, [
      el('div', { className: 'mc-meta' }, [
        el('span', { className: 'mc-rank', text: rankStr }),
        el('span', { className: 'num', text: `${item.competitionName} · ${item.kickoffTaipei} 台北` }),
        isPreview && item.targetPeriodDate ? el('span', { className: 'num', style: 'color:var(--ink-3);', text: `· ${item.targetPeriodDate.slice(5).replace('-', '/')}期` }) : null,
      ]),
      el('span', { className: `mc-pill ${pillCls}`, text: pillText }),
    ]),
    el('div', { className: 'mc-body' }, bodyKids),
  ]);
}

function renderTopFiveSection(container, data) {
  clearNode(container);
  const picks = (data.todayPicks || []).slice(0, 5);
  const validatedPreviews = (data.preview || []).filter((x) => Boolean(x.v1Preview)).slice(0, 5);

  if (picks.length > 0) {
    container.appendChild(
      el('div', { className: 'sec-head' }, [
        el('div', { className: 'sec-title' }, [
          `信心首選 ${picks.length}`,
          el('span', { className: 'sec-pill locked', text: 'V1 賽前鎖定' }),
        ]),
        el('span', { className: 'sec-sub', text: '不足 5 場按實數' }),
      ])
    );
    for (const p of picks) container.appendChild(buildMatchdayCard(p, { isPreview: false }));
    return;
  }

  if (validatedPreviews.length > 0) {
    container.appendChild(
      el('div', { className: 'sec-head' }, [
        el('div', { className: 'sec-title' }, [
          `下一輪信心首選 ${validatedPreviews.length}`,
          el('span', { className: 'sec-pill preview', text: 'V1 驗證・未鎖不計績效' }),
        ]),
        el('span', { className: 'sec-sub', text: '依算法機率排序' }),
      ])
    );
    for (const pv of validatedPreviews) container.appendChild(buildMatchdayCard(pv, { isPreview: true }));
    return;
  }

  container.appendChild(
    el('div', { className: 'status-bar' }, [
      el('div', { className: 'status-main', style: 'color:var(--ink-2);', text: '目前八大賽事無通過 V1 樣本門檻之未來場次（嚴格不湊數）。' }),
    ])
  );
}

function renderReviewWall(container, data) {
  if (!container) return;
  clearNode(container);

  const wall = data.reviewWall || {
    summary: { hits: 0, decided: 0, hitRateText: '尚無樣本', settledBatches: 0, settledMatches: 0, pendingBatches: 0, pendingMatches: 0 },
    batches: [],
  };
  const s = wall.summary;
  const cue = el('span', { className: 'rw-cue', text: '收合 ▴' });
  const headBtn = el('button', { id: 'rw-main-toggle', type: 'button', className: 'rw-head', 'aria-expanded': 'true', 'aria-controls': 'rw-main-body' }, [
    el('span', { className: 'rw-head-left' }, [
      el('span', { className: 'rw-title', text: '檢討牆' }),
      el('span', {
        className: 'rw-scope-tag',
        text: s.decided > 0 ? `${s.hits}/${s.decided} 中 · ${s.hitRateText}` : `待結算 ${s.pendingMatches} 場`,
      }),
    ]),
    cue,
  ]);

  const kpiGrid = el('div', { className: 'rw-kpi-grid' }, [
    el('div', { className: 'rw-kpi-tile' }, [
      el('span', { className: 'rw-kpi-lbl', text: '累計' }),
      el('span', { className: 'rw-kpi-val pitch', text: `${s.hits}/${s.decided} 中` }),
      el('span', { className: 'rw-kpi-sub', text: '已結算首選' }),
    ]),
    el('div', { className: 'rw-kpi-tile' }, [
      el('span', { className: 'rw-kpi-lbl', text: '命中率' }),
      el('span', { className: 'rw-kpi-val', text: s.hitRateText }),
      el('span', { className: 'rw-kpi-sub', text: '已結算首選' }),
    ]),
    el('div', { className: 'rw-kpi-tile' }, [
      el('span', { className: 'rw-kpi-lbl', text: '已結算' }),
      el('span', { className: 'rw-kpi-val', text: `${s.settledBatches} 批` }),
      el('span', { className: 'rw-kpi-sub', text: `${s.settledMatches} 場` }),
    ]),
    el('div', { className: 'rw-kpi-tile' }, [
      el('span', { className: 'rw-kpi-lbl', text: '待結算' }),
      el('span', { className: 'rw-kpi-val gold', text: `${s.pendingBatches} 批` }),
      el('span', { className: 'rw-kpi-sub', text: `${s.pendingMatches} 場` }),
    ]),
  ]);

  const dateList = el('div', { className: 'rw-date-list' });
  (wall.batches || []).forEach((batch, batchIdx) => {
    const defaultOpenBatch = batchIdx === 0;
    const bCue = el('span', { className: 'rw-date-cue', text: defaultOpenBatch ? '收合 ▴' : '展開 ▾' });
    const bBody = el('div', { className: 'rw-batch-body', hidden: !defaultOpenBatch });

    for (const item of batch.items || []) {
      const mDetail = el('div', { className: 'rw-match-detail', hidden: true }, [
        el('div', { className: 'num', text: `開球：${item.officialKickoffTaipei} · 比分 ${item.scoreText}` }),
        el('div', { className: 'num', text: `原選：${item.primaryMarket}（${fmtPct(item.primaryProb, 1)}）· 角球 ${item.cornersText}` }),
        el('div', { text: `偏差：${item.deviationText}` }),
        el('div', { text: `下一驗證：${item.nextTestSummary || '待完場建立'}` }),
        item.evidenceUrl
          ? el('div', {}, ['證據：', el('a', { href: item.evidenceUrl, target: '_blank', rel: 'noopener noreferrer', text: '官方紀錄 ↗' })])
          : null,
      ]);

      const pillCls = item.resultBadge === '命中' ? 'hit' : item.resultBadge === '失誤' ? 'miss' : 'wait';
      const inlineScore = item.scoreText && !String(item.scoreText).includes('待完場') ? ` · ${item.scoreText}` : '';
      const mBtn = el('button', { type: 'button', className: 'rw-match-btn', 'aria-expanded': 'false' }, [
        el('div', { className: 'rw-match-left' }, [
          el('div', { className: 'rw-match-name', text: `#${item.rank} ${item.homeName} 對 ${item.awayName}` }),
          el('div', { className: 'rw-match-sub', text: `${item.competitionName} · ${item.primaryMarket} (${fmtPct(item.primaryProb, 1)})${inlineScore}` }),
        ]),
        el('span', { className: `rw-res-pill ${pillCls}`, text: `${item.resultBadge} ▾` }),
      ]);
      mBtn.addEventListener('click', () => {
        const open = mBtn.getAttribute('aria-expanded') === 'true';
        mBtn.setAttribute('aria-expanded', String(!open));
        mDetail.hidden = open;
      });
      bBody.appendChild(el('div', { className: 'rw-match-card' }, [mBtn, mDetail]));
    }

    const dBtn = el('button', { type: 'button', className: 'rw-date-btn', 'aria-expanded': String(defaultOpenBatch) }, [
      el('span', { className: 'rw-date-str', text: batch.periodDate }),
      el('span', { className: 'rw-date-right' }, [
        el('span', { className: `rw-batch-badge ${batch.statusType}`, text: batch.badgeText }),
        bCue,
      ]),
    ]);
    dBtn.addEventListener('click', () => {
      const open = dBtn.getAttribute('aria-expanded') === 'true';
      dBtn.setAttribute('aria-expanded', String(!open));
      bBody.hidden = open;
      bCue.textContent = open ? '展開 ▾' : '收合 ▴';
    });

    dateList.appendChild(el('div', { className: 'rw-date-item' }, [dBtn, bBody]));
  });

  const body = el('div', { id: 'rw-main-body', className: 'rw-body', hidden: false }, [kpiGrid, dateList]);

  headBtn.addEventListener('click', () => {
    const open = headBtn.getAttribute('aria-expanded') === 'true';
    headBtn.setAttribute('aria-expanded', String(!open));
    body.hidden = open;
    cue.textContent = open ? '展開 ▾' : '收合 ▴';
  });

  container.appendChild(el('div', { className: 'review-wall' }, [headBtn, body]));
}

function renderFooter(container, meta) {
  clearNode(container);
  container.textContent = `${meta.editionId || '—'} · #${meta.snapshotShortHash || '—'} · 每日 06:00 台北自動更新`;
}

function renderAllSections({ headerEl, summaryEl, reviewWallEl, cardsEl, previewEl, footerEl }, data, extraError = null) {
  clearNode(previewEl);
  const desk = summaryEl?.parentElement;
  if (desk && cardsEl && reviewWallEl) {
    desk.insertBefore(cardsEl, reviewWallEl);
  }
  renderMasthead(headerEl, data);
  renderStatusBar(summaryEl, data, extraError);
  renderTopFiveSection(cardsEl, data);
  renderReviewWall(reviewWallEl, data);
  renderFooter(footerEl, data.meta || {});
}

export async function mountMochiTerminal() {
  const els = {
    headerEl: document.getElementById('edition-header'),
    summaryEl: document.getElementById('summary-root'),
    reviewWallEl: document.getElementById('review-wall-root'),
    cardsEl: document.getElementById('cards-root'),
    previewEl: document.getElementById('preview-root'),
    footerEl: document.getElementById('terminal-footer'),
  };

  document.getElementById('fab-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  clearNode(els.summaryEl);
  els.summaryEl.appendChild(el('div', { className: 'status-bar' }, [
    el('div', { className: 'status-main', text: '載入最新 V1 快照…' }),
  ]));

  try {
    const mfResp = await fetch(`data/manifest.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (!mfResp.ok) throw new Error(`manifest HTTP ${mfResp.status}`);
    const manifest = await mfResp.json();
    const assetResp = await fetch(manifest.assetPath, { cache: 'force-cache' });
    if (!assetResp.ok) throw new Error(`asset HTTP ${assetResp.status}`);
    const data = await assetResp.json();

    try { sessionStorage.setItem(LAST_HEALTHY_KEY, JSON.stringify(data)); } catch { /* ignore */ }
    renderAllSections(els, data);
  } catch (err) {
    let fallback = null;
    try { const s = sessionStorage.getItem(LAST_HEALTHY_KEY); if (s) fallback = JSON.parse(s); } catch { fallback = null; }
    if (fallback) {
      renderAllSections(els, fallback, err.message);
    } else {
      renderMasthead(els.headerEl, { meta: { periodDate: '讀取失敗' }, todayPicks: [] });
      clearNode(els.summaryEl);
      els.summaryEl.appendChild(el('div', { className: 'status-bar' }, [
        el('div', { className: 'err-strip', role: 'alert', text: `無法載入公開資料（${err.message}）。` }),
      ]));
    }
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
