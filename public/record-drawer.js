import { setupOperationForm } from '/operation.js';
import { setupAbnormalForm } from '/abnormal.js';
import { setupTemperatureForm } from '/temperature-form.js';

export function setupRecordDrawer(onSaved) {
  const actions = document.querySelector('#quick-actions');
  const dialog = document.querySelector('#record-drawer');
  if (!actions || !dialog?.showModal) return;

  const title = dialog.querySelector('#record-drawer-title');
  const content = dialog.querySelector('.record-drawer-content');
  const closeButton = dialog.querySelector('.record-drawer-close');
  const viewport = window.visualViewport;
  let session;

  function fitViewport() {
    if (!viewport || !dialog.open) return;
    const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    dialog.style.setProperty('--record-viewport-height', viewport.height + 'px');
    dialog.style.setProperty('--record-viewport-bottom', bottom + 'px');
  }

  function close() {
    if (!content.querySelector('[aria-busy="true"]')) dialog.close();
  }

  viewport?.addEventListener('resize', fitViewport);
  viewport?.addEventListener('scroll', fitViewport);
  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    if (event.target !== dialog) return;
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', event => {
    if (event.target !== dialog || !session) return;
    const { controller, trigger, cleanup } = session;
    session = undefined;
    cleanup?.();
    controller.abort();
    content.replaceChildren();
    if (trigger.getClientRects().length) trigger.focus({ preventScroll: true });
  });

  actions.addEventListener('click', async event => {
    const trigger = event.target.closest('a[data-record]');
    if (!trigger || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    if (session) return;

    const { record: kind } = trigger.dataset;
    const controller = new AbortController();
    const { signal } = controller;
    session = { controller, trigger };
    title.textContent = trigger.querySelector('.action-label').textContent;
    const loading = document.createElement('p');
    loading.setAttribute('role', 'status');
    loading.textContent = '正在打开表单…';
    content.replaceChildren(loading);
    dialog.showModal();
    fitViewport();

    try {
      const timeout = AbortSignal.timeout(10000);
      const requestSignal = AbortSignal.any?.([signal, timeout]) ?? signal;
      const response = await fetch(trigger.href, { signal: requestSignal });
      if (!response.ok) throw new Error('无法打开记录表单');
      const source = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (signal.aborted || !dialog.open) return;

      const form = source.querySelector('.operation-panel > form');
      const footer = form?.querySelector('.operation-footer');
      const message = form?.querySelector('#operation-message');
      if (!footer || !message) throw new Error('无法打开记录表单');
      const fields = document.createElement('div');
      fields.className = 'record-drawer-fields';
      const tip = source.querySelector('.operation-panel + .operation-tip');
      for (const node of [...form.childNodes]) {
        if (node !== footer) fields.append(node);
      }
      if (tip) fields.append(tip);
      form.classList.add('record-drawer-form');
      form.prepend(fields);

      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'record-drawer-cancel secondary-button bc-btn';
      cancel.textContent = '取消';
      cancel.addEventListener('click', close);
      footer.prepend(message, cancel);
      content.replaceChildren(form);
      const medicineDialog = source.querySelector('#common-medicine-dialog');
      if (medicineDialog) content.append(medicineDialog);

      const options = {
        root: content,
        signal,
        onSaved: () => {
          session.cleanup = undefined;
          dialog.close();
          onSaved(kind);
        },
      };
      const setup = { abnormal: setupAbnormalForm, temperature: setupTemperatureForm }[kind];
      session.cleanup = setup ? setup(form, options) : setupOperationForm(kind, form, options);
    } catch {
      if (signal.aborted || !dialog.open) return;
      loading.textContent = '暂时打不开表单。';
      const fallback = document.createElement('a');
      fallback.href = trigger.href;
      fallback.className = 'secondary-button bc-btn';
      fallback.textContent = '打开独立记录页';
      content.replaceChildren(loading, fallback);
    }
  });
}
