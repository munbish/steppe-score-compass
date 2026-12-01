import {describe,expect,it} from 'vitest';
import {QUICK_V2_MAX_RAW_SCORE, QUICK_V2_VERSION, quickV2AnswerOptions, quickV2AnswerSchema, quickV2BusinessTypes, quickV2MaturityLabels} from '@/lib/quick-v2';

const id='f404cd41-e41c-4a69-a71b-57f7734d9463';
const token='a'.repeat(40);

describe('Quick Score approved definitions',()=>{
 it('starts new assessments on the approved 2.1 definitions',()=>expect(QUICK_V2_VERSION).toBe('quick-2.1'));
 it('keeps 42 raw points for the fourteen scored questions',()=>expect(QUICK_V2_MAX_RAW_SCORE).toBe(42));
 it('reads the answer labels stored with each question',()=>{
  const options=quickV2AnswerOptions({'0':'Огт бүртгэдэггүй','1':'Заримдаа бүртгэдэг','2':'Сар бүр тогтмол бүртгэдэг','3':'Тогтмол бүртгэж, тайлан шинжилгээ хийдэг'});
  expect(options).toEqual([
   {score:0,label:'Огт бүртгэдэггүй'},
   {score:1,label:'Заримдаа бүртгэдэг'},
   {score:2,label:'Сар бүр тогтмол бүртгэдэг'},
   {score:3,label:'Тогтмол бүртгэж, тайлан шинжилгээ хийдэг'},
  ]);
 });
 it('falls back to the generic wording when a question carries no label',()=>{
  expect(quickV2AnswerOptions({})[0]?.label).toBe('Огт хэрэгжүүлдэггүй.');
  expect(quickV2AnswerOptions(null)[3]?.label).toBe('Системтэй, хэмжүүртэй хэрэгжүүлдэг.');
 });
 it('labels the four maturity bands from the master file',()=>{
  expect(quickV2MaturityLabels['QUICK_BASE']).toBe('Суурь түвшин');
  expect(quickV2MaturityLabels['QUICK_DEVELOPING']).toBe('Хөгжүүлэх шаардлагатай');
  expect(quickV2MaturityLabels['QUICK_STABLE']).toBe('Харьцангуй тогтвортой');
  expect(quickV2MaturityLabels['QUICK_SYSTEMATIC']).toBe('Системтэй удирдлагын түвшин');
 });
 it('keeps the six business types for the unscored first question',()=>expect(quickV2BusinessTypes.map(([code])=>code)).toEqual(['restaurant_cafe','catering_canteen','food_production','fast_food_delivery','hotel_resort','other']));
 it('requires a business type for the first question',()=>expect(quickV2AnswerSchema.safeParse({id,token,question_code:'Q01',current_question:1}).success).toBe(false));
 it('rejects a score outside the approved 0 to 3 range',()=>expect(quickV2AnswerSchema.safeParse({id,token,question_code:'Q02',current_question:2,answer_score:4}).success).toBe(false));
 it('accepts an approved answer for a scored question',()=>expect(quickV2AnswerSchema.safeParse({id,token,question_code:'Q02',current_question:2,answer_score:3}).success).toBe(true));
});
