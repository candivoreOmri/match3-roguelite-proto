/* ============================================================================
   Match-3 Roguelite — BASE VARIANT (levels + per-level targets).
   Engine and power-ups are shared: ../shared/engine.js, ../shared/powerups.js
   (loaded before this file by index.html and by the deploy bundlers).
   This file owns: CONFIG (all balance knobs), the React UI, and bootstrap.
   ========================================================================== */
'use strict';

const CONFIG = {
  // Stamped into every telemetry record so balance passes only compare runs
  // played on the same rules. Bump when mechanics or targets change.
  BALANCE_VERSION: 21, // v21: draft rarity rework — cluster-normalized weights, upgrade weight boost, legendary slot
  SQUARE_BONUS_POINTS: 10,         // square bonus upgrade: flat points per square match
  CHOMPER_WRAP: true,  // edges wrap Pac-Man style; false = stay in place at edges

  // Remote telemetry sink (Supabase REST). Both empty = disabled; the game
  // always keeps its localStorage copy either way. Sends are fire-and-forget
  // and fail silently (e.g. inside the claude.ai artifact, where outbound
  // requests are blocked).
  TELEMETRY_ENDPOINT: 'https://dqrolnmswommvfsdwogf.supabase.co/rest/v1/telemetry',
  TELEMETRY_KEY: 'sb_publishable_C_G7S8iEfCnTtvWJdXxIrA_8YSuqAcG', // publishable key — safe to ship

  // Run structure
  LEVELS_PER_RUN: 6,
  DRAFT_OPTIONS: 3,                // 2 or 3 — also toggleable in the UI

  // Board
  BOARD_COLS: 7,
  BOARD_ROWS: 7,
  COLOURS: 5,
  MAX_BOARD: 10,                   // hard cap for the Expand power-up

  // Per level (indexed by level-1; clamps to the last entry).
  // Tuned against scripted playthroughs: naive play ≈ 4.7 pts/move unpowered,
  // ~100-200/level with an incoherent build, 900-4500/level with a coherent one.
  // L1 is a warm-up (~85% of naive rate); late levels assume a working build.
  // Tuned from play telemetry (menu → 📊 session stats), 30 logged levels:
  // player pts/move ≈ 9-16 (L1, one pick), ~17-33 (L2-3), ~20-38 (L4+ normal
  // builds), ~65-70 when a build clicks. Targets sit at ~70-85% of median
  // full-budget capacity so weak runs go to the wire and sloppy ones fail.
  // L1 eased 2026-08-16 from tester data (two newcomer losses at 81/83 vs 90);
  // L2-L6 validated by an 899/900 photo-finish run — leave them alone.
  MOVES_PER_LEVEL: [10, 12, 14, 14, 15, 16],
  SCORE_TARGETS: [80, 150, 240, 340, 550, 900],
  // Target scaling per colour count. Bot A/B (12 seeds, 12 moves, no picks):
  // 6-colour scoring pace ≈ 0.86× of 5-colour, with fewer lucky cascades.
  // Human telemetry logs `colours` per level — refine this from real runs.
  COLOUR_TARGET_SCALE: { 5: 1, 6: 0.85 },

  // Draft gating: strong (tier 2) power-ups only appear from this level on.
  // Legendaries (tier 3) never sit in the normal pool — from LEGENDARY_FROM_LEVEL
  // each draft has LEGENDARY_SLOT_CHANCE to dedicate one slot to a legendary.
  STRONG_POWERUPS_FROM_LEVEL: 3,
  LEGENDARY_FROM_LEVEL: 5,
  LEGENDARY_SLOT_CHANCE: 0.35,

  // Rarity: a pick's base weight is CLUSTER_WEIGHT_MASS / (available picks in
  // its cluster), clamped — big clusters stop flooding drafts, small ones
  // surface. Unlocked upgrade picks (boost/square/chomper families) get
  // UPGRADE_WEIGHT so investing in a parent actually shows you its upgrades.
  CLUSTER_WEIGHT_MASS: 10,
  WEIGHT_MIN: 0.6,
  WEIGHT_MAX: 2.0,
  UPGRADE_WEIGHT: 2,

  MERGE_BONUS_MOVES: 1,            // fusion energy: moves granted per special merge
  MOMENTUM_BASE: 5,                // 4+ matches needed to fill the momentum bar
  MOMENTUM_MIN: 2,                 // bar floor no matter how many stacks

  // Special piece spawn thresholds
  MATCH_4_SPAWNS: 'arrow',
  MATCH_5_SPAWNS: 'lightning',
  MATCH_SHAPE_SPAWNS: 'bomb',     // L or T shape

  // Power-up tuning
  BOMB_CHANCE_PER_PICK: 0.05,      // 5% per pick, cumulative
  SPECIAL_SPAWNER_CHANCE: 0.40,    // 40% chance on boosted-colour match, per pick
  FILL_UP_THRESHOLD: 40,           // boosted tiles matched per multiplier step
  LIFESAVER_BONUS_MOVES: 3,
  SNOWBALL_MOVES_PER_POINT: 2,     // snowball bonus grows +1 per this many moves
  XTRA_MOVE_TILES_PER_LEVEL: 5,
  COUNTDOWN_TIMER_START: 3,
  BLAST_RADIUS_BONUS: 1,           // extra rings added to bomb explosion, per pick
  MAX_BOMB_RADIUS: 3,
  SPAWN_WEIGHT_PER_PICK: 0.5,      // extra refill weight on boosted colours, per pick (base weight 1)
  TEMPO_MULT: 3,                   // first-match-of-level score multiplier
  CHEST_COUNT: 2,                  // chests dropped in at level start
  CHEST_POINTS: 30,                // chest reward when moves aren't scarce
  CHEST_MOVES: 2,                  // chest reward when running low on moves
  CHEST_LOW_MOVES: 4,              // "low" = this many moves left or fewer
  PINATA_TILES: 2,                 // piñata cells marked per level
  PINATA_HITS: 5,                  // clears over a piñata cell to crack it
  PINATA_POINTS: 50,               // payout per cracked piñata
  TRIPLE_TILES: 1,                 // triple-score cells marked per level
  TRIPLE_TILE_MULT: 3,             // whole-move multiplier when triggered

  // Draft weighting
  SYNERGY_CLUSTER_WEIGHT: 0.6,     // weight += this per already-picked power-up in the same cluster
  BOOST_SAME_COLOUR_CHANCE: 0.6,   // chance a new Colour boost offer re-rolls an existing colour

  // Safety / pacing
  AUTO_EXPLODE_MAX_ROUNDS: 1,      // auto-explode resolves in a single round per move:
                                   // specials spawned during that resolution wait for the next move
  MAX_CASCADES: 30,

  // Animation timings (ms)
  SWAP_MS: 150, POP_MS: 220, FALL_MS: 240, STEP_PAUSE: 40,
  FALL_MAX_MS: 400,      // cap for distance-scaled fall duration
  // Juice: staggered clear waves make cause-and-effect readable
  BOOM_STAGGER_MS: 35,   // per ring of distance from an explosion centre
  LINE_STAGGER_MS: 22,   // per cell along a row/column clear
  CHAIN_STAGGER_MS: 90,  // per chain-depth of triggered specials
  COMBO_CALLOUT_FROM: 2, // show "Combo ×N" from this cascade depth
};

