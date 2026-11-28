'use strict';
const fs = require('node:fs/promises');
const { O_RDONLY, O_NONBLOCK, O_NOFOLLOW } = require('node:fs').constants;
const { randomUUID } = require('node:crypto');
const { readBounded, renameWithRetry } = require('./store.cjs');
const limit = 512 * 1024;
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const point = value => value && [value.x, value.y].every(n => Number.isFinite(n) && Math.abs(n) <= 1e9);

function clean(raw, boardKey) {
  if (raw?.version !== 1 || raw.boardKey !== boardKey) return null;
  const sides = {};
  for (const side of ['top', 'bottom']) {
    const entry = raw.sides?.[side];
    if (!entry || !hash(entry.documentKey) || !Number.isSafeInteger(entry.page) || entry.page < 0 || entry.page > 1e6 ||
        !Array.isArray(entry.points) || entry.points.length < 3 || entry.points.length > 1000 ||
        !entry.points.every(pair => point(pair?.board) && point(pair.image))) continue;
    const xy = ({ x, y }) => ({ x, y });
    sides[side] = {
      documentKey: entry.documentKey, page: entry.page,
      relativePath: typeof entry.relativePath === 'string' && entry.relativePath.length <= 4096 ? entry.relativePath : undefined,
      points: entry.points.map(pair => ({ board: xy(pair.board), image: xy(pair.image) })),
    };
  }
  return { version: 1, boardKey, enabled: raw.enabled === true, sides };
}

async function read(sidecar) {
  try {
    const handle = await fs.open(sidecar, O_RDONLY | (O_NONBLOCK ?? 0) | (O_NOFOLLOW ?? 0));
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > limit) throw new Error('Unreadable alignment file');
      const buffer = await readBounded(handle, stat.size, limit);
      return { value: JSON.parse(buffer.toString('utf8')) };
    } finally { await handle.close(); }
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function load(sidecar, key) {
  const existing = await read(sidecar);
  if (!existing) return null;
  if (existing.value?.version !== 1) throw new Error('Unsupported alignment version');
  return clean(existing.value, key);
}

async function save(sidecar, key, raw) {
  const record = clean(raw, key);
  if (!record) throw new Error('Invalid alignment');
  await load(sidecar, key); // Preserve files that this version cannot read, even if the renderer did not load them first.
  const temp = `${sidecar}.${randomUUID()}.tmp`;
  try {
    const handle = await fs.open(temp, 'wx', 0o600);
    try {
      await handle.writeFile(JSON.stringify(record) + '\n');
      await handle.sync();
    } finally { await handle.close(); }
    await renameWithRetry(fs, temp, sidecar);
  } finally { await fs.rm(temp, { force: true }); }
}

module.exports = { load, save };
