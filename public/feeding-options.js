import { formatNursingDuration } from './nursing-timer.js';
export const feedingMethodLabels={direct:'母乳亲喂',breast_bottle:'瓶喂母乳',formula:'奶粉',unknown:'喂法未记录'};
// Separate visual cues make direct feeding and bottle feeding easy to distinguish.
export const feedingMethodIcons={direct:'breastfeeding',breast_bottle:'feeding',formula:'feeding',unknown:'feeding'};
export function planMethods(feedingType,breastMethod='direct') {
  const breast=breastMethod==='bottle'?'breast_bottle':'direct';
  return feedingType==='mixed'?[breast,'formula']:feedingType==='breast'?[breast]:['formula'];
}
export function feedingValue(row) {
  if(row.feeding_method==='direct')return row.left_duration_seconds==null&&row.right_duration_seconds==null?'母乳亲喂 · 未记时长':`母乳亲喂 · 左 ${formatNursingDuration(row.left_duration_seconds)} · 右 ${formatNursingDuration(row.right_duration_seconds)}`;
  const amount=`${row.amount_ml} 毫升`;
  return row.feeding_method&&row.feeding_method!=='unknown'?`${feedingMethodLabels[row.feeding_method]} · ${amount}`:amount;
}
export function exportFeedingAmount(row) {
  return row.feeding_method==='direct'?'亲喂（未计量）':`${row.amount_ml} 毫升`;
}
export function updateFeedingAmount(slider, output) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const progress = 100 * (slider.valueAsNumber - min) / (max - min);
  slider.style.setProperty('--feeding-amount-progress', `${progress}%`);
  output.textContent = `${slider.value} 毫升`;
}
export function getPlanFeedingType(id) {
  return document.getElementById(id).querySelector('input:checked').value;
}
export function setPlanFeedingType(id,value) {
  document.getElementById(id).querySelectorAll('input[type="radio"]').forEach(input=>{input.checked=input.value===value;});
}
export function updatePlanControls(ids) {
  const get=key=>document.getElementById(ids[key]);
  const type=getPlanFeedingType(ids.type),breast=type!=='formula',formula=type!=='breast';
  const directOnly=type==='breast'&&get('method').value==='direct';
  get('methodField').hidden=!breast;get('method').disabled=!breast;
  for(const field of ['brandField','stageField']) {
    get(field).hidden=!formula;
    get(field).querySelectorAll('input,select').forEach(input=>{input.disabled=!formula;});
  }
  get('amountField').hidden=directOnly;
  get('amountField').querySelector('input').disabled=directOnly;
  get('hint').textContent=directOnly?'母乳亲喂可记录左右侧时长，不设置毫升数。':'瓶喂默认奶量，每格调整 10 毫升。记录时可按实际奶量调整。';
}
