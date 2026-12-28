/**
 * 麻糬足球研究終端｜原創「Nordic Quant Desk」渲染引擎
 * - 同心雙環 SVG（外環 V1 首選機率 vs 內環市場去水機率）
 * - 左側邊條標示模型相對市場去水差方向
 * - 頂部今日索引板（含預設收合之賽後檢討）
 * - 每場卡片底部 4 鍵分段檢視器（國際賠率／角球區間／近5場明細／V1輸入）
 * - 全程安全 DOM API（textContent），支援淺色瓷白與黑曜石深色切換
 */

const LAST_HEALTHY_KEY = 'mochi_last_healthy_public_snapshot_v1';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'hidden') node.hidden = Boolean(v);
    else if (k === 'href') {
      if (typeof v === 'string' && /^https?:\/\//i.test(v)) node.setAttribute('href', v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const ch of Array.isArray(children) ? children : [children]) {
    if (ch === null || ch === undefined) continue;
    node.appendChild(typeof ch === 'string' || typeof ch === 'number' ? document.createTextNode(String(ch)) : ch);
  }
  return node;
}

const fmtPct = (p, d = 1) => (typeof p === 'number' && Number.isFinite(p) ? `${(p * 100).toFixed(d)}%` : '—');
const fmtNum = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—');
function clearNode(n) { while (n.firstChild) n.removeChild(n.firstChild); }

function summarizeFormFallback(block) {
  const last = Array.isArray(block?.last) ? block.last : [];
  let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0;
  const wdlSeq = [];
  for (const m of last) {
    const r = m.result || (m.gf > m.ga ? 'W' : m.gf === m.ga ? 'D' : 'L');
    if (r === 'W') wins++; else if (r === 'D') draws++; else losses++;
    gf += Number(m.gf || 0);
    ga += Number(m.ga || 0);
    wdlSeq.push(r);
  }
  return {
    sampleCount: last.length, wins, draws, losses, gf, ga, gd: gf - ga, wdlSeq,
    wdlText: `${wins}勝${draws}和${losses}負`,
    goalsText: `進${gf} 失${ga}`,
    season: Array.isArray(block?.season) ? block.season : null,
  };
}

function getFormSummary(pick) {
  if (pick.recentFormSummary?.home && pick.recentFormSummary?.away) return pick.recentFormSummary;
  const rf = pick.details?.referenceOnly?.recentForm;
  return rf ? { home: summarizeFormFallback(rf.home), away: summarizeFormFallback(rf.away) } : null;
}

function seqChips(seq) {
  const zh = { W: '勝', D: '和', L: '負' };
  return el('span', { className: 'seq-bar' }, (seq || []).map((c) => el('span', { className: `seq-box seq-${c}`, text: zh[c] || c })));
}

function buildDualRingSvg(modelPct, fairPct, marketLabel) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('class', 'ring-svg');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (tag, a) => {
    const n = document.createElementNS(ns, tag);
    Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v)));
    return n;
  };

  const cx = 60, cy = 60;
  const rOut = 48, cOut = 2 * Math.PI * rOut;
  const rIn = 36, cIn = 2 * Math.PI * rIn;

  svg.appendChild(mk('circle', { cx, cy, r: rOut, fill: 'none', stroke: 'var(--track)', 'stroke-width': 7 }));
  svg.appendChild(mk('circle', { cx, cy, r: rIn, fill: 'none', stroke: 'var(--track)', 'stroke-width': 5, opacity: 0.7 }));

  svg.appendChild(mk('circle', {
    cx, cy, r: rOut, fill: 'none', stroke: 'var(--brand)', 'stroke-width': 7, 'stroke-linecap': 'round',
    'stroke-dasharray': `${((cOut * modelPct) / 100).toFixed(2)} ${cOut.toFixed(2)}`,
    transform: `rotate(-90 ${cx} ${cy})`,
  }));

  if (typeof fairPct === 'number' && Number.isFinite(fairPct)) {
    svg.appendChild(mk('circle', {
      cx, cy, r: rIn, fill: 'none', stroke: 'var(--teal)', 'stroke-width': 5, 'stroke-linecap': 'round',
      'stroke-dasharray': `${((cIn * fairPct) / 100).toFixed(2)} ${cIn.toFixed(2)}`,
      transform: `rotate(-90 ${cx} ${cy})`,
    }));
  }

  const t1 = mk('text', { x: cx, y: 55, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: 'var(--brand)' });
  t1.textContent = marketLabel;
  svg.appendChild(t1);

  const t2 = mk('text', { x: cx, y: 74, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--ink)' });
  t2.textContent = `${modelPct.toFixed(1)}%`;
  svg.appendChild(t2);
  return svg;
}

