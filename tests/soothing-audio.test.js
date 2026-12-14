import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { catalog, createSoothingPlayer } from '../public/soothing-audio.js';

const noise = { title: '测试白噪音', src: '/test-noise.wav' };
const song = { title: '测试哄睡曲', src: '/test-song.wav' };

class FakeAudio extends EventTarget {
  paused = true;
  loop = false;
  ended = false;
  error = null;
  currentTime = 0;
  duration = NaN;
  calls = [];

  set src(value) {
    this.source = value;
    this.error = null;
    this.ended = false;
    this.currentTime = 0;
    this.duration = NaN;
    this.calls.push(['src', value]);
  }

  play() {
    this.paused = false;
    this.ended = false;
    this.calls.push(['play']);
    return this.deferred ?? Promise.resolve();
  }

  pause() {
    this.paused = true;
    this.calls.push(['pause']);
    this.dispatchEvent(new Event('pause'));
  }

  removeAttribute(name) {
    assert.equal(name, 'src');
    this.source = undefined;
  }

  load() {
    this.calls.push(['load']);
  }
}

function setup() {
  const audio = new FakeAudio();
  const updates = [];
  const player = createSoothingPlayer(audio, (track, state) => updates.push([track?.title, state]));
  return { audio, updates, player };
}

test('目录保留原有曲目，可播放音频有初始时长', () => {
  assert.deepEqual(catalog['white-noise'].map(track => track.title), ['嘘嘘声', '抽油烟机', '吹风机']);
  assert.equal(catalog['white-noise'].some(track => track.title === '嗯嗯声'), false);
  assert.equal(catalog['white-noise'][1].duration, 300.048);
  assert.deepEqual(catalog.lullabies.map(track => track.title), [
    '哄睡轻音乐α波宝贝安睡',
    '哄睡轻音乐-阿尔法波安抚',
    '哄睡轻音乐-阿尔法波梦境',
    '哄睡轻音乐-阿尔法波宁静夜',
    '哄睡轻音乐-安魂小夜曲',
    '哄睡轻音乐-安睡小天才',
  ]);
  assert.deepEqual(catalog['white-noise'].map(track => track.src), ['/audio/shushing.mp3', '/audio/kitchen-hood.mp3', '/audio/hair-dryer.mp3']);
  for (const track of [...catalog.lullabies, ...catalog['white-noise']]) {
    assert.ok(Number.isFinite(track.duration) && track.duration > 0);
    assert.ok(existsSync(join('public', track.src.slice(1))));
  }
});

test('已加载时长和实时进度只更新当前曲目，切换时清零旧进度', async () => {
  const audio = new FakeAudio();
  const progress = [];
  const player = createSoothingPlayer(audio, () => {}, (...update) => progress.push(update));

  await player.choose(noise);
  audio.duration = 24;
  audio.dispatchEvent(new Event('durationchange'));
  audio.currentTime = 7.5;
  audio.dispatchEvent(new Event('timeupdate'));
  await player.choose(noise);
  await player.choose(noise);
  assert.equal(audio.currentTime, 7.5);

  await player.choose(song);
  audio.duration = 12;
  audio.currentTime = 12;
  audio.ended = true;
  audio.dispatchEvent(new Event('ended'));
  assert.deepEqual(progress, [[noise, 0, 24], [noise, 7.5, 24], [noise, 0], [song, 12, 12]]);
});

test('所有音频默认单曲循环、暂停后续播，切换先暂停当前录音', async () => {
  const { audio, updates, player } = setup();
  await player.choose(catalog['white-noise'][0]);
  assert.equal(audio.source, '/audio/shushing.mp3');
  assert.equal(audio.loop, true);
  await player.choose(noise);
  assert.equal(audio.loop, true);
  assert.deepEqual(updates.at(-1), [noise.title, 'playing']);
  await player.choose(noise);
  assert.deepEqual(updates.at(-1), [noise.title, 'paused']);
  const previous = audio.calls.length;
  audio.loop = false;
  await player.choose(noise);
  assert.equal(audio.loop, true);
  assert.deepEqual(audio.calls.slice(previous), [['play']]);

  audio.loop = false;
  await player.choose(song);
  assert.equal(audio.loop, true);
  assert.deepEqual(audio.calls.slice(-3), [['pause'], ['src', song.src], ['play']]);
  audio.ended = true;
  audio.paused = true;
  audio.dispatchEvent(new Event('ended'));
  assert.deepEqual(updates.at(-1), [song.title, 'idle']);
});

test('快速切换时旧播放请求的失败不会覆盖当前状态', async () => {
  const { audio, updates, player } = setup();
  const deferred = Promise.withResolvers();
  audio.deferred = deferred.promise;
  const firstPlay = player.choose(noise);
  assert.deepEqual(updates.at(-1), [noise.title, 'loading']);
  audio.deferred = null;
  await player.choose(song);
  deferred.reject(new Error('old playback aborted'));
  await firstPlay;
  assert.deepEqual(updates.at(-1), [song.title, 'playing']);
});

test('结束流程释出当前音源，迟到的播放结果不会重新启用音频', async () => {
  const { audio, updates, player } = setup();
  const deferred = Promise.withResolvers();
  audio.deferred = deferred.promise;
  const pending = player.choose(noise);
  player.stop();
  deferred.reject(new Error('media unloaded'));
  await pending;
  assert.equal(audio.source, undefined);
  assert.equal(audio.paused, true);
  assert.deepEqual(audio.calls.at(-1), ['load']);
  assert.deepEqual(updates.at(-1), [undefined, 'idle']);

  audio.deferred = null;
  await player.choose(noise);
  assert.equal(audio.source, noise.src);
  assert.equal(audio.loop, true);
  assert.deepEqual(updates.at(-1), [noise.title, 'playing']);
});

test('加载期间可以暂停，录音失败后可以重新加载', async () => {
  const { audio, updates, player } = setup();
  const deferred = Promise.withResolvers();
  audio.deferred = deferred.promise;
  const pending = player.choose(noise);
  player.pause();
  deferred.resolve();
  await pending;
  assert.deepEqual(updates.at(-1), [noise.title, 'paused']);
  assert.equal(audio.paused, true);

  audio.deferred = Promise.reject(new Error('unavailable'));
  await player.choose(noise);
  assert.deepEqual(updates.at(-1), [noise.title, 'error']);
  audio.deferred = null;
  await player.choose(noise);
  assert.deepEqual(audio.calls.slice(-3), [['pause'], ['src', noise.src], ['play']]);
  audio.error = { code: 3 };
  audio.dispatchEvent(new Event('error'));
  assert.deepEqual(updates.at(-1), [noise.title, 'error']);
});