/* ================================== UI ==================================== */
const h = htm.bind(React.createElement);

function useCellSize(cols) {
  const calc = () => Math.max(30, Math.min(56, Math.floor((Math.min(window.innerWidth, 520) - 28) / cols)));
  const [s, setS] = React.useState(calc);
  React.useEffect(() => {
    const f = () => setS(calc());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, [cols]);
  return s;
}

function buildChips(G) {
  const chips = [], byKey = new Map();
  for (const p of G.run.picks) {
    const def = POWERUPS[p.id];
    const k = p.id + (p.color !== undefined ? ':' + p.color : '');
    if (byKey.has(k)) byKey.get(k).count++;
    else { const ch = { key: k, def, pick: p, count: 1 }; byKey.set(k, ch); chips.push(ch); }
  }
  return chips;
}

function Toggle({ G }) {
  return h`<button className="toggle" onClick=${() => { G.opts.draftOptions = G.opts.draftOptions === 2 ? 3 : 2; G.render(); }}>
    Draft picks: <b>${G.opts.draftOptions}</b> (tap to switch)
  </button>`;
}

function ColourToggle({ G }) {
  return h`<button className="toggle" onClick=${() => { G.opts.colours = G.opts.colours === 5 ? 6 : 5; G.render(); }}>
    Colours: <b>${G.opts.colours}</b>${G.opts.colours === 6 ? h` <span className="dot bg5"></span>` : null} (tap to switch)
  </button>`;
}

function StatsPanel() {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [exported, setExported] = React.useState(false);
  const [dl, setDl] = React.useState(null);
  const [, bump] = React.useReducer(x => x + 1, 0);
  // On claude.ai the page can offer play data as a file download (much more
  // reliable than clipboard inside the artifact iframe). null = hide button.
  React.useEffect(() => {
    let live = true;
    if (window.claude && window.claude.use) {
      window.claude.use('downloads').then(ns => { if (live) setDl(ns); }).catch(() => {});
    }
    return () => { live = false; };
  }, []);
  const human = telemetryAll().filter(r => !r.fast);
  if (!human.length) return null;
  const rows = telemetrySummary();
  const [showRaw, setShowRaw] = React.useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(telemetryAll())); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch (e) { setShowRaw(true); } // clipboard blocked (e.g. embedded page) — show selectable JSON instead
  };
  const exportFile = async () => {
    try {
      await dl.save({
        filename: `match3-playdata-${new Date().toISOString().slice(0, 10)}.json`,
        data: JSON.stringify(telemetryAll()),
      });
      setExported(true); setTimeout(() => setExported(false), 2000);
    } catch (e) { /* declined / rate-limited — viewer's call, no retry */ }
  };
  return h`<div className="stats">
    <button className="toggle" onClick=${() => setOpen(!open)}>📊 Session stats — ${human.length} levels logged</button>
    ${open ? h`<div className="stats-body">
      <table>
        <thead><tr><th>Lv</th><th>plays</th><th>clear%</th><th>pts/move</th><th>avg score</th><th>target</th></tr></thead>
        <tbody>${rows.map(r => h`<tr key=${r.level}>
          <td>${r.level}</td><td>${r.plays}</td><td>${Math.round(r.clearRate * 100)}%</td>
          <td>${r.avgPtsPerMove}</td><td>${r.avgScore}</td><td>${r.target}</td>
        </tr>`)}</tbody>
      </table>
      <div className="stats-buttons">
        ${dl ? h`<button onClick=${exportFile}>${exported ? '✅ Exported' : '⬇️ Export play data'}</button>` : null}
        <button onClick=${copy}>${copied ? '✅ Copied' : 'Copy JSON'}</button>
        <button onClick=${() => { if (confirm('Clear all logged play data?')) { telemetryClear(); bump(); } }}>Clear</button>
      </div>
      ${showRaw ? h`<textarea className="rawdata" readOnly value=${JSON.stringify(telemetryAll())}
        onFocus=${e => e.target.select()} onClick=${e => e.target.select()}></textarea>` : null}
    </div>` : null}
  </div>`;
}