function kvTable(rows) {
  return el('table', { className: 'kv-tbl' }, [
    el('tbody', {}, rows.map(([k, v]) => el('tr', {}, [el('th', { text: k }), el('td', { text: v })]))),
  ]);
}

function matchTable(title, block, summary) {
  const zh = { W: '勝', D: '和', L: '負' };
  const sStr = block.season ? `｜賽季 ${block.season[0]}場 ${block.season[1]}:${block.season[2]}` : '';
  return el('div', {}, [
    el('div', { style: 'font-weight:700;color:var(--ink);margin-bottom:3px;font-size:0.76rem;', text: `${title}（近${summary.sampleCount}場 ${summary.wdlText} · 進${summary.gf}失${summary.ga}${sStr}）` }),
    el('table', { className: 'match-tbl' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: '日期' }), el('th', { className: 'c', text: '主客' }), el('th', { text: '對手' }), el('th', { className: 'r', text: '比分' }), el('th', { className: 'c', text: '果' })])]),
      el(
        'tbody',
        {},
        (block.last || []).map((row) => {
          const res = row.result || (row.gf > row.ga ? 'W' : row.gf === row.ga ? 'D' : 'L');
          return el('tr', {}, [
            el('td', { className: 'num', text: String(row.date || '').slice(5) || row.date }),
            el('td', { className: 'c', text: row.side }),
            el('td', { text: row.opponent }),
            el('td', { className: 'r num', text: `${row.gf}-${row.ga}` }),
            el('td', { className: 'c' }, [el('span', { className: `seq-box seq-${res}`, text: zh[res] || res })]),
          ]);
        })
      ),
    ]),
  ]);
}

function renderMasthead(container, data) {
  clearNode(container);
  const meta = data.meta || {};
  const cov = meta.coverage;
  const okLeagues = cov ? cov.leagues.filter((l) => l.status === 'OK' || l.status === 'NO_MATCHES').length : 0;
  const totalLeagues = cov ? cov.leagues.length : 8;

  const covBtn = el('button', { type: 'button', className: 'ctrl-btn num', 'aria-expanded': 'false', 'aria-controls': 'cov-drawer', text: `${okLeagues}/${totalLeagues} 覆蓋 ▾` });
  const themeBtn = el('button', { type: 'button', className: 'ctrl-btn', text: document.documentElement.getAttribute('data-theme') === 'dark' ? '淺色瓷白' : '深色終端' });

  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (dark) { document.documentElement.removeAttribute('data-theme'); themeBtn.textContent = '深色終端'; }
    else { document.documentElement.setAttribute('data-theme', 'dark'); themeBtn.textContent = '淺色瓷白'; }
  });

  const covDrawer = el('div', { id: 'cov-drawer', className: 'cov-drawer', hidden: true });
  if (cov?.leagues) {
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
    covBtn.textContent = open ? `${okLeagues}/${totalLeagues} 覆蓋 ▾` : `${okLeagues}/${totalLeagues} 覆蓋 ▴`;
  });

  container.appendChild(
    el('div', { className: 'masthead-inner' }, [
      el('div', { className: 'logo-wrap' }, [
        el('span', { className: 'logo-mark', 'aria-hidden': 'true', text: 'MQ' }),
        el('div', { className: 'logo-text' }, [
          el('h1', { className: 'logo-title', text: '麻糬足球研究終端' }),
          el('div', { className: 'logo-sub', text: `${meta.periodDate || '—'} · V1 獨立模型` }),
        ]),
      ]),
      el('div', { className: 'head-controls' }, [covBtn, themeBtn]),
    ])
  );
  container.appendChild(covDrawer);
}

