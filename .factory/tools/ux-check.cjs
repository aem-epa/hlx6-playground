#!/usr/bin/env node
/*
 * UX check helper: shoots the pages a change affects, before (main preview) and after (local aem up),
 * at three widths, and writes pictures, a pixel diff and report.json. It never fails on findings;
 * it exits 2 only when it cannot run.
 *
 * Usage: node .factory/tools/ux-check.cjs <path>... [--out /tmp/ux]
 *
 * Decisions:
 * - `aem up` gets --url with the main preview: without it aem-cli rejects the factory's schemeless git origin
 *   and the `factory/<uuid>` branch name (DNS label over 63 characters).
 * - The diff is drawn in Chromium's canvas from the two full-page shots (no extra packages): a pixel differs when
 *   a channel differs by more than 16; a size difference counts as differing; height is capped at 16384 px.
 * - report.json: { generatedAt, before, after, widths, pages: [{ path, slug, results: [{ width, before, after,
 *   diff: { image, percent } }] }] }. Console errors and failed requests are recorded on the after side only.
 * - If port 3000 is taken the helper exits 2 and leaves the other server alone.
 */
const fs = require('fs');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

const BEFORE_BASE = 'https://main--hlx6-playground--aem-epa.aem.page';
const AFTER_BASE = 'http://localhost:3000';
const PORT = 3000;
const WIDTHS = [1440, 768, 390];
const VIEWPORT_HEIGHT = 900;
const SERVER_WAIT_MS = 120000;
const LOAD_WAIT_MS = 30000;
const MAX_DIFF_HEIGHT = 16384;
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function fail(message) {
  console.error(`ux-check: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const paths = [];
  let out = '/tmp/ux';
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') {
      i += 1;
      if (!argv[i]) fail('--out needs a folder');
      out = argv[i];
    } else if (argv[i].startsWith('--out=')) {
      out = argv[i].slice(6);
    } else {
      paths.push(argv[i].startsWith('/') ? argv[i] : `/${argv[i]}`);
    }
  }
  return { paths, out };
}

const slugOf = (p) => (p === '/' ? 'index' : (p.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'index'));

function portInUse() {
  return new Promise((resolve) => {
    const socket = net.connect({ port: PORT, host: '127.0.0.1' });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
  });
}

let server = null;
let serverLog = '';
let serverExited = false;

function stopServer() {
  if (!server || serverExited) return Promise.resolve();
  const child = server;
  return new Promise((resolve) => {
    const kill = (signal) => {
      try { process.kill(-child.pid, signal); } catch (e) { /* already gone */ }
    };
    const timer = setTimeout(() => { kill('SIGKILL'); resolve(); }, 5000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    kill('SIGTERM');
  });
}

function stopServerSync() {
  if (server && !serverExited) {
    try { process.kill(-server.pid, 'SIGKILL'); } catch (e) { /* already gone */ }
  }
}

function startServer() {
  server = spawn('npx', ['aem', 'up', '--no-open', '--port', String(PORT), '--url', BEFORE_BASE], {
    cwd: REPO_ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const collect = (d) => { serverLog = (serverLog + d.toString()).slice(-4000); };
  server.stdout.on('data', collect);
  server.stderr.on('data', collect);
  server.on('exit', () => { serverExited = true; });
}

async function waitForServer() {
  const deadline = Date.now() + SERVER_WAIT_MS;
  while (Date.now() < deadline) {
    if (serverExited) return false;
    if (await portInUse()) return true;
    await new Promise((r) => { setTimeout(r, 500); });
  }
  return false;
}

function proxyOptions() {
  const raw = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (!raw) return undefined;
  const bypass = 'localhost,127.0.0.1,::1';
  try {
    const u = new URL(raw);
    const proxy = { server: `${u.protocol}//${u.host}`, bypass };
    if (u.username) proxy.username = decodeURIComponent(u.username);
    if (u.password) proxy.password = decodeURIComponent(u.password);
    return proxy;
  } catch (e) {
    return { server: raw, bypass };
  }
}