function MenuScreen({ G }) {
  const [seed, setSeed] = React.useState(() => String(1 + Math.floor(Math.random() * 999999999)));
  return h`<div className="screen menu">
    <h1>🍬 Match-3 Roguelite</h1>
    <p className="sub">Draft a power-up, clear the score target, survive ${CONFIG.LEVELS_PER_RUN} levels.</p>
    <div className="menu-box">
      <label>Seed <input value=${seed} onChange=${e => setSeed(e.target.value)} inputMode="numeric" /></label>
      <${Toggle} G=${G} />
      <${ColourToggle} G=${G} />
      <button className="primary" onClick=${() => G.newRun(parseInt(seed, 10) || 1)}>Start run</button>
    </div>
    <${StatsPanel} />
    <p className="hint">Swipe or tap two adjacent tiles to swap. Match 4 → ${SPECIAL_EMOJI[CONFIG.MATCH_4_SPAWNS]} arrow, 5 → ${SPECIAL_EMOJI[CONFIG.MATCH_5_SPAWNS]} bomb, L/T → ${SPECIAL_EMOJI[CONFIG.MATCH_SHAPE_SPAWNS]} lightning.</p>
  </div>`;
}

function ColorDot({ color }) {
  return h`<span className=${'dot bg' + color}></span>`;
}

