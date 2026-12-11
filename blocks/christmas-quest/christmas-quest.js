const TILE = 32;
const COLS = 9; // maze cells; the tile grid is (2 * n + 1)
const ROWS = 6;
const VIEW_W = 9;
const VIEW_H = 7;
const SIGHT = 2.3;
const STEP_MS = 200;
const WALK_MS = 125;
const IDLE_MS = [375, 375, 375, 125, 375, 625];
const STAND_MS = 180;
const TREE_MS = 200;
const SANTA = {
  w: 40, h: 40, ax: 20, ay: 36,
};
const STAND = {
  w: 64, h: 64, ground: 62, sign: [10, 17, 44, 9],
};
const TREE = {
  w: 48, h: 56, ax: 24, ay: 53,
};
const DIRS = {
  down: { x: 0, y: 1, index: 0 },
  left: { x: -1, y: 0, index: 1 },
  right: { x: 1, y: 0, index: 2 },
  up: { x: 0, y: -1, index: 3 },
};
const KEYS = {
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
};
const FOG = '#0d1b2e';
const MAX_STANDS = 3;

function rng(seed) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

/** Builds the same maze every time: roads, stands at dead ends, border trees. */
function buildWorld() {
  const w = COLS * 2 + 1;
  const h = ROWS * 2 + 1;
  const road = Array.from({ length: h }, () => Array(w).fill(false));
  const rand = rng(2412);
  const seen = new Set(['1,1']);
  const stack = [[1, 1]];
  road[1][1] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && !seen.has(`${nx},${ny}`));
    if (next.length) {
      const [nx, ny, dx, dy] = next[Math.floor(rand() * next.length)];
      road[y + dy / 2][x + dx / 2] = true;
      road[ny][nx] = true;
      seen.add(`${nx},${ny}`);
      stack.push([nx, ny]);
    } else stack.pop();
  }

  const open = (x, y) => !!(road[y] && road[y][x]);
  const dist = Array.from({ length: h }, () => Array(w).fill(-1));
  dist[1][1] = 0;
  const queue = [[1, 1]];
  const deadEnds = [];
  while (queue.length) {
    const [x, y] = queue.shift();
    const around = Object.values(DIRS).filter((d) => open(x + d.x, y + d.y));
    if (around.length === 1 && dist[y][x] > 0 && !open(x, y - 1)) deadEnds.push([x, y]);
    around.forEach((d) => {
      if (dist[y + d.y][x + d.x] < 0) {
        dist[y + d.y][x + d.x] = dist[y][x] + 1;
        queue.push([x + d.x, y + d.y]);
      }
    });
  }
  deadEnds.sort((a, b) => dist[b[1]][b[0]] - dist[a[1]][a[0]]);
  const picks = [];
  deadEnds.forEach((c) => {
    const apart = picks.every((p) => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) >= 8);
    if (picks.length < MAX_STANDS && apart) picks.push(c);
  });
  picks.sort((a, b) => a[0] - b[0]);
  // the stand sits on the snow just north of its dead end, so Santa walks in front of it
  const stands = picks.map(([x, y]) => ({ x, y: y - 1, road: { x, y } }));

  const trees = [];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 1) {
      const edge = y > 0 && (x === 0 || x === w - 1);
      const nearStand = stands.some((s) => Math.abs(s.x - x) <= 2 && Math.abs(s.y - y) <= 2);
      if (edge && !nearStand && rand() < 0.6) trees.push({ x, y, row: trees.length % 2 });
    }
  }
  return {
    w, h, road, stands, trees,
  };
}

// open sides as 'NESW' flags; corner names in the tileset describe the open sides
function roadMask(world, x, y) {
  const at = (a, b) => !!(world.road[b] && world.road[b][a]);
  if (!at(x, y)) return '0000';
  return [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)].map(Number).join('');
}

const FULL_TILES = {
  '0101': 0,
  1010: 1,
  1100: 2,
  '0110': 3,
  '0011': 4,
  1001: 5,
};