// Runs in the page: collects layout, block, section and image findings.
function inspectPage() {
  const describe = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    if (cls.length) s += `.${cls.slice(0, 3).join('.')}`;
    return s;
  };
  const rectOf = (r) => ({
    x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height),
  });
  const vw = document.documentElement.clientWidth;
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX !== 'visible') {
        const pr = p.getBoundingClientRect();
        if (pr.left >= -1 && pr.right <= vw + 1) return true;
      }
    }
    return false;
  };

  const overflowing = [];
  const clippedText = [];
  const skip = ['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE'];
  document.querySelectorAll('body *').forEach((el) => {
    if (skip.includes(el.tagName)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && cs.position !== 'fixed'
      && (r.right > vw + 1 || r.left < -1) && overflowing.length < 30 && !clippedByAncestor(el)) {
      overflowing.push({ selector: describe(el), rect: rectOf(r) });
    }
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
    if (ownText && clips && clippedText.length < 30 && el.clientWidth > 0
      && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
      clippedText.push({ selector: describe(el), text: ownText.slice(0, 80) });
    }
  });

  const blocks = [...document.querySelectorAll('[data-block-name]')].map((b) => {
    const r = b.getBoundingClientRect();
    const hasMedia = !!b.querySelector('img,picture,video,iframe,svg,canvas,input');
    return {
      name: b.dataset.blockName,
      status: b.dataset.blockStatus || null,
      empty: (!b.textContent.trim() && !hasMedia) || r.height === 0,
    };
  });
  const sections = [...document.querySelectorAll('[data-section-status]')].map((s, i) => ({
    index: i, status: s.dataset.sectionStatus,
  }));
  const imgs = [...document.querySelectorAll('img')];
  return {
    horizontalScroll: document.documentElement.scrollWidth > window.innerWidth,
    overflowing,
    clippedText,
    sections,
    blocks,
    brokenImages: imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => ({ src: i.currentSrc || i.src })),
    imagesWithoutAlt: imgs.filter((i) => !i.getAttribute('alt')).map((i) => ({
      src: i.currentSrc || i.src, alt: i.getAttribute('alt'),
    })),
  };
}

async function shootSide(browser, {
  url, width, base, out, withEvents,
}) {
  const side = { url, shots: [], timedOut: false };
  const context = await browser.newContext({ viewport: { width, height: VIEWPORT_HEIGHT }, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  if (withEvents) {
    side.consoleErrors = [];
    side.failedRequests = [];
    page.on('console', (m) => { if (m.type() === 'error') side.consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => side.consoleErrors.push(String(e.message || e)));
    page.on('requestfailed', (r) => side.failedRequests.push({ url: r.url(), failure: (r.failure() || {}).errorText }));
    page.on('response', (r) => { if (r.status() >= 400) side.failedRequests.push({ url: r.url(), status: r.status() }); });
  }
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    try {
      await page.waitForFunction(() => [...document.querySelectorAll('[data-section-status],[data-block-status]')]
        .every((e) => (e.dataset.sectionStatus || e.dataset.blockStatus) === 'loaded'), null, { timeout: LOAD_WAIT_MS });
    } catch (e) {
      side.timedOut = true;
    }
    await page.evaluate(async () => {
      const step = Math.max(window.innerHeight / 2, 300);
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => { setTimeout(r, 100); });
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1000);
    Object.assign(side, await page.evaluate(inspectPage));

    const viewport = `${base}-viewport.png`;
    const full = `${base}-full.png`;
    await page.screenshot({ path: path.join(out, viewport) });
    await page.screenshot({ path: path.join(out, full), fullPage: true });
    side.shots.push(viewport, full);
    const blocks = await page.$$('[data-block-name]');
    for (let i = 0; i < blocks.length; i += 1) {
      const name = await blocks[i].getAttribute('data-block-name');
      const box = await blocks[i].boundingBox();
      if (box && box.width > 0 && box.height > 0) {
        const file = `${base}-block-${i + 1}-${(name || 'block').replace(/[^a-zA-Z0-9-]+/g, '-')}.png`;
        try {
          await blocks[i].screenshot({ path: path.join(out, file) });
          side.shots.push(file);
        } catch (e) { /* element detached or not shootable: skip */ }
      }
    }
  } catch (e) {
    side.error = String(e.message || e).split('\n')[0];
  } finally {
    await context.close();
  }
  return side;
}

// Draws the diff in the browser: red where pixels differ over a faded "after" image.
async function drawDiff(browser, beforeFile, afterFile, outFile) {
  const page = await browser.newPage();
  try {
    const b64 = (f) => fs.readFileSync(f).toString('base64');
    const result = await page.evaluate(async ({ before, after, maxH }) => {
      const load = (data) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = `data:image/png;base64,${data}`;
      });
      const [a, b] = await Promise.all([load(before), load(after)]);
      const w = Math.max(a.width, b.width);
      const h = Math.min(Math.max(a.height, b.height), maxH);
      const pixels = (img) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        return { data: ctx.getImageData(0, 0, w, h).data, covered: (x, y) => x < img.width && y < img.height };
      };
      const pa = pixels(a);
      const pb = pixels(b);
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const octx = out.getContext('2d');
      const od = octx.createImageData(w, h);
      let diff = 0;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          let differs = !pa.covered(x, y) || !pb.covered(x, y);
          if (!differs) {
            for (let k = 0; k < 3; k += 1) {
              if (Math.abs(pa.data[i + k] - pb.data[i + k]) > 16) { differs = true; break; }
            }
          }
          if (differs) {
            diff += 1;
            od.data[i] = 255;
            od.data[i + 1] = 0;
            od.data[i + 2] = 0;
          } else {
            for (let k = 0; k < 3; k += 1) od.data[i + k] = 255 - (255 - pb.data[i + k]) * 0.3;
          }
          od.data[i + 3] = 255;
        }
      }
      octx.putImageData(od, 0, 0);
      return { percent: (diff / (w * h)) * 100, png: out.toDataURL('image/png').split(',')[1] };
    }, { before: b64(beforeFile), after: b64(afterFile), maxH: MAX_DIFF_HEIGHT });
    fs.writeFileSync(outFile, Buffer.from(result.png, 'base64'));
    return Math.round(result.percent * 100) / 100;
  } finally {
    await page.close();
  }
}