function DraftScreen({ G }) {
  const chips = buildChips(G);
  return h`<div className="screen draft">
    <div className="draft-head">
      <h2>Level ${G.run.level} / ${CONFIG.LEVELS_PER_RUN}</h2>
      <${Toggle} G=${G} />
      <${ColourToggle} G=${G} />
    </div>
    <p className="sub">Pick a power-up — it lasts the whole run.</p>
    <div className="cards">
      ${G.offers.map((o, i) => {
        const def = POWERUPS[o.id];
        return h`<button className="card" key=${i} onClick=${() => G.pickOffer(i)}>
          <div className="card-icon">${def.icon}${o.color !== undefined ? h`<${ColorDot} color=${o.color} />` : null}</div>
          <div className="card-name">${def.name}${o.color !== undefined ? ` — ${COLOR_NAMES[o.color]}` : ''}</div>
          <div className="card-desc">${def.desc(o)}</div>
          <div className=${'card-tag ' + def.cluster}>${def.cluster}</div>
          ${def.tier === 3 ? h`<div className="card-tag legendary">⭐ legendary</div>` : null}
        </button>`;
      })}
    </div>
    ${chips.length ? h`<div className="build">
      <div className="build-title">Your build</div>
      <div className="chip-row">${chips.map(ch => h`<span className="chip" key=${ch.key} title=${ch.def.desc(ch.pick)}>
        ${ch.def.icon}${ch.pick.color !== undefined ? h`<${ColorDot} color=${ch.pick.color} />` : null}${ch.count > 1 ? h`<b>×${ch.count}</b>` : null}
      </span>`)}</div>
    </div>` : null}
    <div className="seedline">seed ${G.seed}</div>
  </div>`;
}

