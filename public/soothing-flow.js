import { catalog, createSoothingPlayer } from './soothing-audio.js';

const preparation = {
  title: '准备',
  duration: 10_000,
  instruction: '把手机放稳，再抱好宝宝。',
};
const steps = [
  { title: '抱着走', duration: 300_000, instruction: '抱稳宝宝，轻轻走动。' },
  { title: '坐抱观察', duration: 480_000, instruction: '坐下来抱着宝宝，观察宝宝的状态。', chimeAt: 300_000 },
  { title: '轻轻放下并观察', duration: 60_000, instruction: '宝宝睡稳后，轻轻放回婴儿床并观察。' },
];
const roundDuration = steps.reduce((duration, step) => duration + step.duration, 0);
const stageTone = 'stage';
const bowlTone = 'bowl';
const cueSources = {
  stage: '/audio/transition-ding.mp3',
  bowl: '/audio/milestone-dong.mp3',
};

export function soothingProgress(elapsed, rounds) {
  if (elapsed < preparation.duration) {
    return { ...preparation, index: 0, round: 1, remaining: preparation.duration - elapsed };
  }
  const activeTime = elapsed - preparation.duration;
  const roundIndex = Math.floor(activeTime / roundDuration);
  if (roundIndex >= rounds) return null;

  let stepTime = activeTime % roundDuration;
  for (const [index, step] of steps.entries()) {
    if (stepTime < step.duration) {
      return {
        ...step, round: roundIndex + 1, step: index,
        index: 1 + roundIndex * steps.length + index,
        remaining: step.duration - stepTime,
      };
    }
    stepTime -= step.duration;
  }
}

export function shouldPlayTransition(previous, current, { enabled, recovered, hidden }) {
  return enabled && !recovered && !hidden && current !== null &&
    current.index > previous.index;
}

function reachedChime(previous, current) {
  if (current.chimeAt === undefined) return false;
  const remainingAtChime = current.duration - current.chimeAt;
  return current.remaining <= remainingAtChime &&
    (previous.index !== current.index || previous.remaining > remainingAtChime);
}

function createChime(onAudioRunning) {
  let context;
  const cueQueue = [];
  let activeCue;
  let cueBuffers;
  let cueLoading;
  let backgroundGain;
  let backgroundFadeStart;

  async function prepare() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      if (!context) {
        const audio = new AudioContext();
        audio.addEventListener('statechange', () => {
          if (context !== audio || audio.state !== 'running') return;
          onAudioRunning();
          drainCueQueue();
        });
        context = audio;
      }
      const audio = context;
      if (backgroundGain || audio.state !== 'running') await audio.resume();
      return context === audio && audio.state === 'running';
    } catch {
      return false;
    }
  }

  function stop() {
    cueQueue.length = 0;
    if (!activeCue) return;
    activeCue.onended = null;
    activeCue.stop();
    activeCue.disconnect();
    activeCue = undefined;
  }

  function prepareBackground(media) {
    void prepare();
    if (!context?.createMediaElementSource) return false;
    if (!backgroundGain) {
      try {
        const gain = context.createGain();
        context.createMediaElementSource(media).connect(gain).connect(context.destination);
        backgroundGain = gain.gain;
      } catch {
        return false;
      }
    }

    const start = context.currentTime;
    backgroundGain.cancelScheduledValues(start);
    backgroundGain.setValueAtTime(0, start);
    return true;
  }

  function alignBackground(remaining, now = context.currentTime) {
    const cutoff = now + remaining / 1_000;
    const fade = preparation.duration / 1_000;
    const rampEnd = Math.min(backgroundFadeStart + fade, cutoff - 0.001);
    const gainAt = time => Math.min(1, (time - backgroundFadeStart) / fade);
    backgroundGain.cancelScheduledValues(now);
    backgroundGain.setValueAtTime(remaining > 0 ? gainAt(now) : 0, now);
    if (remaining <= 0) return;
    if (rampEnd > now) backgroundGain.linearRampToValueAtTime(gainAt(rampEnd), rampEnd);
    // Stop audible output even while background JavaScript is suspended.
    backgroundGain.setValueAtTime(0, cutoff);
  }

  function startBackground(remaining) {
    backgroundFadeStart = context.currentTime;
    alignBackground(remaining, backgroundFadeStart);
  }

  function syncBackground(remaining) {
    if (backgroundFadeStart === undefined || context.state !== 'running') return;
    alignBackground(remaining);
  }

  function stopBackground() {
    if (backgroundFadeStart === undefined) return;
    alignBackground(0);
    backgroundFadeStart = undefined;
  }

  async function loadCues() {
    if (cueBuffers) return true;
    if (cueLoading) return cueLoading;
    cueLoading = Promise.all(Object.entries(cueSources).map(async ([name, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`提示音读取失败: ${url}`);
      return [name, await context.decodeAudioData(await response.arrayBuffer())];
    })).then(entries => {
      cueBuffers = Object.fromEntries(entries);
      drainCueQueue();
      return true;
    }).catch(() => false).finally(() => { cueLoading = undefined; });
    return cueLoading;
  }

  async function prepareCues() {
    if (!await prepare()) return false;
    return loadCues();
  }

  function drainCueQueue() {
    if (activeCue || !cueQueue.length || !cueBuffers || context?.state !== 'running') return;
    const name = cueQueue.shift();
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = cueBuffers[name];
    gain.gain.value = name === bowlTone ? 0.62 : 0.52;
    source.connect(gain).connect(context.destination);
    activeCue = source;
    const finish = () => {
      if (activeCue !== source) return;
      activeCue = undefined;
      source.disconnect();
      drainCueQueue();
    };
    source.onended = finish;
    source.start();
  }

  function play(...cues) {
    if (context?.state !== 'running') return false;
    cueQueue.push(...cues.filter(cue => Object.hasOwn(cueSources, cue)));
    drainCueQueue();
    return true;
  }

  function release() {
    stop();
    const audio = context;
    // A media element can be connected to only one source node for its lifetime.
    if (backgroundGain) {
      void audio.suspend().catch(() => {});
      return;
    }
    context = undefined;
    void audio?.close().catch(() => {});
  }

  return { prepare, prepareCues, prepareBackground, startBackground, syncBackground, stopBackground, play, stop, release };
}