function renderIndexBoard(container, data, extraError = null) {
  clearNode(container);
  const meta = data.meta || {};
  const picks = data.todayPicks || [];
  const rev = data.latestReview;

  const wall = data.reviewWall;
  const revLbl = wall
    ? `檢討牆 (${wall.summary.hits}/${wall.summary.decided}${wall.summary.pendingMatches > 0 ? ` · 待${wall.summary.pendingMatches}` : ''})`
    : '檢討牆 (0/0)';
  const revBtn = el('button', { type: 'button', className: 'review-inline-btn', text: `${revLbl} ▾` });
  revBtn.addEventListener('click', () => {
    const rwBtn = document.getElementById('rw-main-toggle');
    if (rwBtn && rwBtn.getAttribute('aria-expanded') !== 'true') rwBtn.click();
    document.getElementById('review-wall-root')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const children = [
    el('div', { className: 'index-top' }, [
      el('span', { className: 'live-dot num', text: `${meta.lockStatusLabel || '待核'} ${picks.length} 場 · 截至 ${meta.dataAsOfTaipei || '—'}` }),
      revBtn,
    ]),
  ];

  if (extraError) {
    children.push(el('div', { className: 'err-strip', role: 'alert', text: `讀取異常（${extraError}）。沿用上次健康快照（真實時間：${meta.publishedAtTaipei || '未知'}），絕不誤判為今日無場。` }));
  } else if (meta.concentrationRisk?.triggered) {
    children.push(el('div', { className: 'conc-strip' }, [el('span', { text: '⚠' }), el('span', { text: meta.concentrationRisk.message })]));
  } else if (meta.publicState === 'partial' || meta.publicState === 'stale') {
    children.push(el('div', { className: 'conc-strip' }, [el('span', { text: '!' }), el('span', { text: meta.statusReason })]));
  }

  if (picks.length > 0) {
    for (const p of picks) {
      const code = String(p.rank).padStart(2, '0');
      const edgePp = p.marketSummary?.primaryEdgePp;
      const edgeStr = typeof edgePp === 'number' && Number.isFinite(edgePp) ? `去水 ${edgePp >= 0 ? '+' : ''}${edgePp.toFixed(1)}pp` : '首選缺盤';
      const row = el('button', { type: 'button', className: 'index-row' }, [
        el('span', { className: 'idx-num', text: code }),
        el('div', { className: 'idx-match' }, [
          el('div', { className: 'idx-teams', text: `${p.homeName} 對 ${p.awayName}` }),
          el('div', { className: 'idx-meta', text: `${p.competitionName} · ${p.kickoffTaipei} · 角${fmtNum(p.corners.mean, 1)}(${p.corners.rangeText})` }),
        ]),
        el('div', { className: 'idx-pick' }, [
          el('div', { className: 'idx-pick-main', text: `${p.primaryMarket} · ${fmtPct(p.primaryProb, 1)}` }),
          el('div', { className: 'idx-pick-sub', text: edgeStr }),
        ]),
      ]);
      row.addEventListener('click', () => document.getElementById(`qcard-${p.rank}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      children.push(row);
    }
  } else {
    children.push(el('div', { style: 'padding:12px;font-size:0.82rem;color:var(--ink-2);', text: meta.statusReason || '本期無正式入選場次。' }));
  }

  container.appendChild(el('div', { className: 'index-board' }, children));
}

function renderQuantCards(container, data) {
  clearNode(container);
  for (const p of data.todayPicks || []) {
    const code = String(p.rank).padStart(2, '0');
    const fs = getFormSummary(p);
    const inM = p.details?.inModel || {};
    const ref = p.details?.referenceOnly || {};
    const ms = p.marketSummary || {};
    const st = inM.stats || [];
    const cs = inM.cornerSampling || {};

    const modelPct = p.primaryProb * 100;
    const fairPct = typeof ms.primaryFairProb === 'number' ? ms.primaryFairProb * 100 : null;
    const edgePp = ms.primaryEdgePp;
    const hasEdge = typeof edgePp === 'number' && Number.isFinite(edgePp);
    const edgeStr = hasEdge ? `${edgePp >= 0 ? '+' : ''}${edgePp.toFixed(1)}pp` : '缺盤';
    const cardEdgeCls = !hasEdge ? '' : edgePp >= 0 ? 'edge-pos' : 'edge-neg';
    const badgeCls = !hasEdge ? 'muted' : edgePp >= 0 ? 'pos' : 'neg';

    // 4-Pill Segmented Inspector
    const inspDrawer = el('div', { className: 'insp-drawer', hidden: true });
    const panels = {
      odds: () => [
        kvTable([
          ['盤口業者', ms.bookmaker ? `${ms.bookmaker}（${ms.quotedAtNote}）` : '首選缺盤'],
          ['1X2 十進位', ms.threeWayOdds ? ms.threeWayOdds.map((x) => x.toFixed(2)).join(' / ') : '無'],
          ['大 2.5 / 小 2.5', ms.ou25Odds ? ms.ou25Odds.map((x) => x.toFixed(2)).join(' / ') : '無'],
          ['首選去水 / 差值', fairPct != null ? `${fairPct.toFixed(2)}% / ${edgeStr}（非獲利率）` : '首選缺盤'],
          ['三向市場對照', ms.threeWayDivergence ? (ms.threeWayDivergence.divergent ? `分歧（模型${ms.threeWayDivergence.modelTop} vs 市場${ms.threeWayDivergence.marketTop}）` : `一致（${ms.threeWayDivergence.modelTop}）`) : '無完整三向盤'],
        ]),
      ],
      corners: () => [
        kvTable([
          ['主隊主場角球均值', inM.corners ? `${fmtNum(inM.corners[0], 2)}（樣本 ${cs.homeCovered ?? '?'}/${cs.homeEligible ?? '?'}）` : '待核'],
          ['客隊客場角球均值', inM.corners ? `${fmtNum(inM.corners[1], 2)}（樣本 ${cs.awayCovered ?? '?'}/${cs.awayEligible ?? '?'}）` : '待核'],
          ['預期總角球 μ', `${fmtNum(p.corners.mean, 2)} 顆`],
          ['10%–90% 中央區間', `${p.corners.rangeText} 顆（獨立 Poisson，不進首選）`],
        ]),
      ],
      form: () => [
        ref.recentForm?.home && fs?.home ? matchTable(`主隊 ${p.homeName}`, ref.recentForm.home, fs.home) : el('div', { text: '主隊近況待核' }),
        ref.recentForm?.away && fs?.away ? matchTable(`客隊 ${p.awayName}`, ref.recentForm.away, fs.away) : el('div', { text: '客隊近況待核' }),
      ],
      v1: () => [
        kvTable([
          ['主隊主場 [場,進,失]', st.length === 6 ? `${st[0]}場 · 進${st[1]} / 失${st[2]}` : '待核'],
          ['客隊客場 [場,進,失]', st.length === 6 ? `${st[3]}場 · 進${st[4]} / 失${st[5]}` : '待核'],
          ['先驗平滑 (5場)', inM.priors ? `主 ${inM.priors[0]} / 客 ${inM.priors[1]}` : '1.5 / 1.2'],
          ['模型進球均值 λ主/λ客', `${fmtNum(p.modelLambdas.home, 3)} / ${fmtNum(p.modelLambdas.away, 3)}（非 xG）`],
          ['比分眾數（≠勝率）', `${p.modeScore}（${fmtPct(inM.modeScoreProb, 1)}）`],
          ['主要未定疑點', p.keyRisk?.factor || '先發未公布'],
        ]),
        ...(p.details?.sources || []).slice(0, 3).map((s) =>
          el('div', { style: 'font-size:0.74rem;overflow-wrap:anywhere;' }, [
            `[${s.provider}] `,
            s.url ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: `${s.fieldName} ↗` }) : s.fieldName,
          ])
        ),
      ],
    };

    let activeKey = null;
    const tabBtns = [];
    const tabDefs = [
      ['odds', '國際賠率', edgeStr],
      ['corners', '角球區間', `${fmtNum(p.corners.mean, 1)}(${p.corners.rangeText})`],
      ['form', '近5場明細', '逐場'],
      ['v1', 'V1 輸入', `λ${fmtNum(p.modelLambdas.home + p.modelLambdas.away, 1)}`],
    ];
    const inspBar = el(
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
    );

    const body = el('div', { className: 'qc-body' }, [
      el('div', { className: 'hero-quant' }, [
        el('div', { className: 'ring-panel' }, [
          buildDualRingSvg(modelPct, fairPct, p.primaryMarket),
          el('div', { className: 'ring-legend' }, [
            el('div', { text: `外環模型 ${modelPct.toFixed(1)}%` }),
            el('div', { text: fairPct != null ? `內環去水 ${fairPct.toFixed(1)}%` : '內環首選缺盤' }),
          ]),
        ]),
        el('div', { className: 'bars-panel' }, [
          el('div', { className: 'bars-head' }, [
            el('strong', { text: '勝和負三向分布' }),
            el('span', { text: `三向最高：${p.threeWayTop}` }),
          ]),
          ...[
            [`主勝 ${p.homeName}`, p.displayPctThreeWay.home, 'var(--bar-h)'],
            ['和局', p.displayPctThreeWay.draw, 'var(--bar-d)'],
            [`客勝 ${p.awayName}`, p.displayPctThreeWay.away, 'var(--bar-a)'],
          ].map(([name, pct, color]) =>
            el('div', { className: 'p-row' }, [
              el('div', { className: 'p-row-lbl' }, [el('span', { text: name }), el('span', { text: `${pct}%` })]),
              el('div', { className: 'p-track' }, [el('div', { className: 'p-fill', style: `width:${pct}%;background:${color};` })]),
            ])
          ),
          el('div', { className: 'lambda-strip' }, [
            el('span', { text: `大2.5 ${fmtPct(p.probs.over25, 1)} / 小 ${fmtPct(p.probs.under25, 1)}` }),
            el('span', { text: `眾數 ${p.modeScore} · λ ${fmtNum(p.modelLambdas.home, 2)}/${fmtNum(p.modelLambdas.away, 2)}` }),
          ]),
        ]),
      ]),

      fs
        ? el('div', { className: 'form-pair' }, [
            el('div', { className: 'form-mini-card' }, [
              el('div', { className: 'fmc-top' }, [
                el('span', { className: 'fmc-name', text: `主 · ${p.homeName}` }),
                el('span', { className: 'fmc-tag', text: `近${fs.home.sampleCount}場（未進V1）` }),
              ]),
              el('div', { className: 'fmc-stats' }, [
                el('span', { className: 'fmc-wdl', text: fs.home.wdlText }),
                el('span', { className: 'fmc-goals', text: `進${fs.home.gf} 失${fs.home.ga}` }),
              ]),
              seqChips(fs.home.wdlSeq),
            ]),
            el('div', { className: 'form-mini-card' }, [
              el('div', { className: 'fmc-top' }, [
                el('span', { className: 'fmc-name', text: `客 · ${p.awayName}` }),
                el('span', { className: 'fmc-tag', text: `近${fs.away.sampleCount}場（未進V1）` }),
              ]),
              el('div', { className: 'fmc-stats' }, [
                el('span', { className: 'fmc-wdl', text: fs.away.wdlText }),
                el('span', { className: 'fmc-goals', text: `進${fs.away.gf} 失${fs.away.ga}` }),
              ]),
              seqChips(fs.away.wdlSeq),
            ]),
          ])
        : null,

      inspBar,
      inspDrawer,
    ]);

    const foldBtn = el('button', { type: 'button', className: 'qc-fold-btn', 'aria-expanded': 'true', text: '收合 ▴' });
    foldBtn.addEventListener('click', () => {
      const open = foldBtn.getAttribute('aria-expanded') === 'true';
      foldBtn.setAttribute('aria-expanded', String(!open));
      body.hidden = open;
      foldBtn.textContent = open ? '展開 ▾' : '收合 ▴';
    });

    container.appendChild(
      el('article', { id: `qcard-${p.rank}`, className: `quant-card ${cardEdgeCls}` }, [
        el('div', { className: 'qc-head' }, [
          el('div', { className: 'qc-head-main' }, [
            el('div', { className: 'qc-kicker' }, [
              el('span', { className: 'idx-num', text: code }),
              el('span', { className: 'num', text: `${p.competitionName} · ${p.kickoffTaipei} 台北` }),
              el('span', { className: `edge-badge ${badgeCls}`, text: `去水差 ${edgeStr}` }),
            ]),
            el('div', { className: 'qc-title' }, [
              `${p.homeName}（主）`,
              el('span', { className: 'vs', text: '對' }),
              `${p.awayName}（客）`,
            ]),
            el('div', { className: 'qc-venue', text: `${p.homeNameEn || ''} vs ${p.awayNameEn || ''} · ${p.venue} · ${p.lineupStatus}` }),
          ]),
          foldBtn,
        ]),
        body,
      ])
    );
  }
}

function renderReviewWall(container, data) {
  if (!container) return;
  clearNode(container);

  const wall = data.reviewWall || {
    summary: {
      hits: 0,
      decided: 0,
      hitRateText: '尚無樣本',
      settledBatches: 0,
      settledMatches: 0,
      pendingBatches: (data.todayPicks || []).length > 0 ? 1 : 0,
      pendingMatches: (data.todayPicks || []).length,
    },
    batches: [],
  };

  const s = wall.summary;
  const cue = el('span', { className: 'rw-cue', text: '收合 ▴' });
  const headBtn = el('button', { id: 'rw-main-toggle', type: 'button', className: 'rw-head', 'aria-expanded': 'true', 'aria-controls': 'rw-main-body' }, [
    el('span', { className: 'rw-head-left' }, [
      el('span', { className: 'rw-title', text: '檢討牆' }),
      el('span', {
        className: 'rw-scope-tag',
        text: s.decided > 0 ? `已判 ${s.decided} 中 ${s.hits}（${s.hitRateText}）${s.pendingMatches > 0 ? ` · 待${s.pendingMatches}` : ''}` : `待結算 ${s.pendingMatches} 場 · 公開近批`,
      }),
    ]),
    cue,
  ]);

  const kpiGrid = el('div', { className: 'rw-kpi-grid' }, [
    el('div', { className: 'rw-kpi-tile' }, [
      el('span', { className: 'rw-kpi-lbl', text: '累計' }),
      el('span', { className: 'rw-kpi-val teal', text: `${s.hits}/${s.decided} 中` }),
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
      el('span', { className: 'rw-kpi-val amber', text: `${s.pendingBatches} 批` }),
      el('span', { className: 'rw-kpi-sub', text: `${s.pendingMatches} 場` }),
    ]),
  ]);

  const dateList = el('div', { className: 'rw-date-list' });
  const batches = wall.batches || [];
  batches.forEach((batch, batchIdx) => {
    const defaultOpenBatch = batchIdx === 0;
    const bCue = el('span', { className: 'rw-date-cue', text: defaultOpenBatch ? '收合 ▴' : '展開 ▾' });
    const bBody = el('div', { className: 'rw-batch-body', hidden: !defaultOpenBatch });

    for (const item of batch.items || []) {
      const mDetail = el('div', { className: 'rw-match-detail', hidden: true }, [
        el('div', { className: 'num', text: `開球：${item.officialKickoffTaipei}（${item.kickoffLabel || '賽前排定'}）· 比分 ${item.scoreText}` }),
        el('div', { className: 'num', text: `原選：${item.primaryMarket}（${fmtPct(item.primaryProb, 1)}）· 角球 ${item.cornersText}` }),
        el('div', { text: `事實與偏差：${item.deviationText}` }),
        el('div', { text: `下一驗證：${item.nextTestSummary || '待完場建立'}` }),
        item.evidenceUrl
          ? el('div', {}, ['來源證據：', el('a', { href: item.evidenceUrl, target: '_blank', rel: 'noopener noreferrer', text: '查看官方／公開紀錄 ↗' })])
          : null,
      ]);

      const pillCls = item.resultBadge === '命中' ? 'hit' : item.resultBadge === '失誤' ? 'miss' : 'wait';
      const inlineScore = item.scoreText && !String(item.scoreText).includes('待完場') ? ` · 比分 ${item.scoreText}` : '';
      const mBtn = el('button', { type: 'button', className: 'rw-match-btn', 'aria-expanded': 'false' }, [
        el('div', { className: 'rw-match-left' }, [
          el('div', { className: 'rw-match-name', text: `#${item.rank} ${item.homeName} 對 ${item.awayName}` }),
          el('div', { className: 'rw-match-sub', text: `${item.competitionName} · 原選 ${item.primaryMarket} (${fmtPct(item.primaryProb, 1)})${inlineScore}` }),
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

  const body = el('div', { id: 'rw-main-body', className: 'rw-body', hidden: false }, [
    kpiGrid,
    el('div', { className: 'rw-helper', text: '點每場可展開完整 90 分鐘檢討與來源證據（公開站僅列當期與最近結算批，完整跨期台帳保留於私有研究端）' }),
    dateList,
  ]);

  headBtn.addEventListener('click', () => {
    const open = headBtn.getAttribute('aria-expanded') === 'true';
    headBtn.setAttribute('aria-expanded', String(!open));
    body.hidden = open;
    cue.textContent = open ? '展開 ▾' : '收合 ▴';
  });

  container.appendChild(el('div', { className: 'review-wall' }, [headBtn, body]));
}

function renderPreview(container, previewList, { isOffDay = false } = {}) {
  clearNode(container);
  const list = previewList || [];
  const count = list.length;
  const v1Count = list.filter((x) => Boolean(x.v1Preview)).length;
  const nextPeriod = list.map((x) => x.targetPeriodDate).filter(Boolean).sort()[0] || null;

  const cue = el('span', { className: 'num', style: 'font-size:0.75rem;color:var(--brand);font-weight:700;', text: '收合 ▴' });
  const btn = el('button', { type: 'button', className: 'preview-trigger', 'aria-expanded': 'true', 'aria-controls': 'preview-drawer' }, [
    el('span', { style: 'font-weight:800;font-size:0.88rem;' }, [
      v1Count > 0 ? `下一輪自動預研 · 前 ${Math.min(5, v1Count)} 暫排（共 ${count} 場）` : `下一輪預研（${count} 場）`,
      el('span', { style: 'margin-left:6px;font-size:0.72rem;color:var(--amber);font-weight:700;', text: '未鎖，不計績效' }),
    ]),
    cue,
  ]);

  const drawer = el('div', { id: 'preview-drawer', hidden: false });
  if (count === 0) {
    drawer.appendChild(el('div', { style: 'padding:10px 12px;border-top:1px solid var(--border);font-size:0.78rem;color:var(--ink-2);', text: '目前無已核實之下一輪賽程（休賽或待官方公告）。' }));
  } else {
    drawer.appendChild(
      el('div', {
        className: 'preview-substrip',
        text: isOffDay && nextPeriod
          ? `今日八大賽事休賽，系統已自動搶先試算下一輪（最近開打期別 ${nextPeriod} 將於當日台北 06:00 自動正式鎖單）。`
          : `以下為下一輪 V1 自動試算暫排（僅供預研，未鎖定、不計績效；正式鎖單依各期當日 06:00 為準）。`,
      })
    );

    drawer.appendChild(
      el(
        'div',
        { className: 'preview-grid' },
        list.map((item) => {
          const vp = item.v1Preview;
          const isTop5 = item.previewRank != null && item.previewRank <= 5;
          const rf = item.recentFormSummary;

          const kids = [
            el('div', { className: 'pv-head' }, [
              el('div', { className: 'pv-kicker' }, [
                item.previewRank != null ? el('span', { className: 'pv-rank', text: `#${String(item.previewRank).padStart(2, '0')}` }) : null,
                el('span', { text: `${item.competitionName} · ${item.kickoffTaipei} 台北` }),
                item.targetPeriodDate ? el('span', { text: `· ${item.targetPeriodDate}期` }) : null,
              ]),
              vp
                ? el('span', { className: 'pv-pick-pill', text: `${vp.primaryMarket} · ${fmtPct(vp.primaryProb, 1)}` })
                : el('span', { style: 'color:var(--amber);font-weight:700;font-size:0.72rem;', text: '待補樣本' }),
            ]),
            el('div', { className: 'pv-teams', text: `${item.homeName}（主）對 ${item.awayName}（客）` }),
          ];

          if (vp) {
            kids.push(
              el('div', { className: 'pv-metrics' }, [
                el('div', { className: 'pv-metric-box' }, [
                  el('div', { className: 'pv-metric-lbl', text: '主 / 和 / 客' }),
                  el('div', { className: 'pv-metric-val', text: `${vp.displayPctThreeWay.home}/${vp.displayPctThreeWay.draw}/${vp.displayPctThreeWay.away}%` }),
                ]),
                el('div', { className: 'pv-metric-box' }, [
                  el('div', { className: 'pv-metric-lbl', text: '大 2.5 / 小 2.5' }),
                  el('div', { className: 'pv-metric-val', text: `${fmtPct(vp.probs.over25, 1)} / ${fmtPct(vp.probs.under25, 1)}` }),
                ]),
                el('div', { className: 'pv-metric-box' }, [
                  el('div', { className: 'pv-metric-lbl', text: '角球（10–90%）' }),
                  el('div', { className: 'pv-metric-val', text: `${fmtNum(vp.corners.mean, 1)} (${vp.corners.rangeText})` }),
                ]),
              ])
            );
          }

          if (rf?.home && rf?.away) {
            kids.push(
              el('div', { className: 'pv-forms' }, [
                el('div', { className: 'pv-form-line' }, [
                  el('span', { text: `主近5 ${rf.home.wdlText}` }),
                  el('span', { text: `進${rf.home.gf}失${rf.home.ga}` }),
                ]),
                el('div', { className: 'pv-form-line' }, [
                  el('span', { text: `客近5 ${rf.away.wdlText}` }),
                  el('span', { text: `進${rf.away.gf}失${rf.away.ga}` }),
                ]),
              ])
            );
          } else {
            kids.push(
              el('div', { className: 'num', style: 'display:flex;justify-content:space-between;font-size:0.73rem;color:var(--ink-2);' }, [
                el('span', { text: `主 ${item.homeRecord || '待核'}` }),
                el('span', { text: `客 ${item.awayRecord || '待核'}` }),
              ])
            );
          }

          return el('div', { className: `preview-tile ${isTop5 ? 'top5' : ''}` }, kids);
        })
      )
    );
  }
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    drawer.hidden = open;
    cue.textContent = open ? '展開 ▾' : '收合 ▴';
  });
  container.appendChild(el('div', { className: 'preview-board' }, [btn, drawer]));
}

function renderFooter(container, meta) {
  clearNode(container);
  container.textContent = `${meta.editionId || '—'} · #${meta.snapshotShortHash || '—'} · ${meta.modelVersion || 'V1'} · Asia/Taipei 24h · 每日 06:00 自動更新 · 公開頁不含私人跨期台帳`;
}

function renderAllSections({ headerEl, summaryEl, reviewWallEl, cardsEl, previewEl, footerEl }, data, extraError = null) {
  const isOffDay = (data.todayPicks || []).length === 0;
  // 休賽日自動將「下一輪 V1 預研」置於檢討牆之前，打開首屏即見有效資訊；開賽日則以今日鎖單卡優先
  const desk = summaryEl?.parentElement;
  if (desk && reviewWallEl && cardsEl && previewEl) {
    if (isOffDay) {
      desk.insertBefore(previewEl, reviewWallEl);
      desk.insertBefore(cardsEl, footerEl);
    } else {
      desk.insertBefore(cardsEl, reviewWallEl);
      desk.insertBefore(previewEl, footerEl);
    }
  }

  renderMasthead(headerEl, data);
  renderIndexBoard(summaryEl, data, extraError);
  renderReviewWall(reviewWallEl, data);
  renderQuantCards(cardsEl, data);
  renderPreview(previewEl, data.preview || [], { isOffDay });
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
  els.summaryEl.appendChild(el('div', { className: 'index-board', style: 'padding:12px;', text: '正在載入最新公開鎖單快照…' }));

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
      els.summaryEl.appendChild(el('div', { className: 'index-board' }, [
        el('div', { className: 'err-strip', role: 'alert', text: `無法載入公開資料（${err.message}）；系統絕不將讀取錯誤誤報為「今日無場」。` }),
      ]));
    }
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* ignore registration error in sandboxed preview */ });
  }
}
