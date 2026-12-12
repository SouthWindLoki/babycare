import { updateFeedingAmount, updatePlanControls, getPlanFeedingType, setPlanFeedingType } from '/feeding-options.js';
import { $, api, localInputValue, showToast } from '/shared.js';
import { mountIcons } from '/icons.js';
mountIcons(document);
const kind = document.body.dataset.config;
const form = $('#config-form');
function setBrand(name) { $('#brand-name').textContent = name ? `${name}日常` : '宝宝日常'; }
function togglePlanFields(){updatePlanControls({type:'plan-feeding-type',method:'plan-breast-method',methodField:'plan-breast-field',brandField:'plan-brand-field',stageField:'plan-stage-field',amountField:'plan-amount-field',hint:'plan-feeding-hint'});}
function updateAmount() {
  const slider = $('#plan-amount');
  if (slider) updateFeedingAmount(slider, $('#plan-amount-output'));
}
function updateBirthWeight(){const value=$('#profile-birth-weight').value;$('#birth-weight-preview').textContent=value?`相当于 ${(Number(value)/500).toFixed(2)} 斤（${value} 克）`:'体重按克记录，填写后显示斤数。';}
if(kind==='profile')$('#profile-birth-weight').addEventListener('input',updateBirthWeight);
if(form)form.querySelector('button[type="submit"]').disabled=true;
async function load() {
  try { const profile=await api('/api/baby'); setBrand(profile.baby.name); if(kind==='profile'){ $('#profile-name').value=profile.baby.name||''; $('#profile-birthday').value=profile.baby.birthday||'';$('#profile-birth-weight').value=profile.baby.birth_weight_grams??'';$('#profile-birth-length').value=profile.baby.birth_length_mm==null?'':profile.baby.birth_length_mm/10;const sexInput=document.querySelector(`input[name="profile-sex"][value="${profile.baby.sex||''}"]`);if(sexInput)sexInput.checked=true;updateBirthWeight(); $('#profile-birthday').max=localInputValue().slice(0,10); } else if(kind==='plan') { const settings=await api('/api/settings'); setPlanFeedingType('plan-feeding-type',settings.feedingType); $('#plan-breast-method').value=settings.breastMethod||'direct'; $('#plan-formula-brand').value=settings.formulaBrand||''; $('#plan-formula-stage').value=settings.formulaStage||1; $('#plan-amount').value=Math.min(300,Math.max(10,settings.amountMl)); $('#plan-interval').value=settings.intervalHours; updateAmount(); togglePlanFields(); } if(form)form.querySelector('button[type="submit"]').disabled=false; } catch(error) { if (!$('#config-message')) return; $('#config-message').textContent=`${error.message}，请刷新页面重试`; }
}
if(kind==='plan'){ $('#plan-feeding-type').addEventListener('change',togglePlanFields); $('#plan-breast-method').addEventListener('change',togglePlanFields); $('#plan-amount').addEventListener('input',updateAmount); }
if (form) form.addEventListener('submit',async event=>{ event.preventDefault(); const button=form.querySelector('button'); button.disabled=true; $('#config-message').textContent='正在保存…'; try { let path,body;if(kind==='profile'){path='/api/baby';body={name:$('#profile-name').value,birthday:$('#profile-birthday').value,birthWeightGrams:$('#profile-birth-weight').value===''?null:Number($('#profile-birth-weight').value),birthLengthCm:$('#profile-birth-length').value===''?null:Number($('#profile-birth-length').value),sex:document.querySelector('input[name="profile-sex"]:checked')?.value||''};}else{path='/api/settings';body={intervalHours:Number($('#plan-interval').value),amountMl:Number($('#plan-amount').value),feedingType:getPlanFeedingType('plan-feeding-type'),breastMethod:$('#plan-breast-method').value,formulaBrand:$('#plan-formula-brand').value,formulaStage:Number($('#plan-formula-stage').value)};} const result=await api(path,{method:'PUT',body:JSON.stringify(body)});if(kind==='profile')setBrand(result.baby.name);$('#config-message').textContent='';location.href=`/baby.html?saved=${kind}`;}catch(error){$('#config-message').textContent=error.message;}finally{button.disabled=false;} });
load();