export function mountSoothingFlow(panel) {
  const get = id => panel.querySelector(`#soothing-${id}`);
  const settings = get('flow-settings');
  const background = get('background');
  const chimeEnabled = get('chime');
  const chimeStatus = get('chime-status');
  const running = get('flow-running');
  const result = get('flow-result');
  const resultTitle = get('flow-result-title');
  const round = get('flow-round');
  const stepItems = Array.from(get('flow-steps').children);
  const next = get('flow-next');
  const step = get('flow-step');
  const clock = get('flow-clock');
  const minutesDigit = get('flow-minutes');
  const secondsDigit = get('flow-seconds');
  const dial = get('flow-dial');
  const instruction = get('flow-instruction');
  const milestone = get('flow-milestone');
  const secondRound = get('flow-second');
  const guidance = get('flow-guidance');
  const safeSleep = get('flow-safe-sleep');
  const audioStatus = get('flow-audio-status');
  const cueStatus = get('flow-cue-status');
  const end = get('flow-end');
  const chime = createChime(syncBackground);
  const audio = new Audio();
  audio.preload = 'none';
  let session;
  const player = createSoothingPlayer(audio, (_track, status) => {
    audioStatus.hidden = status !== 'error';
    audioStatus.textContent = status === 'error' ? '背景音播放失败，计时继续。' : '';
    if (status !== 'playing' || !session || session.backgroundPlaying) return;
    const remaining = remainingTime(session);
    if (remaining <= 0) {
      finish('哄睡流程已完成');
      return;
    }
    session.backgroundPlaying = true;
    chime.startBackground(remaining);
  });
  const defaultNoise = catalog['white-noise'].find(track => track.title === '嘘嘘声');
  const otherNoise = catalog['white-noise'].filter(track => track !== defaultNoise);
  const tracks = [defaultNoise, ...catalog.lullabies, ...otherNoise].filter(track => track?.src);
  for (const track of tracks) background.add(new Option(track.title, track.src));
  background.add(new Option('不播放', ''));

  let timer;
  let previewRequest = 0;

  function remainingTime(active) {
    return active.duration - Math.max(active.elapsed, Date.now() - active.startedAt);
  }

  function syncBackground() {
    if (!session) return;
    const remaining = remainingTime(session);
    if (remaining <= 0) {
      finish('哄睡流程已完成');
    } else if (session.backgroundPlaying) {
      chime.syncBackground(remaining);
    }
  }

  function show(view) {
    settings.hidden = view !== 'settings';
    running.hidden = view !== 'running';
    result.hidden = view !== 'result';
  }

  function finish(title) {
    clearTimeout(timer);
    session = undefined;
    chime.stopBackground();
    player.stop();
    chime.stop();
    if (title) {
      resultTitle.textContent = title;
      show('result');
      resultTitle.focus();
    }
  }

  function leave() {
    previewRequest++;
    finish();
    chime.release();
    chimeStatus.hidden = true;
    show('settings');
  }

  function renderStage(progress) {
    round.textContent = `第 ${progress.round} 轮 / 共 ${session.rounds} 轮`;
    const current = progress.step ?? -1;
    for (const [index, item] of stepItems.entries()) {
      const active = index === current;
      const state = active ? '当前步骤' : index === current + 1 ? '下一步' : index < current ? '已完成' : '';
      item.querySelector('small').textContent = state;
      item.dataset.state = state;
      if (active) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    }
    next.hidden = current !== steps.length - 1;
    if (!next.hidden) {
      next.textContent = progress.round < session.rounds ? `下一步 · 第 ${progress.round + 1} 轮抱着走` : '下一步 · 流程完成';
    }
    step.textContent = progress.title;
    instruction.textContent = progress.instruction;
    milestone.hidden = progress.chimeAt === undefined || !session.chime;
    secondRound.hidden = progress.round !== 2 || progress.step !== 0;
    guidance.hidden = progress.step !== 1 && progress.step !== 2;
    safeSleep.hidden = progress.step !== 2;
  }

  function tick(recovered = false) {
    clearTimeout(timer);
    if (!session) return;
    session.elapsed = Math.max(session.elapsed, Date.now() - session.startedAt);
    const progress = soothingProgress(session.elapsed, session.rounds);
    if (!progress) {
      finish('哄睡流程已完成');
      return;
    }
    const previous = session.progress;
    if (previous?.index !== progress.index) renderStage(progress);
    if (previous && session.chime && !recovered && !document.hidden) {
      const cues = [];
      if (shouldPlayTransition(previous, progress, { enabled: true, recovered, hidden: document.hidden })) {
        cues.push(stageTone);
      }
      if (reachedChime(previous, progress)) cues.push(bowlTone);
      if (cues.length) chime.play(...cues);
    }
    session.progress = progress;
    const seconds = Math.ceil(progress.remaining / 1_000);
    const minutes = Math.floor(seconds / 60);
    const secondsWithinMinute = seconds % 60;
    const time = [minutes, secondsWithinMinute].map(value => String(value).padStart(2, '0')).join(':');
    if (clock.textContent !== time) {
      clock.textContent = time;
      minutesDigit.style.setProperty('--bc-value', minutes);
      secondsDigit.style.setProperty('--bc-value', secondsWithinMinute);
    }
    dial.style.setProperty('--bc-value', progress.remaining / progress.duration * 100);
    const nextTick = document.hidden
      ? session.duration - session.elapsed
      : progress.remaining % 1_000 || 1_000;
    timer = setTimeout(tick, nextTick);
  }

  settings.addEventListener('submit', event => {
    event.preventDefault();
    if (session) return;
    previewRequest++;
    chime.stop();
    chimeStatus.hidden = true;
    const rounds = Number(settings.elements['soothing-rounds'].value);
    session = {
      startedAt: Date.now(),
      elapsed: 0,
      rounds,
      duration: preparation.duration + rounds * roundDuration,
      chime: chimeEnabled.checked,
    };
    const track = tracks.find(item => item.src === background.value);
    audioStatus.hidden = true;
    cueStatus.hidden = true;
    if (track) {
      session.background = chime.prepareBackground(audio);
      if (session.background) {
        void player.choose(track);
      } else {
        audioStatus.textContent = '此浏览器暂时无法播放流程背景音，计时继续。';
        audioStatus.hidden = false;
      }
    }
    if (session.chime) {
      const active = session;
      void chime.prepareCues().then(ready => {
        if (session !== active || ready) return;
        cueStatus.hidden = false;
      });
    }
    show('running');
    tick();
    step.focus();
  });
  get('preview-chime').addEventListener('click', async () => {
    const request = ++previewRequest;
    const ready = await chime.prepareCues();
    if (request !== previewRequest || document.hidden || panel.hidden) return;
    chime.stop();
    const played = ready && chime.play(stageTone);
    chimeStatus.hidden = played;
    chimeStatus.textContent = played ? '' : '浏览器暂时无法播放提示音。';
  });
  end.addEventListener('click', () => finish('哄睡流程已结束'));
  get('flow-reset').addEventListener('click', () => {
    show('settings');
    get('flow-start').focus();
  });
  function restoreForeground() {
    tick(true);
    const active = session;
    if (!active || document.hidden) return;
    syncBackground();
    if (active.background || active.chime) {
      void chime.prepare().then(ready => {
        if (ready && session === active) syncBackground();
      });
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      previewRequest++;
      chime.stop();
      tick(true);
    } else {
      restoreForeground();
    }
  });
  window.addEventListener('pageshow', restoreForeground);
  window.addEventListener('pagehide', leave);
  return { leave };
}