function summarize(p, r) {
  const a = r.after;
  const parts = [`${p.path} @${r.width}: diff ${r.diff.percent === null ? 'n/a' : `${r.diff.percent}%`}`];
  if (r.before.error) parts.push(`before ERROR ${r.before.error}`);
  if (a.error) {
    parts.push(`after ERROR ${a.error}`);
    return parts.join(', ');
  }
  parts.push(`sideways-scroll ${a.horizontalScroll ? 'yes' : 'no'}`);
  parts.push(`overflowing ${a.overflowing.length}`);
  parts.push(`clipped ${a.clippedText.length}`);
  parts.push(`broken-img ${a.brokenImages.length}`);
  parts.push(`no-alt ${a.imagesWithoutAlt.length}`);
  const bad = a.blocks.filter((b) => b.status !== 'loaded' || b.empty).length;
  parts.push(`blocks not loaded/empty ${bad}`);
  if (a.timedOut) parts.push('TIMED OUT waiting for load');
  parts.push(`console-errors ${a.consoleErrors.length}`);
  parts.push(`failed-requests ${a.failedRequests.length}`);
  return parts.join(', ');
}

async function main() {
  const { paths, out } = parseArgs(process.argv.slice(2));
  if (!paths.length) {
    console.error('Usage: node .factory/tools/ux-check.cjs <path>... [--out /tmp/ux]');
    process.exit(2);
  }
  let playwright;
  try {
    // eslint-disable-next-line global-require, import/no-unresolved
    playwright = require('playwright');
  } catch (e) {
    fail('cannot require("playwright"): rebuild the image from .factory/project/environment/Dockerfile');
  }
  if (!fs.existsSync(path.join(REPO_ROOT, 'node_modules', '@adobe', 'aem-cli'))) {
    fail('node_modules/@adobe/aem-cli is missing: run `npm ci --no-audit --no-fund` first');
  }
  if (await portInUse()) fail(`port ${PORT} is already in use; stop that server or free the port (the helper leaves it alone)`);
  fs.mkdirSync(out, { recursive: true });

  process.on('exit', stopServerSync);
  ['SIGINT', 'SIGTERM'].forEach((sig) => process.on(sig, () => { stopServerSync(); process.exit(130); }));

  let browser;
  const report = {
    generatedAt: new Date().toISOString(), before: BEFORE_BASE, after: AFTER_BASE, widths: WIDTHS, pages: [],
  };
  try {
    startServer();
    if (!await waitForServer()) {
      console.error(`ux-check: aem up did not start on port ${PORT}. Last output:\n${serverLog}`);
      process.exitCode = 2;
      return;
    }
    browser = await playwright.chromium.launch({ proxy: proxyOptions() });
    for (const p of paths) {
      const entry = { path: p, slug: slugOf(p), results: [] };
      report.pages.push(entry);
      for (const width of WIDTHS) {
        const base = `${entry.slug}-${width}`;
        /* eslint-disable no-await-in-loop */
        const before = await shootSide(browser, {
          url: `${BEFORE_BASE}${p}`, width, base: `${base}-before`, out,
        });
        const after = await shootSide(browser, {
          url: `${AFTER_BASE}${p}`, width, base: `${base}-after`, out, withEvents: true,
        });
        const diff = { image: null, percent: null };
        const bf = `${base}-before-full.png`;
        const af = `${base}-after-full.png`;
        if (before.shots.includes(bf) && after.shots.includes(af)) {
          try {
            diff.percent = await drawDiff(browser, path.join(out, bf), path.join(out, af), path.join(out, `${base}-diff.png`));
            diff.image = `${base}-diff.png`;
          } catch (e) {
            diff.error = String(e.message || e).split('\n')[0];
          }
        }
        /* eslint-enable no-await-in-loop */
        const result = {
          width, before, after, diff,
        };
        entry.results.push(result);
        console.log(summarize(entry, result));
      }
    }
  } catch (e) {
    console.error(`ux-check: ${e.stack || e}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    await stopServer();
    fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(`report: ${path.join(out, 'report.json')}`);
}

main().catch((e) => {
  console.error(`ux-check: ${e.stack || e}`);
  stopServerSync();
  process.exitCode = 2;
});
