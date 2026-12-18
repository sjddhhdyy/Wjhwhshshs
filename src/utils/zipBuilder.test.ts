import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createZipArchive } from './zipBuilder';

test('creates valid PKZIP archive with local headers, central directory, and EOCD', () => {
  const hello = Buffer.from('مرحبا بالعالم M3U', 'utf8');
  const readme = Buffer.from('# Nabd M3U Player\nnpm run build\n', 'utf8');

  const zipBuf = createZipArchive([
    { name: 'src/hello.txt', data: hello },
    { name: 'README.md', data: readme },
  ]);

  // Verify local file header signature PK\x03\x04
  assert.equal(zipBuf.readUInt32LE(0), 0x04034b50);

  // Verify EOCD signature PK\x05\x06 at tail
  const eocdOffset = zipBuf.length - 22;
  assert.equal(zipBuf.readUInt32LE(eocdOffset), 0x06054b50);
  assert.equal(zipBuf.readUInt16LE(eocdOffset + 8), 2);
  assert.equal(zipBuf.readUInt16LE(eocdOffset + 10), 2);

  // Extract first entry payload and confirm round-trip data matches
  const method = zipBuf.readUInt16LE(8);
  const compSize = zipBuf.readUInt32LE(18);
  const nameLen = zipBuf.readUInt16LE(26);
  const payloadStart = 30 + nameLen;
  const payload = zipBuf.subarray(payloadStart, payloadStart + compSize);
  const extracted = method === 0 ? payload : zlib.inflateRawSync(payload);
  assert.deepEqual(extracted, hello);
});
