import { M3UPlaylist } from '../types/m3u';
import { parseM3UContent } from '../utils/m3uParser';

const SAMPLE_M3U_TEXT = `#EXTM3U
#EXTINF:-1 tvg-id="mux-bbb" group-title="تجريبي HLS",بيج باك باني (بث HLS متعدد الجودات)
https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8
#EXTINF:-1 tvg-id="apple-bipbop" group-title="تجريبي HLS",اختبار بث HLS القياسي
https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8
#EXTINF:-1 tvg-id="sintel-hls" group-title="أفلام مفتوحة",فيلم سينتل القصير (HLS)
https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8
#EXTINF:-1 tvg-id="tears-hls" group-title="أفلام مفتوحة",دموع الفولاذ (4K HLS)
https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8
#EXTINF:-1 tvg-id="bbb-mp4" group-title="فيديو مباشر MP4",مقطع MP4 مباشر سريع
https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4
`;

export function createBuiltinPlaylist(): M3UPlaylist {
  const { channels } = parseM3UContent(SAMPLE_M3U_TEXT);
  return {
    id: 'builtin_sample_streams',
    name: 'القائمة التجريبية الجاهزة',
    sourceType: 'builtin',
    channels,
    createdAt: 1734480000000,
    updatedAt: 1734480000000,
  };
}
