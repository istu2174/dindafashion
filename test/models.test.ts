import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

test('every 3D model file is whole and its triangles point at real vertices', () => {
  const files = readdirSync('public/models')
  assert.deepEqual(files.sort(), ['abaya.bin', 'bawahan.bin', 'gamis.bin', 'outer.bin', 'tunik.bin'])
  for (const f of files) {
    const b = readFileSync(`public/models/${f}`)
    const n = b.readUInt32LE(0), t = b.readUInt32LE(4)
    assert.equal(b.length, 8 + n * 10 + t * 2 + n * 4, f)
    for (let i = 0; i < t; i++) assert.ok(b.readUInt16LE(8 + n * 10 + i * 2) < n, f)
  }
})
