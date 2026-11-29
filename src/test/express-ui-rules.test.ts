import {describe,expect,it} from 'vitest';
import {categoryPriorities,expressBusinessCodes,expressProgress,expressSaveSchema} from '../lib/express';
const criteria=Array.from({length:30},(_,i)=>({criterion_code:`Q${String(i+1).padStart(2,'0')}`,category_id:'category'}));
const answers=Object.fromEntries(criteria.map(q=>[q.criterion_code,4]));
const base={organization_id:'f404cd41-e41c-4a69-a71b-57f7734d9463',scoring_version:'universal-1.1',business_type:'restaurant',current_question:1,action:'save',answers:{}};
describe('Express request and progress rules',()=>{
 it('has twelve shared business types',()=>expect(expressBusinessCodes).toEqual(['restaurant','cafe','fast_food','canteen','catering','mining_camp_catering','production','delivery','school_kindergarten','bakery','food_court','other']));
 it('starts with zero answered and 30 unanswered without preselection',()=>{const p=expressProgress(criteria,{});expect(p.answered).toBe(0);expect(p.unanswered).toHaveLength(30);expect(p.percent).toBe(0)});
 it('counts actual zeros as answered',()=>{const p=expressProgress(criteria,{Q01:0});expect(p.answered).toBe(1);expect(p.percent).toBeCloseTo(100/30)});
 it('requires all thirty valid answers for 100 percent progress',()=>{expect(expressProgress(criteria,answers).percent).toBe(100);expect(expressProgress(criteria,{...answers,Q30:5}).answered).toBe(29)});
 it('accepts all five integer answer values',()=>{for(let score=0;score<=4;score++)expect(expressSaveSchema.safeParse({...base,answers:{Q01:score}}).success).toBe(true)});
 for(const score of [-1,5,1.5])it(`rejects score ${score}`,()=>expect(expressSaveSchema.safeParse({...base,answers:{Q01:score}}).success).toBe(false));
 it('rejects N/A values',()=>expect(expressSaveSchema.safeParse({...base,answers:{Q01:null}}).success).toBe(false));
 it('rejects unrelated criteria',()=>expect(expressSaveSchema.safeParse({...base,answers:{'financial-01':4}}).success).toBe(false));
 it('rejects a missing thirtieth answer on completion',()=>{const {Q30:_,...partial}=answers;expect(expressSaveSchema.safeParse({...base,action:'complete',confirmed:true,answers:partial}).success).toBe(false)});
 it('requires explicit completion confirmation',()=>expect(expressSaveSchema.safeParse({...base,action:'complete',answers}).success).toBe(false));
 it('accepts confirmed thirty-answer completion',()=>expect(expressSaveSchema.safeParse({...base,action:'complete',confirmed:true,answers}).success).toBe(true));
 for(const field of ['total_score','category_scores','user_id','weight'])it(`rejects caller-supplied ${field}`,()=>expect(expressSaveSchema.safeParse({...base,[field]:100}).success).toBe(false));
 it('business type never changes answer validation',()=>{for(const type of expressBusinessCodes){const r=expressSaveSchema.parse({...base,business_type:type,answers});expect(r.answers).toEqual(answers);expect(r.scoring_version).toBe('universal-1.1')}});
});
describe('Actual-result priorities',()=>{
 const categories=[{percent:90,display_order:1},{percent:20,display_order:2},{percent:80,display_order:3}];
 it('uses actual highest scores for strengths',()=>expect(categoryPriorities(categories).strengths).toEqual([categories[0]]));
 it('uses actual lowest scores for improvement areas',()=>expect(categoryPriorities(categories).improvements).toEqual([categories[1]]));
 it('does not pretend equal categories differ in performance',()=>{const r=categoryPriorities([{percent:50,display_order:1},{percent:50,display_order:2}]);expect(r.tied).toBe(true);expect(r.strengths).toHaveLength(2);expect(r.improvements).toHaveLength(2)});
});