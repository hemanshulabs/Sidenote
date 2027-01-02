import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectPlatform } from '../web/src/data/platform.ts'

test('phones and tablets get no platform, because there is no installer', () => {
  assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36'), null)
  assert.equal(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), null)
  assert.equal(detectPlatform('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), null)
  assert.equal(detectPlatform('Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X)'), null)
  assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15', 5), null)
})

test('desktop detection is unchanged', () => {
  assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows')
  assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0)'), 'macos')
  assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0)', 0), 'macos')
  assert.equal(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)'), 'linux')
})

test('no user agent falls back to windows', () => {
  assert.equal(detectPlatform(''), 'windows')
})