function Board({ G }) {
  const cell = useCellSize(G.cols);
  const [sel, setSel] = React.useState(null);
  const drag = React.useRef(null);

  const cellAt = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / cell);
    const r = Math.floor((e.clientY - rect.top) / cell);
    if (r < 0 || r >= G.rows || c < 0 || c >= G.cols) return null;
    return { r, c };
  };
  const onDown = e => {
    // a real pointer on the board means a human is playing — never leave
    // test fast-mode (skipped animations) on for them
    if (G.fast) { G.fast = false; G.render(); }
    const cl = cellAt(e);
    if (!cl) return;
    drag.current = { ...cl, x: e.clientX, y: e.clientY, fired: false };
  };
  const onMove = e => {
    const d = drag.current;
    if (!d || d.fired) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    const mag = Math.max(Math.abs(dx), Math.abs(dy));
    if (mag > cell * 0.35) {
      d.fired = true;
      let dir;
      // with Diagonal swap, a clearly diagonal drag maps to the diagonal neighbour
      if (G.mods.diagSwap && Math.min(Math.abs(dx), Math.abs(dy)) > mag * 0.55) {
        dir = [dy > 0 ? 1 : -1, dx > 0 ? 1 : -1];
      } else {
        dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? [0, 1] : [0, -1]) : (dy > 0 ? [1, 0] : [-1, 0]);
      }
      G.trySwap({ r: d.r, c: d.c }, { r: d.r + dir[0], c: d.c + dir[1] });
      setSel(null);
    }
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.fired) return;
    if (sel && !(sel.r === d.r && sel.c === d.c) && G.isSwappable(sel, { r: d.r, c: d.c })) { G.trySwap(sel, { r: d.r, c: d.c }); setSel(null); }
    else if (sel && sel.r === d.r && sel.c === d.c) setSel(null);
    else setSel({ r: d.r, c: d.c });
  };

  const bg = [], tiles = [], fx = [];
  for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) {
    const cellKey = K(r, c);
    bg.push(h`<div key=${'b' + r + '_' + c}
      className=${'bgcell' + (((r + c) % 2) ? ' alt' : '') + (G.marks.has(cellKey) ? ' mark' : '') + (G.pinatas.has(cellKey) ? ' pin' : '') + (G.triples.has(cellKey) ? ' tri' : '')}
      style=${{ transform: `translate(${c * cell}px,${r * cell}px)`, width: cell + 'px', height: cell + 'px' }}>
      ${G.marks.has(cellKey) ? '🔄' : ''}
    </div>`);
    const t = G.board[r][c];
    if (!t) continue;
    const y = (t.enter !== undefined ? t.enter : r) * cell;
    const isSel = sel && sel.r === r && sel.c === c;
    const isVol = (t.volatile || 0) > (G.moveNum || 0);
    const tileStyle = { transform: `translate(${c * cell}px,${y}px)`, width: cell + 'px', height: cell + 'px' };
    // falling tiles: duration scales with drop distance, spring easing lands with a bounce
    if (t.fallDist) tileStyle.transition = `transform ${G.fallDur(t.fallDist)}ms cubic-bezier(.22,.9,.28,1.4)`;
    tiles.push(h`<div key=${t.id} className="tile" style=${tileStyle}>
      <div className=${'tin ' + (t.chomper ? 'chomper' : t.chest ? 'chest' : 'bg' + t.color) + (t.pop ? ' pop ' + (t.popKind || 'match') : '') + (isSel ? ' sel' : '') + (t.special ? ' sp' : '') + (t.fresh ? ' fresh' : '') + (isVol ? ' vol' : '') + (t.wiggle ? ' wiggle' : '') + (t.cflash ? ' cflash' : '') + (t.chomp ? ' chomping' : '')}
        style=${t.pop && t.popDelay ? { animationDelay: t.popDelay + 'ms' } : null}>
        ${t.chomper ? h`<span className="spe">😬</span>` : null}
        ${t.chest ? h`<span className="spe">🎁</span>` : null}
        ${t.special ? h`<span className="spe">${t.special === 'arrow' ? (t.dir === 'h' ? '↔️' : '↕️') : SPECIAL_EMOJI[t.special]}</span>` : null}
        ${t.countdown !== null && t.special ? h`<span className="cd">${Math.max(0, t.countdown)}</span>` : null}
        ${(() => {
          // total value per piece: base 1 + colour boost (+ Special score when
          // this piece is a special, since specials always explode when cleared)
          const val = 1 + (G.mods.boosts[t.color] || 0) + (t.special ? G.mods.specialScore : 0);
          return val > 1 ? h`<span className=${'boostbadge' + (t.special && G.mods.specialScore ? ' gold' : '')}>${val}</span>` : null;
        })()}
      </div>
    </div>`);
  }
  const cellmarks = [];
  for (const [k, left] of G.pinatas) {
    const [r, c] = k.split(',').map(Number);
    cellmarks.push(h`<div key=${'p' + k} className="cellmark pinata"
      style=${{ left: c * cell + 'px', top: r * cell + 'px' }}>🪅<b>${left}</b></div>`);
  }
  for (const k of G.triples) {
    const [r, c] = k.split(',').map(Number);
    cellmarks.push(h`<div key=${'t' + k} className="cellmark triple"
      style=${{ left: c * cell + 'px', top: r * cell + 'px' }}>×${CONFIG.TRIPLE_TILE_MULT}</div>`);
  }
  for (const f of G.fx) {
    if (f.kind === 'part') {
      fx.push(h`<div key=${'f' + f.id} className=${'particle bg' + f.color}
        style=${{ left: (f.c + 0.5) * cell + 'px', top: (f.r + 0.5) * cell + 'px', '--dx': f.dx + 'px', '--dy': f.dy + 'px' }}></div>`);
      continue;
    }
    if (f.kind === 'wave') {
      const D = f.size * cell;
      fx.push(h`<div key=${'f' + f.id} className="wavefx"
        style=${{ left: (f.c + 0.5) * cell - D / 2 + 'px', top: (f.r + 0.5) * cell - D / 2 + 'px', width: D + 'px', height: D + 'px', animationDelay: (f.delay || 0) + 'ms' }}></div>`);
      continue;
    }
    fx.push(h`<div key=${'f' + f.id} className=${'fx ' + f.cls}
      style=${{ left: (f.c + 0.5) * cell + 'px', top: (f.r + 0.4) * cell + 'px' }}>${f.text}</div>`);
  }

  return h`<div className=${'board' + (G.shake ? ' shake' : '')}
    style=${{ width: G.cols * cell + 'px', height: G.rows * cell + 'px', '--shake-amp': (G.shake || 0) + 'px' }}
    onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerLeave=${onUp}>
    ${bg}${tiles}${cellmarks}${fx}
  </div>`;
}

