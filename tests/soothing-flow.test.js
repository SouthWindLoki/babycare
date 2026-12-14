import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountSoothingFlow, shouldPlayTransition, soothingProgress } from '../public/soothing-flow.js';

test('单轮在 10 秒准备和 5/8/1 分钟三个步骤后完成', () => {
  const boundaries = [
    [0, '准备', 10_000],
    [9_999, '准备', 1],
    [10_000, '抱着走', 300_000],
    [309_999, '抱着走', 1],
    [310_000, '坐抱观察', 480_000],
    [790_000, '轻轻放下并观察', 60_000],
    [849_999, '轻轻放下并观察', 1],
  ];
  for (const [elapsed, title, remaining] of boundaries) {
    const stage = soothingProgress(elapsed, 1);
    assert.equal(stage.title, title);
    assert.equal(stage.remaining, remaining);
    assert.equal(stage.round, 1);
  }
  assert.equal(soothingProgress(850_000, 1), null);
});

test('第二轮直接进入抱走，校正时间可跨过数个步骤或完成', () => {
  const firstEnd = soothingProgress(849_999, 2);
  const secondStart = soothingProgress(850_000, 2);
  assert.deepEqual([firstEnd.round, firstEnd.title], [1, '轻轻放下并观察']);
  assert.deepEqual([secondStart.round, secondStart.title, secondStart.remaining], [2, '抱着走', 300_000]);
  const secondObservation = soothingProgress(1_170_000, 2);
  assert.deepEqual([secondObservation.round, secondObservation.title, secondObservation.remaining],
    [2, '坐抱观察', 460_000]);
  assert.equal(soothingProgress(1_690_000, 2), null);
  assert.equal(soothingProgress(2_000_000, 2), null);
});

test('前台延迟时提示到达的阶段，后台返回时不补响', () => {
  const active = { enabled: true, recovered: false, hidden: false };
  for (const time of [10_000, 310_000, 790_000, 850_000, 1_150_000, 1_630_000]) {
    const previous = soothingProgress(time - 1, 2);
    const current = soothingProgress(time, 2);
    assert.equal(shouldPlayTransition(previous, current, active), true);
    assert.equal(shouldPlayTransition(current, current, active), false);
    assert.equal(shouldPlayTransition(previous, current, { ...active, enabled: false }), false);
    assert.equal(shouldPlayTransition(previous, current, { ...active, recovered: true }), false);
    assert.equal(shouldPlayTransition(previous, current, { ...active, hidden: true }), false);
    assert.equal(shouldPlayTransition(previous, soothingProgress(time + 1_500, 2), active), true);
  }
  const beforeSkippedStep = soothingProgress(789_000, 2);
  const secondRound = soothingProgress(851_000, 2);
  assert.equal(shouldPlayTransition(beforeSkippedStep, secondRound, active), true);
  assert.equal(shouldPlayTransition(beforeSkippedStep, secondRound, { ...active, recovered: true }), false);
  assert.equal(shouldPlayTransition(beforeSkippedStep, secondRound, { ...active, hidden: true }), false);
  assert.equal(shouldPlayTransition(secondRound, beforeSkippedStep, active), false);
  assert.equal(shouldPlayTransition(soothingProgress(1_689_999, 2), null, active), false);
});