function drawTile(ctx, img, mask, px, py) {
  const tile = (i, sx, sy, sw, sh) => ctx.drawImage(
    img,
    i * TILE + sx,
    sy,
    sw,
    sh,
    px + sx,
    py + sy,
    sw,
    sh,
  );
  if (mask in FULL_TILES) {
    tile(FULL_TILES[mask], 0, 0, TILE, TILE);
    return;
  }
  tile(6, 0, 0, TILE, TILE);
  // junctions and dead ends are assembled from halves of the straight tiles
  if (mask[0] === '1') tile(1, 0, 0, TILE, 18);
  if (mask[2] === '1') tile(1, 0, 14, TILE, 18);
  if (mask[3] === '1') tile(0, 0, 0, 18, TILE);
  if (mask[1] === '1') tile(0, 14, 0, 18, TILE);
}

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = new URL(`./${name}.png`, import.meta.url).href;
  });
}

function parse(block) {
  const ui = {};
  const stands = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    const key = cells[0]?.textContent.trim();
    if (!key) return;
    if (key.toLowerCase() === 'stand') {
      stands.push({
        label: cells[1]?.textContent.trim() || '',
        content: cells[2],
      });
    } else if (cells[1]) {
      ui[key] = cells[1].textContent.trim();
    }
  });
  return { ui, stands };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export default async function decorate(block) {
  const { ui, stands: authored } = parse(block);
  const world = buildWorld();
  const total = Math.min(authored.length, world.stands.length);
  block.textContent = '';
  if (!total) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const progress = el('p', 'cq-progress');
  const stage = el('div', 'cq-stage');
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  if (ui['Game label']) stage.setAttribute('aria-label', ui['Game label']);
  const canvas = el('canvas', 'cq-canvas');
  canvas.width = VIEW_W * TILE;
  canvas.height = VIEW_H * TILE;
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);

  const pad = el('div', 'cq-pad');
  const padButtons = [
    ['up', 'Move up', '▲'], ['left', 'Move left', '◀'], ['down', 'Move down', '▼'], ['right', 'Move right', '▶'],
  ].map(([dir, key, glyph]) => {
    const btn = el('button', `cq-pad-${dir}`);
    btn.type = 'button';
    if (ui[key]) btn.setAttribute('aria-label', ui[key]);
    btn.append(el('span', '', glyph));
    btn.firstChild.setAttribute('aria-hidden', 'true');
    pad.append(btn);
    return [dir, btn];
  });

  const popup = el('div', 'cq-popup');
  popup.setAttribute('aria-live', 'polite');
  const popupBody = el('div', 'cq-popup-body');
  const closeBtn = el('button', 'cq-close', ui.Close || '×');
  closeBtn.type = 'button';
  popup.append(popupBody, closeBtn);
  popup.hidden = true;

  const hint = el('p', 'cq-hint', ui.Hint);
  const complete = el('p', 'cq-complete', ui.Complete);
  complete.setAttribute('aria-live', 'polite');
  complete.hidden = true;

  const list = el('div', 'cq-list');
  if (ui['Stand list']) list.append(el('h2', '', ui['Stand list']));
  const items = el('ul');
  authored.slice(0, total).forEach((s) => {
    const li = el('li');
    if (s.content) li.append(...[...s.content.childNodes].map((n) => n.cloneNode(true)));
    items.append(li);
  });
  list.append(items);

  const board = el('div', 'cq-board');
  board.append(stage, complete, popup);
  block.append(progress, board, pad, hint, list);

  const found = new Set();
  const updateProgress = () => {
    progress.textContent = (ui.Progress || '{found} / {total}')
      .replace('{found}', found.size)
      .replace('{total}', total);
    complete.hidden = found.size < total;
  };
  updateProgress();

  let images;
  try {
    images = await Promise.all(['snowy-roads', 'santa-sprite-sheet', 'market-stands', 'christmas-trees'].map(loadImage));
  } catch (e) {
    stage.hidden = true;
    pad.hidden = true;
    hint.hidden = true;
    progress.hidden = true;
    return;
  }
  const [roads, santaImg, standsImg, treesImg] = images;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const santa = {
    x: 1, y: 1, tx: 1, ty: 1, t: 0, dir: 'down', moving: false, since: 0,
  };
  const explored = Array.from({ length: world.h }, () => Array(world.w).fill(false));
  const held = [];
  let active = -1;
  let dismissed = -1;

  const explore = (cx, cy) => {
    const r = Math.ceil(SIGHT);
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if (explored[y] && x >= 0 && x < world.w
          && (x - cx) ** 2 + (y - cy) ** 2 <= SIGHT ** 2) explored[y][x] = true;
      }
    }
  };
  explore(1, 1);

  const showPopup = (i) => {
    active = i;
    if (i < 0 || i === dismissed) {
      popup.hidden = true;
      return;
    }
    popupBody.textContent = '';
    const { content } = authored[i];
    if (content) {
      popupBody.append(...[...content.childNodes].map((n) => n.cloneNode(true)));
      popupBody.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    }
    popup.hidden = false;
    found.add(i);
    updateProgress();
  };

  const checkNearby = () => {
    const i = world.stands.findIndex((s, n) => n < total
      && Math.abs(s.x - santa.x) <= 1 && Math.abs(s.y - santa.y) <= 1);
    if (i !== active) {
      if (i < 0) dismissed = -1;
      showPopup(i);
    }
  };

  const close = () => {
    if (popup.hidden) return;
    dismissed = active;
    popup.hidden = true;
  };
  closeBtn.addEventListener('click', close);
  block.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  const press = (dir) => {
    if (!held.includes(dir)) held.push(dir);
  };
  const release = (dir) => {
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  };
  stage.addEventListener('keydown', (e) => {
    const dir = KEYS[e.key];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    press(dir);
  });
  stage.addEventListener('keyup', (e) => {
    const dir = KEYS[e.key];
    if (dir) release(dir);
  });
  stage.addEventListener('blur', () => { held.length = 0; });
  padButtons.forEach(([dir, btn]) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      press(dir);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, () => release(dir)));
    // keyboard activation of a focused button moves one step
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        press(dir);
      }
    });
    btn.addEventListener('keyup', (e) => {
      if (e.key === 'Enter' || e.key === ' ') release(dir);
    });
  });

  const canWalk = (x, y) => !!(world.road[y] && world.road[y][x]);

  const update = (dt, now) => {
    let left = dt;
    while (left > 0) {
      if (!santa.moving) {
        const dir = held[held.length - 1];
        if (!dir) break;
        if (santa.dir !== dir) santa.since = now;
        santa.dir = dir;
        const d = DIRS[dir];
        if (!canWalk(santa.x + d.x, santa.y + d.y)) break;
        santa.tx = santa.x + d.x;
        santa.ty = santa.y + d.y;
        santa.t = 0;
        santa.moving = true;
        santa.since = now;
      }
      const need = (1 - santa.t) * STEP_MS;
      if (left < need) {
        santa.t += left / STEP_MS;
        left = 0;
      } else {
        left -= need;
        santa.x = santa.tx;
        santa.y = santa.ty;
        santa.moving = false;
        explore(santa.x, santa.y);
        checkNearby();
      }
    }
  };

  const santaPos = () => {
    const px = santa.x + (santa.tx - santa.x) * (santa.moving ? santa.t : 0);
    const py = santa.y + (santa.ty - santa.y) * (santa.moving ? santa.t : 0);
    return { px, py };
  };

  const santaFrame = (now) => {
    const elapsed = now - santa.since;
    if (santa.moving) return { row: 1, frame: Math.floor(elapsed / WALK_MS) % 6 };
    if (reduceMotion.matches) return { row: 0, frame: 0 };
    let t = elapsed % IDLE_MS.reduce((a, b) => a + b, 0);
    let frame = 0;
    while (t >= IDLE_MS[frame]) {
      t -= IDLE_MS[frame];
      frame += 1;
    }
    return { row: 0, frame };
  };

  const draw = (now) => {
    const { px, py } = santaPos();
    const worldW = world.w * TILE;
    const worldH = world.h * TILE;
    const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
    const camX = clamp(px * TILE + TILE / 2 - canvas.width / 2, worldW - canvas.width);
    const camY = clamp(py * TILE + TILE / 2 - canvas.height / 2, worldH - canvas.height);
    ctx.fillStyle = FOG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-camX, -camY);

    const x0 = Math.max(Math.floor(camX / TILE) - 2, 0);
    const x1 = Math.min(Math.ceil((camX + canvas.width) / TILE) + 2, world.w);
    const y0 = Math.max(Math.floor(camY / TILE) - 2, 0);
    const y1 = Math.min(Math.ceil((camY + canvas.height) / TILE) + 2, world.h);
    const known = (x, y) => !!(explored[y] && explored[y][x]);

    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        if (known(x, y)) drawTile(ctx, roads, roadMask(world, x, y), x * TILE, y * TILE);
      }
    }

    const sprites = [];
    const loop = (ms, count = 6) => (reduceMotion.matches ? 0 : Math.floor(now / ms) % count);
    world.trees.forEach((t) => {
      if (!known(t.x, t.y)) return;
      sprites.push({
        ground: t.y * TILE + 30,
        draw: () => ctx.drawImage(
          treesImg,
          loop(TREE_MS) * TREE.w,
          t.row * TREE.h,
          TREE.w,
          TREE.h,
          t.x * TILE + TILE / 2 - TREE.ax,
          t.y * TILE + 30 - TREE.ay,
          TREE.w,
          TREE.h,
        ),
      });
    });
    const footX = px * TILE + TILE / 2;
    const footY = py * TILE + 24;
    world.stands.slice(0, total).forEach((s, i) => {
      if (!known(s.x, s.y)) return;
      const dx = s.x * TILE + TILE / 2 - STAND.w / 2;
      const dy = (s.y + 1) * TILE - STAND.ground;
      sprites.push({
        ground: (s.y + 1) * TILE,
        draw: () => {
          // a stand in front of Santa turns see-through so he is never hidden
          const hides = footY < (s.y + 1) * TILE
            && footX + SANTA.w / 2 > dx && footX - SANTA.w / 2 < dx + STAND.w
            && footY > dy && footY - SANTA.ay < dy + STAND.h;
          ctx.globalAlpha = hides ? 0.45 : 1;
          ctx.drawImage(
            standsImg,
            loop(STAND_MS) * STAND.w,
            i * STAND.h,
            STAND.w,
            STAND.h,
            dx,
            dy,
            STAND.w,
            STAND.h,
          );
          const [sx, sy, sw, sh] = STAND.sign;
          ctx.fillStyle = '#4a2a1a';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(authored[i].label, dx + sx + sw / 2, dy + sy + sh / 2 + 0.5, sw);
          ctx.globalAlpha = 1;
        },
      });
    });
    const { row, frame } = santaFrame(now);
    sprites.push({
      ground: footY,
      draw: () => ctx.drawImage(
        santaImg,
        (DIRS[santa.dir].index * 6 + frame) * SANTA.w,
        row * SANTA.h,
        SANTA.w,
        SANTA.h,
        Math.round(footX - SANTA.ax),
        Math.round(footY - SANTA.ay),
        SANTA.w,
        SANTA.h,
      ),
    });
    sprites.sort((a, b) => a.ground - b.ground).forEach((s) => s.draw());

    // fog of war: unexplored cells are hidden, explored but out of sight are dimmed
    const cx = Math.round(px);
    const cy = Math.round(py);
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        if (!known(x, y)) {
          ctx.fillStyle = FOG;
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        } else if ((x - cx) ** 2 + (y - cy) ** 2 > SIGHT ** 2) {
          ctx.fillStyle = 'rgba(13, 27, 46, 0.55)';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }
    ctx.restore();
  };

  const fit = () => {
    // the whole game, not just its width, must fit the viewport; fall back to a fractional scale
    // when even 1x is too small for a phone
    const fitW = block.clientWidth / canvas.width;
    const fitH = (window.innerHeight - 200) / canvas.height;
    const max = Math.max(1, Math.min(3, fitW, fitH));
    const scale = max >= 2 ? Math.floor(max) : Math.max(1, Math.min(fitW, max));
    canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  };
  fit();
  new ResizeObserver(fit).observe(block);
  window.addEventListener('resize', fit);

  let visible = false;
  let rafId = 0;
  let last = 0;
  const frame = (now) => {
    update(Math.min(now - last, 100), now);
    last = now;
    draw(now);
    rafId = requestAnimationFrame(frame);
  };
  const sync = () => {
    const run = visible && !document.hidden;
    if (run && !rafId) {
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    } else if (!run && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(block);
  document.addEventListener('visibilitychange', sync);
  draw(performance.now());
}
