import { setupOperationForm } from '/operation.js';
import { setupAbnormalForm } from '/abnormal.js';
import { setupTemperatureForm } from '/temperature-form.js';
import { loadEventEdit } from '/event-edit.js';
import { api, showToast } from '/shared.js';
import { completedMonths } from '/nutrition.js';

const { operation: kind } = document.body.dataset;
const form = document.querySelector('.operation-panel > form');
const edit = await loadEventEdit(kind, form);

if (!edit?.failed) {
  const options = {
    edit,
    root: document,
    planId: new URLSearchParams(location.search).get('plan'),
    onError: showToast,
    onSaved: () => { location.href = edit ? '/?updated=' + kind + '#records' : '/?saved=' + kind; },
  };
  if (kind === 'abnormal') setupAbnormalForm(form, options);
  else if (kind === 'temperature') setupTemperatureForm(form, options);
  else setupOperationForm(kind, form, options);

  api('/api/baby').then(({ baby }) => {
    if (baby?.name) {
      document.querySelector('#brand-name').textContent = baby.name + '日常';
      document.title = document.querySelector('h1').textContent + ' · ' + baby.name + '日常';
    }
    if (edit || !baby?.birthday) return;
    const months = completedMonths(baby.birthday);
    if (months === null) return;
    const notice = kind === 'diaper' && months >= 12
      ? '宝宝已满 12 月龄，无需继续记录湿尿布观察。便便请使用「记便便」。'
      : kind === 'stool' && months >= 2
        ? '宝宝已满 2 月龄，便便记录入口已收起。如有异常，请使用「记异常」。'
        : '';
    if (notice) {
      const status = document.createElement('p');
      status.className = 'inline-note';
      status.textContent = notice;
      form.replaceWith(status);
    }
  }).catch(() => {});
}