function PowerBar({ G }) {
  const [info, setInfo] = React.useState(null);
  const chips = buildChips(G);
  if (!chips.length) return null;
  return h`<div className="powerbar">
    ${info !== null && chips[info] ? h`<div className="chip-info">${chips[info].def.desc(chips[info].pick)}${chips[info].def.id === 'fillup' ? ` — ${G.run.fillCount - CONFIG.FILL_UP_THRESHOLD * G.run.fillTriggers}/${CONFIG.FILL_UP_THRESHOLD}` : ''}${chips[info].def.id === 'momentum' ? ` — ${G.run.momentum || 0}/${Math.max(CONFIG.MOMENTUM_MIN, CONFIG.MOMENTUM_BASE - (chips[info].count - 1))}` : ''}</div>` : null}
    <div className="chip-row">
      ${chips.map((ch, i) => h`<button key=${ch.key}
        className=${'chip' + (ch.def.id === 'lifesaver' && G.run.lifesaverUsed ? ' used' : '') + (info === i ? ' active' : '')}
        onClick=${() => setInfo(info === i ? null : i)}>
        ${ch.def.icon}${ch.pick.color !== undefined ? h`<${ColorDot} color=${ch.pick.color} />` : null}${ch.count > 1 ? h`<b>×${ch.count}</b>` : null}
      </button>`)}
    </div>
  </div>`;
}

function FillupMeter({ G }) {
  if (!G.mods.fillup) return null;
  const progress = G.run.fillCount - CONFIG.FILL_UP_THRESHOLD * G.run.fillTriggers;
  const pct = Math.min(100, Math.round((progress / CONFIG.FILL_UP_THRESHOLD) * 100));
  return h`<div className="fillmeter" title="Fill-up: boosted tiles matched toward the next multiplier">
    <span className="fill-icon">🔋</span>
    <div className="fill-bar"><div className="fill-fill" style=${{ width: pct + '%' }}></div></div>
    <span className="fill-nums">${progress}/${CONFIG.FILL_UP_THRESHOLD}</span>
    <span className="fill-mult">×${G.run.multiplier}</span>
  </div>`;
}

function MomentumMeter({ G }) {
  const picks = G.run.picks.filter(p => p.id === 'momentum').length;
  if (!picks) return null;
  const need = Math.max(CONFIG.MOMENTUM_MIN, CONFIG.MOMENTUM_BASE - (picks - 1));
  const cur = Math.min(G.run.momentum || 0, need);
  const pct = Math.min(100, Math.round((cur / need) * 100));
  return h`<div className="fillmeter" title="Momentum: 4+ matches you make charge a bonus move">
    <span className="fill-icon">🚀</span>
    <div className="fill-bar"><div className="fill-fill mfill" style=${{ width: pct + '%' }}></div></div>
    <span className="fill-nums">${cur}/${need}</span>
    <span className="fill-mult">+1 👟</span>
  </div>`;
}

function SnowballMeter({ G }) {
  if (!G.run.picks.some(p => p.id === 'snowball')) return null;
  const per = CONFIG.SNOWBALL_MOVES_PER_POINT;
  const n = G.run.snowball || 0;
  const bonus = Math.ceil(n / per);
  const prog = (n + per - 1) % per; // moves banked toward the next +1
  return h`<div className="fillmeter" title="Snowball: bonus points on every match you make, growing all run">
    <span className="fill-icon">❄️</span>
    <div className="fill-bar"><div className="fill-fill sfill" style=${{ width: Math.round((prog / per) * 100) + '%' }}></div></div>
    <span className="fill-nums">${prog}/${per}</span>
    <span className="fill-mult">+${bonus}</span>
  </div>`;
}

