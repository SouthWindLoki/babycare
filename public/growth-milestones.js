import { growthMilestones } from './growth-milestones-data.js';
import { api, showToast } from './shared.js';
import { completedMonths } from './nutrition.js';

const state = { baby: null, records: [], mode: 'add', milestone: null };
const $ = selector => document.querySelector(selector);
$('#milestone-back').addEventListener('click', () => {
  const sameOriginReferrer = document.referrer && new URL(document.referrer).origin === location.origin;
  if (sameOriginReferrer && history.length > 1) history.back();
  else location.replace('/#baby-profile');
});
const dialog = $('#milestone-dialog');
const form = $('#milestone-form');
const dateInput = $('#milestone-date');
const deleteButton = $('#milestone-delete');
const localDay = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const milestoneAge = occurredOn => {
  if (!state.baby?.birthday || !occurredOn) return '';
  const months = completedMonths(state.baby.birthday, new Date(`${occurredOn}T12:00:00`));
  return Number.isFinite(months) ? `${months} 月龄` : '';
};
const formatDay = day => day ? day.replaceAll('-', '.') : '';
function showPageStatus(message = '', error = false) {
  const element = $('#milestone-status');
  element.textContent = message;
  element.dataset.level = error ? 'error' : '';
}
function imageMarkup(milestone) {
  const image = milestone.image || (milestone.id === 'first-solid-food' ? '/assets/growth-milestones/first-solid-food.png' : '');
  if (image) return `<img src="${image}?v=20261211" alt="" loading="eager">`;
  return `<span class="milestone-art-placeholder milestone-art-${milestone.tint}" aria-hidden="true"><span>✦</span></span>`;
}
const pendingToggle = $('#pending-toggle');
function setPendingExpanded(expanded) {
  pendingToggle.setAttribute('aria-expanded', String(expanded));
  pendingToggle.textContent = expanded ? '收起' : '展开全部';
}
pendingToggle.addEventListener('click', () => {
  const expanded = pendingToggle.getAttribute('aria-expanded') !== 'true';
  setPendingExpanded(expanded);
  if (!expanded) $('.pending-section').scrollIntoView({ block: 'nearest' });
});

