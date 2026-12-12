import { api, localInputValue, setupFormValidation } from './shared.js';
import { eventTimestamp, setupExistingPhoto } from './event-edit.js';
import { temperatureRanges } from './temperature-reference.js';
import { temperatureStatus } from './temperature-status.js';

export function setupTemperatureForm(form, { edit, onSaved, onError }) {
  const { measurementSite, otherSite, temperatureC, occurredAt, note } = form.elements;
  const message = form.querySelector('#operation-message');
  const guide = form.querySelector('#temperature-guide');
  const reference = form.querySelector('#temperature-reference');
  const reading = form.querySelector('.temperature-reading');
  const result = reading.querySelector('strong');
  const face = reading.querySelector('.temperature-face');
  const siteNote = form.querySelector('.temperature-site-note');
  const sources = form.querySelector('.temperature-sources');
  const [rangeSource, methodSource, who] = sources.children;
  const submit = form.querySelector('.operation-submit');
  let photoRemoved = false;

  setupFormValidation(form, message);
  if (!edit) occurredAt.value = localInputValue();

  const existing = edit?.record.observations[0];
  if (existing) {
    const isKnown = !existing.customMeasurementSite && existing.measurementSite !== '其他' &&
      Array.from(measurementSite.options).some(option => option.value === existing.measurementSite);
    measurementSite.value = isKnown ? existing.measurementSite : '其他';
    if (!isKnown) otherSite.value = existing.measurementSite;
    temperatureC.value = existing.temperatureC;
    const photo = form.querySelector('[data-temperature-photo]');
    setupExistingPhoto(edit, photo, photo.querySelector('img'), () => { photoRemoved = true; });
  }

  function selectedSite() {
    return measurementSite.value === '其他' ? otherSite.value.trim() : measurementSite.value;
  }

  function updateFeedback() {
    const other = measurementSite.value === '其他';
    otherSite.parentElement.hidden = !other;
    otherSite.required = other;
    otherSite.disabled = !other;
    guide.hidden = measurementSite.value === '';

    const site = selectedSite();
    const range = other ? undefined : temperatureRanges.get(site);
    const nextReference = range
      ? `参考范围 ${range.map(bound => bound.toFixed(1)).join('–')} °C`
      : measurementSite.value ? '参考范围请查看所用体温计的说明书。' : '';
    if (reference.textContent !== nextReference) reference.textContent = nextReference;
    sources.hidden = !range && measurementSite.value !== '额头';
    rangeSource.hidden = !range;
    methodSource.hidden = measurementSite.value !== '额头';
    who.hidden = site !== '腋下' || other;
    siteNote.hidden = !['口腔', '耳内', '额头'].includes(measurementSite.value);
    const notesBySite = {
      口腔: '中国共识建议满 5 岁且能配合的儿童可测口温。',
      耳内: '未满 6 月龄优先测腋温，耳温容易测不准。',
      额头: '额温可用于初步筛查，低月龄宝宝优先用电子体温计测腋温。',
    };
    siteNote.textContent = notesBySite[measurementSite.value] || '';

    const hasReading = site && temperatureC.value !== '' && temperatureC.validity.valid;
    const status = hasReading ? temperatureStatus(other ? '' : site, temperatureC.valueAsNumber) : null;
    reading.hidden = !status;
    reading.dataset.level = status?.level || '';
    const nextText = status?.text || '';
    if (result.textContent !== nextText) {
      face.innerHTML = status?.face || '';
      result.textContent = nextText;
    }
  }

  form.addEventListener('input', event => {
    if (!form.hasAttribute('aria-busy')) message.textContent = '';
    if ([measurementSite, otherSite, temperatureC].includes(event.target)) updateFeedback();
  });
  updateFeedback();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.hasAttribute('aria-busy')) return;

    const site = selectedSite();
    if (!site) {
      message.textContent = '请填写实际测量部位。';
      otherSite.focus();
      return;
    }
    form.setAttribute('aria-busy', 'true');
    submit.disabled = true;
    message.textContent = '正在保存，请稍等…';
    try {
      await api(edit?.path || '/api/abnormalities', {
        method: edit ? 'PUT' : 'POST',
        body: JSON.stringify({
          occurredAt: eventTimestamp(occurredAt, edit?.record.occurred_at),
          observations: [{
            category: 'temperature',
            symptoms: [],
            temperatureC: temperatureC.valueAsNumber,
            measurementSite: site,
            ...(measurementSite.value === '其他' ? { customMeasurementSite: true } : {}),
          }],
          note: note.value.trim(),
          ...(photoRemoved ? { photo: '' } : {}),
        }),
      });
    } catch (error) {
      message.textContent = error.message;
      onError?.(error.message);
      submit.disabled = false;
      return;
    } finally {
      form.removeAttribute('aria-busy');
    }
    onSaved();
  });
}
