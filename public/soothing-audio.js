// Asset durations in seconds are available before the browser loads the audio.
export const catalog = {
  'white-noise': [
    { title: '嘘嘘声', src: '/audio/shushing.mp3', duration: 126.354 },
    { title: '抽油烟机', src: '/audio/kitchen-hood.mp3', duration: 300.048 },
    { title: '吹风机', src: '/audio/hair-dryer.mp3', duration: 7209.262 },
  ],
  lullabies: [
    { title: '哄睡轻音乐α波宝贝安睡', src: '/audio/lullaby-001.mp3', duration: 120.163 },
    { title: '哄睡轻音乐-阿尔法波安抚', src: '/audio/lullaby-002.mp3', duration: 119.066 },
    { title: '哄睡轻音乐-阿尔法波梦境', src: '/audio/lullaby-003.mp3', duration: 54.413 },
    { title: '哄睡轻音乐-阿尔法波宁静夜', src: '/audio/lullaby-004.mp3', duration: 78.811 },
    { title: '哄睡轻音乐-安魂小夜曲', src: '/audio/lullaby-005.mp3', duration: 14.994 },
    { title: '哄睡轻音乐-安睡小天才', src: '/audio/lullaby-006.mp3', duration: 115.879 },
  ],
};

export function createSoothingPlayer(audio, update, updateProgress = () => {}) {
  let active;
  let state = 'idle';
  let request = 0;

  function setState(next) {
    state = next;
    update(active, state);
  }

  function reportProgress() {
    if (active) updateProgress(active, audio.currentTime, audio.duration);
  }

  function pause() {
    if (state !== 'playing' && state !== 'loading') return;
    request++;
    setState('paused');
    audio.pause();
  }

  function stop() {
    if (!active) return;
    request++;
    updateProgress(active, 0);
    active = undefined;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setState('idle');
  }

  async function choose(track) {
    if (!track.src) return;
    if (active === track && (state === 'playing' || state === 'loading')) {
      pause();
      return;
    }
    if (active !== track || state === 'error') {
      audio.pause();
      if (active) updateProgress(active, 0);
      active = track;
      audio.src = track.src;
    }
    const currentRequest = ++request;
    setState('loading');
    try {
      audio.loop = true;
      await audio.play();
      if (currentRequest === request && !audio.paused) setState('playing');
    } catch {
      if (currentRequest === request) setState('error');
    }
  }

  audio.addEventListener('pause', () => {
    if (audio.paused && !audio.ended && (state === 'playing' || state === 'loading')) {
      request++;
      setState('paused');
    }
  });
  audio.addEventListener('ended', () => {
    if (active && audio.ended) {
      reportProgress();
      setState('idle');
    }
  });
  audio.addEventListener('durationchange', reportProgress);
  audio.addEventListener('timeupdate', reportProgress);
  audio.addEventListener('error', () => {
    if (active && audio.error && state !== 'error') {
      request++;
      setState('error');
    }
  });

  return { choose, pause, stop };
}

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
}

export function mountSoothingPlayer(panel) {
  const audio = panel.querySelector('#soothing-player');
  const announcement = panel.querySelector('#soothing-announcement');
  const controls = new Map();
  const actions = { idle: '播放', loading: '取消', playing: '暂停', paused: '继续', error: '重试' };
  const messages = { loading: '正在加载', playing: '正在播放', paused: '已暂停', error: '音频加载或播放失败，请重试' };

  function renderProgress(track, elapsed, duration) {
    const { progress, time, aura } = controls.get(track);
    if (Number.isFinite(duration) && duration > 0) progress.max = duration;
    progress.value = elapsed;
    aura.hidden = progress.position <= 0;
    aura.style.inlineSize = `${progress.position * 100}%`;
    const total = formatTime(Math.round(progress.max));
    const current = progress.value >= progress.max ? total : formatTime(Math.floor(progress.value));
    const display = `${current} / ${total}`;
    if (time.textContent !== display) {
      time.textContent = display;
      progress.setAttribute('aria-valuetext', `已播放 ${current}，总时长 ${total}`);
    }
  }

  const player = createSoothingPlayer(audio, (active, state) => {
    for (const [track, { row, button, error }] of controls) {
      const current = track === active ? state : 'idle';
      row.dataset.state = current;
      button.textContent = actions[current];
      button.setAttribute('aria-label', `${actions[current]} ${track.title}`);
      error.hidden = current !== 'error';
    }
    announcement.textContent = messages[state] ? `${active.title}，${messages[state]}` : '';
  }, renderProgress);

  for (const [group, tracks] of Object.entries(catalog)) {
    const list = panel.querySelector(`#${group}-list`);
    for (const track of tracks) {
      const row = document.createElement('li');
      row.className = 'bc-list-row';
      const details = document.createElement('div');
      details.className = 'bc-list-col-grow soothing-track-details';
      const title = document.createElement('strong');
      title.className = 'soothing-label';
      title.textContent = track.title;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-button soothing-action bc-btn';
      button.textContent = track.src ? actions.idle : '暂不可播';
      button.disabled = !track.src;
      button.setAttribute('aria-label', track.src ? `播放 ${track.title}` : `${track.title} 暂不可播放`);
      details.append(title);
      row.append(details, button);
      if (track.src) {
        const time = document.createElement('span');
        time.className = 'soothing-time';
        const progress = document.createElement('progress');
        progress.className = 'soothing-progress';
        progress.setAttribute('aria-label', `${track.title} 播放进度`);
        const error = document.createElement('span');
        error.className = 'soothing-error';
        error.textContent = '播放失败';
        error.hidden = true;
        button.addEventListener('click', () => player.choose(track));
        details.append(time);
        const playback = document.createElement('div');
        playback.className = 'bc-list-col-wrap soothing-playback';
        const progressTrack = document.createElement('div');
        progressTrack.className = 'soothing-progress-track';
        const aura = document.createElement('span');
        aura.className = 'bc-aura soothing-progress-aura';
        aura.setAttribute('aria-hidden', 'true');
        progressTrack.append(progress, aura);
        playback.append(progressTrack, error);
        row.append(playback);
        controls.set(track, { row, button, time, progress, aura, error });
        renderProgress(track, 0, track.duration);
      }
      list.append(row);
    }
  }

  window.addEventListener('pagehide', player.pause);
  return player;
}