function LevelScreen({ G }) {
  const pct = Math.min(100, Math.round((G.score / G.target) * 100));
  return h`<div className="screen level-screen">
    <div className="hud">
      <div className="hud-lv">Lv ${G.run.level}/${CONFIG.LEVELS_PER_RUN}</div>
      <div className="hud-score">
        <div className="bar"><div className="fill" style=${{ width: pct + '%' }}></div></div>
        <div className="nums">${G.score} / ${G.target}${G.run.multiplier > 1 ? h`<span className="mult"> ×${G.run.multiplier}</span>` : null}</div>
      </div>
      <div className=${'hud-moves' + (G.movesLeft <= 3 ? ' low' : '')}>👟 ${G.movesLeft}</div>
      ${G.fast ? h`<button className="fastbadge" title="Animations off (test mode) — tap to restore"
        onClick=${() => { G.fast = false; G.render(); }}>⏩</button>` : null}
    </div>
    <${FillupMeter} G=${G} />
    <${MomentumMeter} G=${G} />
    <${SnowballMeter} G=${G} />
    <div className=${'board-wrap' + (G.phase === 'level' && G.movesLeft <= 3 && G.movesLeft >= 1 ? ' danger d' + G.movesLeft : '')}><${Board} G=${G} /></div>
    <${PowerBar} G=${G} />
    <div className="callouts">${G.callouts.map(c => h`<div key=${c.id} className=${'callout ' + (c.cls || '')}>${c.text}</div>`)}</div>
    ${G.phase === 'clear' ? h`<div className="overlay">
      <div className="panel">
        <h2>✅ Level ${G.run.level} cleared!</h2>
        <p>${G.score} points — target was ${G.target}</p>
        <button className="primary" onClick=${() => G.continueRun()}>Next: draft a power-up</button>
      </div>
    </div>` : null}
  </div>`;
}

function EndScreen({ G }) {
  const win = G.phase === 'win';
  const chips = buildChips(G);
  const [copied, setCopied] = React.useState(false);
  const [showRaw, setShowRaw] = React.useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(telemetryAll())); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch (e) { setShowRaw(true); }
  };
  return h`<div className="screen end">
    <h1>${win ? '🏆 Run complete!' : '💀 Out of moves'}</h1>
    <div className="end-stats">
      <div><b>${win ? CONFIG.LEVELS_PER_RUN : G.run.level - 1}</b> levels cleared</div>
      <div><b>${G.run.totalScore}</b> total score</div>
      <div className="seedline">seed ${G.seed}</div>
    </div>
    ${chips.length ? h`<div className="build">
      <div className="build-title">Final build</div>
      <div className="chip-row">${chips.map(ch => h`<span className="chip" key=${ch.key} title=${ch.def.desc(ch.pick)}>
        ${ch.def.icon}${ch.pick.color !== undefined ? h`<${ColorDot} color=${ch.pick.color} />` : null}${ch.count > 1 ? h`<b>×${ch.count}</b>` : null}
      </span>`)}</div>
    </div>` : null}
    <div className="end-buttons">
      <button className="primary" onClick=${() => G.newRun(1 + Math.floor(Math.random() * 999999999))}>New run</button>
      <button onClick=${() => G.newRun(G.seed)}>Replay this seed</button>
    </div>
    <div className="end-export">
      <button onClick=${copy}>${copied ? '✅ Copied — send it to the designer!' : '📤 Copy my play data'}</button>
      ${showRaw ? h`<textarea className="rawdata" readOnly value=${JSON.stringify(telemetryAll())}
        onFocus=${e => e.target.select()} onClick=${e => e.target.select()}></textarea>` : null}
    </div>
  </div>`;
}

function App() {
  const [, force] = React.useReducer(x => x + 1, 0);
  const ref = React.useRef(null);
  if (!ref.current) {
    ref.current = new Game(() => force());
    // Debug / test handles (used by scripted verification, harmless in play)
    const G = ref.current;
    window.RL = {
      game: G, CONFIG, POWERUPS,
      telemetry: { all: telemetryAll, summary: telemetrySummary, clear: telemetryClear },
      cheat: {
        win() { G.score = G.target; G.checkLevelEnd(); G.render(); },
        addScore(n) { G.score += n; G.render(); },
        setMoves(n) { G.movesLeft = n; G.render(); },
        pick(id, color) { G.run.picks.push(color !== undefined ? { id, color } : { id }); G.computeMods(); G.render(); },
      },
    };
  }
  const G = ref.current;
  if (G.phase === 'menu') return h`<${MenuScreen} G=${G} />`;
  if (G.phase === 'draft') return h`<${DraftScreen} G=${G} />`;
  if (G.phase === 'win' || G.phase === 'loss') return h`<${EndScreen} G=${G} />`;
  return h`<${LevelScreen} G=${G} />`;
}

ReactDOM.createRoot(document.getElementById('root')).render(h`<${App} />`);
