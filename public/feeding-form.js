import { icon } from '/icons.js';
import { feedingMethodLabels, feedingMethodIcons, updateFeedingAmount } from '/feeding-options.js';
import { setupNursingTimer, formatNursingDuration } from '/nursing-timer.js';
import { api, formatDate, formatTime, localInputValue, setupFormValidation } from '/shared.js';
import { eventTimestamp } from '/event-edit.js';

function mountAmountControls(form) {
  const amount = form.querySelector('#feeding-amount-field');
  const slider = amount.querySelector('input');
  const label = slider.closest('label');
  const controls = form.querySelector('#feeding-amount-controls').content.cloneNode(true);
  label.htmlFor = slider.id;
  slider.classList.add(...controls.querySelector('input').classList);
  controls.querySelector('input').replaceWith(slider);
  const [decrement, increment] = controls.querySelectorAll('[data-amount-step]');
  controls.querySelector('.feeding-drawer-amount-value').append(amount.querySelector('output'));
  label.after(controls);
  const updateSteps = () => {
    decrement.disabled = slider.disabled || slider.valueAsNumber <= Number(slider.min);
    increment.disabled = slider.disabled || slider.valueAsNumber >= Number(slider.max);
  };
  slider.addEventListener('input', updateSteps);
  for (const step of [decrement, increment]) {
    step.addEventListener('click', () => {
      if (step === decrement) slider.stepDown();
      else slider.stepUp();
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  amount.querySelector('.field-hint').textContent = '可拖动滑杆，也可点按按钮，每次调整 10 毫升。';
}

export function setupFeedingForm(form, { edit, signal, onSaved, onError }) {
  const $ = selector => form.querySelector(selector);
  const button = $('button[type="submit"]');
  const message = $('#operation-message');
  setupFormValidation(form, message);
  const timeField = $('#event-time');
  if (!edit) timeField.value = localInputValue();
  const nursingTimer = setupNursingTimer(form, startedAt => {
    if (!edit) timeField.value = localInputValue(new Date(startedAt));
  }, edit, signal);
  api('/api/records', { signal }).then(({summary})=>{
    const previous=summary?.latestDirect;
    if(!previous){$('#previous-nursing-note').textContent='还没有亲喂记录';return;}
    $('#previous-nursing-date').textContent=`${formatDate(previous.fed_at)} · ${formatTime(previous.fed_at)}`;
    if(previous.left_duration_seconds==null||previous.right_duration_seconds==null){$('#previous-nursing-note').textContent='上次未记录左右侧时长';return;}
    $('#previous-nursing-left').textContent=formatNursingDuration(previous.left_duration_seconds);
    $('#previous-nursing-right').textContent=formatNursingDuration(previous.right_duration_seconds);
    $('#previous-nursing-durations').hidden=false;$('#previous-nursing-note').hidden=true;
  }).catch(() => {
    if (!signal?.aborted) $('#previous-nursing-note').textContent = '上次亲喂记录读取失败，请重新打开表单';
  });
  mountAmountControls(form);
  const slider=$('#amount-ml'); const output=$('#amount-output');
  const updateAmount = () => updateFeedingAmount(slider, output);
  updateAmount();
  slider.addEventListener('input', updateAmount);
  const methodOptions=$('#feeding-method-options');
  function updateFeedingMethod(){
    const direct=form.querySelector('[name="feedingMethod"]:checked')?.value==='direct';
    $('#feeding-amount-field').hidden=direct;slider.disabled=direct;slider.required=!direct;$('#direct-feeding-note').hidden=!direct;
    nursingTimer.setVisible(direct);
    slider.dispatchEvent(new Event('input'));
  }
  $('#feeding-methods').addEventListener('change',updateFeedingMethod);
  button.disabled=true;
  api('/api/settings', { signal }).then(settings=>{
    if(edit){
      const amount=edit.record.amount_ml??settings.amountMl,min=amount%10||10;
      slider.min=String(min);slider.max=String(Math.floor((Math.max(300,amount)-min)/10)*10+min);slider.step='10';
      $('#feeding-amount-field .field-hint').textContent = '已带出原记录奶量，可拖动滑杆或点按按钮，每次调整 10 毫升。';
    }
    slider.value=edit?.record.amount_ml??Math.min(300,Math.max(10,settings.amountMl));
    let methods=settings.feedingType==='formula'?['formula']:settings.feedingType==='breast'?[settings.breastMethod==='bottle'?'breast_bottle':'direct']:[settings.breastMethod==='bottle'?'breast_bottle':'direct',settings.breastMethod==='bottle'?'direct':'breast_bottle','formula'];
    if(edit)methods=[...new Set([edit.record.feeding_method,'direct','breast_bottle','formula'])];
    methodOptions.innerHTML=methods.map((method,index)=>`<label class="symptom-option feeding-method-option"><input type="radio" name="feedingMethod" value="${method}" ${index===0?'checked':''} required><span class="feeding-method-icon" aria-hidden="true">${icon(feedingMethodIcons[method] || 'feeding')}</span><span>${feedingMethodLabels[method]||'原记录未区分喂法'}</span></label>`).join('');
    if(!edit&&nursingTimer.hasDraft&&methods.includes('direct')){form.querySelector('[name="feedingMethod"][value="direct"]').checked=true;if(nursingTimer.startedAt)$('#event-time').value=localInputValue(new Date(nursingTimer.startedAt));}
    const mode=settings.feedingType==='mixed'?'混合喂养':settings.feedingType==='breast'?'母乳喂养':`奶粉 · ${settings.formulaBrand||'未配置'}`;
    $('#feeding-plan-note').textContent=`当前计划：${mode}，参考间隔 ${settings.intervalHours} 小时`;
    updateFeedingMethod();button.disabled=false;
  }).catch(error => {
    if (!signal?.aborted) $('#feeding-plan-note').textContent = error.message + '，请重新打开表单';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;

    const data = new FormData(form);
    const feedingMethod = data.get('feedingMethod');
    const direct = feedingMethod === 'direct';
    const payload = {
      fedAt: eventTimestamp(timeField, edit?.record.fed_at || edit?.record.occurred_at),
      feedingMethod,
      amountMl: direct ? null : Number(data.get('amountMl')),
      note: data.get('note'),
      ...(direct ? nursingTimer.payload() : {}),
    };

    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    message.textContent = '正在保存，请稍等…';
    try {
      await api(edit?.path || '/api/records', {
        method: edit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
    } catch (error) {
      message.textContent = error.message;
      onError?.(error.message);
      button.disabled = false;
      form.removeAttribute('aria-busy');
      return;
    }
    form.removeAttribute('aria-busy');
    if (edit || direct) nursingTimer.clear();
    onSaved();
  });

  return nursingTimer.pause;
}
