export const $ = selector => document.querySelector(selector);
let toastTimer;
export function localInputValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function formatDate(value) {
  return formatDayLabel(value);
}
export function formatTime(value) { return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)); }
export function formatDayLabel(value, reference = new Date()) {
  const date = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return '';
  const dateStart = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const referenceStart = Date.UTC(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const difference = (dateStart - referenceStart) / 86400000;
  const description = difference === 0 ? '今天' : difference === -1 ? '昨天' : difference === 1 ? '明天' : '';
  const fullDate = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  return description ? `${description} · ${fullDate}` : fullDate;
}
export function showToast(message) {
  clearTimeout(toastTimer);
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}
export async function api(path, options = {}) {
  const now = new Date();
  const headers = {
    'Content-Type': 'application/json',
    'X-Today': localInputValue(now).slice(0, 10),
    'X-Day-Start': new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(),
    'X-Day-End': new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()
  };
  try {
    const timeout = AbortSignal.timeout(10000);
    const signal = options.signal
      ? AbortSignal.any?.([options.signal, timeout]) ?? options.signal
      : timeout;
    const response = await fetch(path, { ...options, headers, signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '操作失败，请稍后重试');
    return data;
  } catch (error) {
    if (error.name === 'TypeError' || error.name === 'TimeoutError') throw new Error('连接失败，请检查网络后重试');
    throw error;
  }
}

export function babyAge(birthday, date = new Date()) {
  if (!birthday) return '';
  const [year, month, day] = birthday.split('-').map(Number);
  const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const birth = Date.UTC(year, month - 1, day);
  let months = (date.getFullYear() - year) * 12 + date.getMonth() - (month - 1);
  function anniversary(count) {
    const last = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
    return Date.UTC(year, month - 1 + count, Math.min(day, last));
  }
  if (anniversary(months) > current) months--;
  const days = Math.floor((current - anniversary(months)) / 86400000);
  if (current < birth) return '生日尚未到来';
  return months > 0 ? `${months} 个月 ${days} 天` : `${days} 天`;
}

// Translate browser constraint feedback and keep it visible above the save action.
export function setupFormValidation(form, message) {
  let pending = false;
  form.addEventListener('invalid', event => {
    event.preventDefault();
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      const field = form.querySelector('input:invalid,select:invalid,textarea:invalid');
      if (!field) return;
      const label = field.labels?.[0];
      const name = label ? [...label.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim() || label.querySelector('span:last-child')?.textContent : '';
      let text = `请检查${name || '填写内容'}`;
      const validity = field.validity;
      if (validity.valueMissing) text = field.type === 'radio' || field.tagName === 'SELECT' ? `请选择${field.name === 'phototherapy' ? '是否照蓝光' : name || '对应选项'}` : `请填写${name || '必填内容'}`;
      else if (validity.rangeUnderflow) text = `${name || '数值'}不能小于 ${field.min}`;
      else if (validity.rangeOverflow) text = `${name || '数值'}不能大于 ${field.max}`;
      else if (validity.stepMismatch) text = `${name || '数值'}请按 ${field.step} 的间隔填写`;
      if (message) message.textContent = text;
      showToast(text);
      field.focus({preventScroll: true});
      field.scrollIntoView({block: 'center'});
    });
  }, true);
}