test('页面流程跨轮保留当前音源，自动完成、手动结束和离页均卸载音频', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
  const media = [];
  const fakeDocument = new EventTarget();
  const fakeWindow = new EventTarget();
  const cueSources = [];
  const canceledCues = [];
  const fetchedCues = [];
  const backgroundSchedule = [];
  let audioClock = 0;
  let audioContext;
  let decodedCue = 0;
  const parameter = () => ({
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const audioNode = () => ({
    connect(node) { return node; },
    disconnect() {},
  });
  fakeWindow.AudioContext = class extends EventTarget {
    constructor() { super(); audioContext = this; }
    get currentTime() { return audioClock; }
    state = 'running';
    destination = audioNode();
    createGain() { return { ...audioNode(), gain: parameter() }; }
    createDelay() { return { ...audioNode(), delayTime: parameter() }; }
    decodeAudioData() { return Promise.resolve({ cueName: ['stage', 'bowl'][decodedCue++] }); }
    createBufferSource() {
      return {
        ...audioNode(),
        start() { cueSources.push(this.buffer.cueName); this.onended?.(); },
        stop() { canceledCues.push(this.buffer.cueName); },
      };
    }
    setState(state) {
      if (state === this.state) return;
      this.state = state;
      this.dispatchEvent(new Event('statechange'));
    }
    async close() { this.setState('closed'); }
    async resume() { this.setState('running'); }
    async suspend() { this.setState('suspended'); }
  };
  for (const [name, value] of Object.entries({
    document: fakeDocument,
    window: fakeWindow,
    Option: class {
      constructor(text, value) { Object.assign(this, { text, value }); }
    },
    Audio: class extends EventTarget {
      paused = true;
      constructor() {
        super();
        media.push(this);
      }
      play() {
        this.paused = false;
        return this.playReady ?? Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
      removeAttribute(name) {
        assert.equal(name, 'src');
        delete this.src;
      }
      load() {}
    },
    fetch: async url => {
      fetchedCues.push(url);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
  }

  const elements = new Map();
  const panel = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new EventTarget());
      return elements.get(selector);
    },
  };
  const get = id => panel.querySelector(`#soothing-${id}`);
  const settings = get('flow-settings');
  const stepItems = [0, 1, 2].map(() => {
    const attributes = new Map();
    return {
      attributes, stateLabel: {}, dataset: {},
      querySelector() { return this.stateLabel; },
      setAttribute: (key, value) => attributes.set(key, value),
      removeAttribute: key => attributes.delete(key),
    };
  });
  get('flow-steps').children = stepItems;
  const stepStates = () => stepItems.map(item => item.stateLabel.textContent);
  const dialStyle = new Map();
  get('flow-dial').style = { setProperty: (key, value) => dialStyle.set(key, value) };
  for (const id of ['flow-minutes', 'flow-seconds']) get(id).style = { setProperty() {} };
  const background = get('background');
  const playOptions = [];
  background.add = option => {
    background.value ??= option.value;
    playOptions.push(option);
  };
  settings.elements = { 'soothing-rounds': { value: '2' } };
  get('chime').checked = false;
  for (const id of ['flow-start', 'flow-step', 'flow-result-title']) get(id).focus = () => {};
  const controller = mountSoothingFlow(panel);
  const start = () => settings.dispatchEvent(new Event('submit', { cancelable: true }));
  const click = id => get(id).dispatchEvent(new Event('click'));
  const setHidden = hidden => {
    fakeDocument.hidden = hidden;
    fakeDocument.dispatchEvent(new Event('visibilitychange'));
  };
  const restore = at => {
    setHidden(true);
    t.mock.timers.setTime(at);
    setHidden(false);
  };

  assert.equal(playOptions[0].text, '嘘嘘声');
  assert.equal(playOptions.some(option => option.text === '抽油烟机' && option.value === '/audio/kitchen-hood.mp3'), true);
  assert.equal(playOptions.at(-1).text, '不播放');
  assert.equal(media[0].paused, true);
  click('preview-chime');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(cueSources.splice(0), ['stage']);
  assert.deepEqual(fetchedCues, ['/audio/transition-ding.mp3', '/audio/milestone-dong.mp3']);
  start();
  assert.equal(media[0].src, undefined);
  assert.equal(media[0].paused, true);
  assert.equal(get('flow-audio-status').hidden, false);
  assert.equal(get('flow-running').hidden, false);
  click('flow-end');
  click('flow-reset');
  fakeWindow.AudioContext.prototype.createMediaElementSource = function () {
    return {
      connect(node) {
        node.gain = {
          cancelScheduledValues: time => backgroundSchedule.push(['reset', time]),
          setValueAtTime: (value, time) => backgroundSchedule.push(['set', value, time]),
          linearRampToValueAtTime: (value, time) => backgroundSchedule.push(['ramp', value, time]),
        };
        return node;
      },
    };
  };
  start();
  await Promise.resolve();
  assert.deepEqual(stepStates(), ['下一步', '', '']);
  assert.equal(dialStyle.get('--bc-value'), 100);
  t.mock.timers.tick(5_000);
  assert.equal(dialStyle.get('--bc-value'), 50);
  assert.equal(media[0].src, '/audio/shushing.mp3');
  assert.equal(media[0].loop, true);
  restore(609_000);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-milestone').hidden, true);
  assert.deepEqual(cueSources, []);
  restore(850_000);
  assert.equal(get('flow-round').textContent, '第 2 轮 / 共 2 轮');
  assert.equal(get('flow-second').hidden, false);
  assert.equal(media[0].src, '/audio/shushing.mp3');
  assert.equal(media[0].paused, false);
  assert.deepEqual(cueSources, []);
  restore(1_690_000);
  assert.equal(get('flow-result-title').textContent, '哄睡流程已完成');
  assert.equal(media[0].src, undefined);
  assert.equal(media[0].paused, true);

  click('flow-reset');
  const kitchenHood = playOptions.find(option => option.text === '抽油烟机');
  assert.ok(kitchenHood);
  background.value = kitchenHood.value;
  start();
  await Promise.resolve();
  assert.equal(media[0].src, '/audio/kitchen-hood.mp3');
  assert.equal(media[0].loop, true);
  click('flow-end');
  click('flow-reset');
  background.value = playOptions[1].value;
  backgroundSchedule.length = 0;
  start();
  assert.deepEqual(backgroundSchedule, [['reset', 0], ['set', 0, 0]]);
  await Promise.resolve();
  assert.deepEqual(backgroundSchedule, [
    ['reset', 0], ['set', 0, 0], ['reset', 0], ['set', 0, 0], ['ramp', 1, 10], ['set', 0, 1_690],
  ]);
  assert.equal(media[0].src, '/audio/lullaby-001.mp3');
  click('flow-end');
  assert.equal(get('flow-result-title').textContent, '哄睡流程已结束');
  assert.equal(media[0].src, undefined);
  click('flow-reset');
  start();
  controller.leave();
  assert.equal(media[0].src, undefined);
  assert.equal(get('flow-running').hidden, true);
  click('flow-reset');
  background.value = '';
  get('chime').checked = true;
  start();
  assert.equal(media[0].src, undefined);
  t.mock.timers.setTime(1_699_000);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-step').textContent, '抱着走');
  assert.deepEqual(stepStates(), ['当前步骤', '下一步', '']);
  assert.equal(stepItems[0].attributes.get('aria-current'), 'step');
  assert.deepEqual(cueSources.splice(0), ['stage']);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  audioContext.setState('interrupted');
  restore(2_000_000);
  assert.equal(audioContext.state, 'running');
  assert.equal(get('flow-step').textContent, '坐抱观察');
  assert.deepEqual(stepStates(), ['已完成', '当前步骤', '下一步']);
  assert.equal(stepItems[0].attributes.has('aria-current'), false);
  assert.equal(stepItems[1].attributes.get('aria-current'), 'step');
  assert.equal(get('flow-milestone').hidden, false);
  assert.equal(get('flow-guidance').hidden, false);
  assert.equal(get('flow-safe-sleep').hidden, true);
  assert.deepEqual(cueSources, []);
  t.mock.timers.setTime(2_298_000);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-clock').textContent, '03:00');
  assert.deepEqual(cueSources.splice(0), ['bowl']);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  restore(2_480_000);
  assert.equal(get('flow-safe-sleep').hidden, false);
  assert.deepEqual(stepStates(), ['已完成', '已完成', '当前步骤']);
  assert.equal(get('flow-next').textContent, '下一步 · 第 2 轮抱着走');
  restore(3_139_000);
  t.mock.timers.setTime(3_140_500);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources.splice(0), ['bowl']);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  restore(3_320_000);
  assert.equal(get('flow-next').textContent, '下一步 · 流程完成');
  restore(3_380_000);
  assert.equal(get('flow-result-title').textContent, '哄睡流程已完成');
  click('flow-reset');
  start();
  restore(3_689_000);
  t.mock.timers.setTime(3_990_000);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-clock').textContent, '02:59');
  assert.deepEqual(cueSources.splice(0), ['stage', 'bowl']);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  click('flow-end');
  click('flow-reset');
  const restartedAt = Date.now();
  start();
  restore(restartedAt + 309_000);
  canceledCues.length = 0;
  audioClock = 20;
  t.mock.timers.setTime(restartedAt + 608_000);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-clock').textContent, '03:01');
  assert.deepEqual(cueSources.splice(0), ['stage']);
  audioClock = 21;
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-clock').textContent, '03:00');
  assert.deepEqual(cueSources.splice(0), ['bowl']);
  assert.deepEqual(canceledCues, []);
  click('flow-end');
  assert.deepEqual(canceledCues, []);
  click('flow-reset');
  audioClock = 0;
  const backgroundAt = Date.now();
  start();
  restore(backgroundAt + 309_000);
  restore(backgroundAt + 611_000);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  restore(backgroundAt + 789_000);
  t.mock.timers.setTime(backgroundAt + 850_000);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-round').textContent, '第 2 轮 / 共 2 轮');
  assert.equal(get('flow-clock').textContent, '04:59');
  assert.deepEqual(cueSources.splice(0), ['stage']);
  t.mock.timers.tick(1_000);
  assert.deepEqual(cueSources, []);
  fakeWindow.dispatchEvent(new Event('pagehide'));
  assert.equal(get('flow-running').hidden, true);

  settings.elements['soothing-rounds'].value = '1';
  background.value = playOptions[0].value;
  get('chime').checked = false;
  const latePlayback = Promise.withResolvers();
  media[0].playReady = latePlayback.promise;
  backgroundSchedule.length = 0;
  const flowStartedAt = Date.now();
  start();
  t.mock.timers.tick(12_000);
  assert.deepEqual(backgroundSchedule, [['reset', 0], ['set', 0, 0]]);
  audioClock = 12;
  latePlayback.resolve();
  await Promise.resolve();
  assert.deepEqual(backgroundSchedule, [
    ['reset', 0], ['set', 0, 0], ['reset', 12], ['set', 0, 12], ['ramp', 1, 22], ['set', 0, 850],
  ]);

  t.mock.timers.setTime(flowStartedAt + 16_000);
  audioClock = 16;
  setHidden(true);
  audioContext.setState('interrupted');
  t.mock.timers.setTime(flowStartedAt + 76_000);
  setHidden(false);
  assert.equal(audioContext.state, 'running');
  assert.deepEqual(backgroundSchedule.slice(-4), [
    ['reset', 16], ['set', 0.4, 16], ['ramp', 1, 22], ['set', 0, 790],
  ]);
  setHidden(true);
  audioClock = 790;
  t.mock.timers.setTime(flowStartedAt + 850_000);
  assert.equal(media[0].paused, false, 'the page cleanup timer has not run yet');
  assert.deepEqual(backgroundSchedule.at(-1), ['set', 0, audioClock]);
  t.mock.timers.tick(1_000);
  assert.equal(get('flow-result-title').textContent, '哄睡流程已完成');
  assert.equal(media[0].src, undefined);
  assert.equal(media[0].paused, true);

  setHidden(false);
  click('flow-reset');
  audioClock = 800;
  const resumedInBackgroundAt = Date.now();
  start();
  await Promise.resolve();
  setHidden(true);
  audioContext.setState('interrupted');
  t.mock.timers.setTime(resumedInBackgroundAt + 120_000);
  audioContext.setState('running');
  assert.deepEqual(backgroundSchedule.at(-1), ['set', 0, 1_530]);
  click('flow-end');
  assert.deepEqual(backgroundSchedule.at(-1), ['set', 0, 800]);

  setHidden(false);
  click('flow-reset');
  const expiredInBackgroundAt = Date.now();
  start();
  await Promise.resolve();
  setHidden(true);
  audioContext.setState('interrupted');
  t.mock.timers.setTime(expiredInBackgroundAt + 851_000);
  assert.equal(media[0].paused, false, 'the page cleanup timer is delayed');
  audioContext.setState('running');
  assert.equal(get('flow-result-title').textContent, '哄睡流程已完成');
  assert.equal(media[0].paused, true);
  assert.equal(media[0].src, undefined);
  assert.deepEqual(backgroundSchedule.at(-1), ['set', 0, 800]);
});
