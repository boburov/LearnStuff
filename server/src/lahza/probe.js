import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

export async function probe(file) {
  const {stdout} = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', file]);
  const j = JSON.parse(stdout), v = j.streams.find((s) => s.codec_type === 'video');
  return {seconds: Number(j.format.duration) || 0, width: v?.width, height: v?.height, hasAudio: j.streams.some((s) => s.codec_type === 'audio')};
}
