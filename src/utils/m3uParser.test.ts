import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseM3UContent,
  serializePlaylistToM3U,
  filterChannels,
  getPlaylistGroups,
  isValidStreamUrl,
  isHlsUrl,
} from './m3uParser';

test('parses standard EXTM3U playlist with attributes and groups', () => {
  const sample = `#EXTM3U
#EXTINF:-1 tvg-id="ch1" tvg-name="الأخبار" tvg-logo="https://example.com/logo1.png" group-title="أخبار",قناة الأخبار الأولى
https://stream.example.com/live/news.m3u8
#EXTINF:120 group-title="أفلام",فيلم تجريبي, نسخة HD
https://cdn.example.com/movies/sample.mp4
`;

  const result = parseM3UContent(sample);
  assert.equal(result.errors.length, 0);
  assert.equal(result.channels.length, 2);

  assert.equal(result.channels[0].name, 'قناة الأخبار الأولى');
  assert.equal(result.channels[0].group, 'أخبار');
  assert.equal(result.channels[0].tvgId, 'ch1');
  assert.equal(result.channels[0].logo, 'https://example.com/logo1.png');
  assert.equal(result.channels[0].url, 'https://stream.example.com/live/news.m3u8');

  assert.equal(result.channels[1].name, 'فيلم تجريبي, نسخة HD');
  assert.equal(result.channels[1].group, 'أفلام');
  assert.equal(result.channels[1].duration, 120);
});

test('supports EXTGRP and raw stream URLs without EXTINF', () => {
  const sample = `#EXTM3U
#EXTGRP:رياضة
https://cdn.example.com/sports/channel1.m3u8
https://cdn.example.com/vod/clip.mp4
`;
  const result = parseM3UContent(sample);
  assert.equal(result.channels.length, 2);
  assert.equal(result.channels[0].group, 'رياضة');
  assert.equal(result.channels[0].name, 'channel1');
  assert.equal(result.channels[1].group, 'عام');
  assert.equal(result.channels[1].name, 'clip');
});

test('rejects empty or invalid content cleanly', () => {
  const emptyResult = parseM3UContent('   \n  ');
  assert.equal(emptyResult.channels.length, 0);
  assert.ok(emptyResult.errors.length > 0);

  const invalidResult = parseM3UContent('not a valid link at all');
  assert.equal(invalidResult.channels.length, 0);
  assert.ok(invalidResult.errors.length > 0);
});

test('serializes and re-parses playlist without losing metadata', () => {
  const input = `#EXTM3U
#EXTINF:-1 tvg-id="doc1" group-title="وثائقي",الوثائقية
https://example.com/doc/master.m3u8`;
  const parsed = parseM3UContent(input);
  const serialized = serializePlaylistToM3U(parsed.channels);
  const reparsed = parseM3UContent(serialized);

  assert.equal(reparsed.channels.length, 1);
  assert.equal(reparsed.channels[0].name, 'الوثائقية');
  assert.equal(reparsed.channels[0].group, 'وثائقي');
  assert.equal(reparsed.channels[0].tvgId, 'doc1');
});

test('filters channels by favorites, recent order, group, and query', () => {
  const { channels } = parseM3UContent(`#EXTM3U
#EXTINF:-1 group-title="أخبار",قناة الشرق
https://example.com/1.m3u8
#EXTINF:-1 group-title="رياضة",القناة الرياضية
https://example.com/2.m3u8
#EXTINF:-1 group-title="رياضة",رياضة إضافية
https://example.com/3.m3u8
`);

  const groups = getPlaylistGroups(channels);
  assert.deepEqual(groups, ['أخبار', 'رياضة']);

  const favFiltered = filterChannels(channels, {
    query: '',
    group: 'الكل',
    mode: 'favorites',
    favoriteIds: new Set([channels[1].id]),
    recentIds: [],
  });
  assert.equal(favFiltered.length, 1);
  assert.equal(favFiltered[0].name, 'القناة الرياضية');

  const recentFiltered = filterChannels(channels, {
    query: 'رياضة',
    group: 'رياضة',
    mode: 'recent',
    favoriteIds: new Set(),
    recentIds: [channels[2].id, channels[1].id],
  });
  assert.equal(recentFiltered.length, 2);
  assert.equal(recentFiltered[0].name, 'رياضة إضافية');
});

test('validates stream URLs and detects HLS manifests', () => {
  assert.equal(isValidStreamUrl('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'), true);
  assert.equal(isValidStreamUrl('javascript:alert(1)'), false);
  assert.equal(isHlsUrl('https://example.com/live/stream.m3u8?token=abc'), true);
  assert.equal(isHlsUrl('https://example.com/video.mp4'), false);
});