function renderPending() {
  const recorded = new Set(state.records.map(record => record.milestoneId));
  const pending = growthMilestones.filter(item => !recorded.has(item.id));
  $('#pending-count').textContent = `${pending.length} 项`;
  pendingToggle.hidden = pending.length <= 3;
  if (pendingToggle.hidden) setPendingExpanded(false);
  $('#pending-grid').replaceChildren(...pending.map(milestone => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'milestone-mini-card milestone-pending-card';
    button.dataset.milestoneId = milestone.id;
    button.setAttribute('aria-label', milestone.title);
    button.innerHTML = `${imageMarkup(milestone)}<strong>${milestone.title}</strong><small>待记录</small>`;
    button.addEventListener('click', () => openDialog(milestone, null));
    return button;
  }));
}
function renderTimeline() {
  const timeline = $('#timeline');
  timeline.replaceChildren();
  $('#recorded-count').textContent = `${state.records.length} 项`;
  $('#milestone-empty').hidden = state.records.length > 0;
  state.records.forEach((record, index) => {
    const milestone = growthMilestones.find(item => item.id === record.milestoneId);
    if (!milestone) return;
    const item = document.createElement('article');
    item.className = `milestone-event ${index % 2 ? 'milestone-event-right' : 'milestone-event-left'}`;
    item.dataset.milestoneId = milestone.id;
    item.innerHTML = `<div class="milestone-event-card-wrap"><button class="milestone-mini-card milestone-recorded-card milestone-tone-${milestone.tint}" type="button"><span class="milestone-card-art">${imageMarkup(milestone)}</span><strong>${milestone.title}</strong><small>${formatDay(record.occurredOn)} · ${milestoneAge(record.occurredOn)}</small></button></div><span class="milestone-event-dot" aria-hidden="true"></span><div class="milestone-event-meta"><strong aria-hidden="true">${milestone.title}</strong><time datetime="${record.occurredOn}">${formatDay(record.occurredOn)}</time><span>${milestoneAge(record.occurredOn)}</span></div>`;
    item.querySelector('button').addEventListener('click', () => openDialog(milestone, record));
    timeline.append(item);
  });
}
function render() {
  renderPending();
  renderTimeline();
}
function openDialog(milestone, record) {
  state.mode = record ? 'edit' : 'add';
  state.milestone = milestone;
  $('#milestone-dialog-kicker').textContent = record ? '已记录成就' : '记录成长时刻';
  $('#milestone-dialog-title').textContent = milestone.title;
  $('#milestone-dialog-art').innerHTML = imageMarkup(milestone);
  $('#milestone-dialog-art').dataset.tint = milestone.tint;
  $('#milestone-dialog-age').textContent = record ? `发生于 ${formatDay(record.occurredOn)} · ${milestoneAge(record.occurredOn)}` : '选择宝宝实际发生这个时刻的日期';
  $('#milestone-submit').textContent = record ? '保存修改' : '记录这个成就';
  deleteButton.hidden = !record;
  $('#milestone-dialog-status').textContent = '';
  dateInput.value = record?.occurredOn || localDay();
  dateInput.min = state.baby?.birthday || '';
  dateInput.max = localDay();
  dialog.showModal();
  dateInput.focus({ preventScroll: true });
}
deleteButton.addEventListener('click', async () => {
  if (!state.milestone || state.mode !== 'edit') return;
  if (!window.confirm(`确定删除“${state.milestone.title}”这条记录吗？`)) return;
  deleteButton.disabled = true;
  $('#milestone-dialog-status').textContent = '正在删除…';
  try {
    const data = await api(`/api/growth-milestones/${encodeURIComponent(state.milestone.id)}`, { method: 'DELETE' });
    state.records = data.milestones;
    closeDialog();
    render();
    showToast('成长成就已删除');
  } catch (error) {
    $('#milestone-dialog-status').textContent = `${error.message}，请重试。`;
  } finally {
    deleteButton.disabled = false;
  }
});
function closeDialog() {
  if (dialog.open) dialog.close('cancel');
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!state.milestone || !dateInput.value) return;
  const submit = $('#milestone-submit');
  submit.disabled = true;
  $('#milestone-dialog-status').textContent = '正在保存…';
  try {
    const path = state.mode === 'edit'
      ? `/api/growth-milestones/${encodeURIComponent(state.milestone.id)}`
      : '/api/growth-milestones';
    const data = await api(path, {
      method: state.mode === 'edit' ? 'PUT' : 'POST',
      body: JSON.stringify({ birthday: state.baby.birthday, milestoneId: state.milestone.id, occurredOn: dateInput.value })
    });
    state.records = data.milestones;
    closeDialog();
    render();
    showToast(state.mode === 'edit' ? '发生时间已更新' : '成长成就已记录');
    const target = document.querySelector(`[data-milestone-id="${CSS.escape(state.milestone.id)}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    target?.querySelector('button')?.focus({ preventScroll: true });
  } catch (error) {
    $('#milestone-dialog-status').textContent = `${error.message}，请重试。`;
  } finally {
    submit.disabled = false;
  }
});
dialog.querySelectorAll('[data-cancel]').forEach(button => button.addEventListener('click', closeDialog));
dialog.addEventListener('click', event => { if (event.target === dialog) closeDialog(); });
async function load() {
  try {
    const [profile, milestones] = await Promise.all([api('/api/baby'), api('/api/growth-milestones')]);
    state.baby = profile.baby;
    state.records = milestones.milestones;
    if (!state.baby?.birthday) {
      showPageStatus('请先在配置中心填写宝宝生日。', true);
      $('#pending-grid').innerHTML = '<p class="milestone-inline-empty">完成宝宝档案后，就可以记录成长里程碑。</p>';
      $('#timeline').replaceChildren();
      $('#milestone-empty').hidden = false;
      return;
    }
    showPageStatus('');
    render();
  } catch (error) {
    showPageStatus(`${error.message}，请刷新后重试。`, true);
  }
}
load();
