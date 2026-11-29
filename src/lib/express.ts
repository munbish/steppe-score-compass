import {z} from 'zod';
import type {Database} from '@/integrations/supabase/types';

export const EXPRESS_VERSION='universal-1.1';
export const expressBusinessTypes=[
 ['restaurant','Ресторан'],['cafe','Кафе / Кофе шоп'],['fast_food','Түргэн хоол'],['canteen','Хоолны газар'],
 ['catering','Кейтеринг'],['mining_camp_catering','Уурхайн кемпийн хоол үйлчилгээ'],['production','Хүнсний үйлдвэрлэл'],
 ['delivery','Хоол хүргэлт'],['school_kindergarten','Сургууль / Цэцэрлэгийн хоол үйлчилгээ'],['bakery','Бэйкери / Амттан'],
 ['food_court','Фүүд корт'],['other','Бусад'],
] as const;
export const expressBusinessCodes=expressBusinessTypes.map(x=>x[0]);
export const expressAnswerLabels=['Огт хэрэгжүүлдэггүй','Эхлэл шат','Хөгжиж байгаа','Тогтсон системтэй','Маш сайн'] as const;
export const maturityLabels:Record<string,string>={STARTER:'Эхлэл шат',BASIC:'Суурь шат',DEVELOPING:'Хөгжлийн шат',ESTABLISHED:'Өрсөлдөх чадвартай',ADVANCED:'Мэргэжлийн түвшин'};
export const expressSaveSchema=z.strictObject({
 id:z.string().uuid().optional(),organization_id:z.string().uuid(),scoring_version:z.string().min(1).max(80),
 business_type:z.enum(expressBusinessCodes),current_question:z.number().int().min(1).max(30),
 action:z.enum(['save','complete']),answers:z.record(z.string().regex(/^Q(0[1-9]|[12][0-9]|30)$/),z.number().int().min(0).max(4)),
 confirmed:z.boolean().optional(),
}).superRefine((value,ctx)=>{
 if(value.action==='complete'&&(!value.confirmed||Object.keys(value.answers).length!==30))ctx.addIssue({code:'custom',message:'Бүх 30 асуултад хариулж, дуусгахыг баталгаажуулна уу.'});
});
export type ExpressAnswers=Record<string,number>;
export type ExpressCategory=Database['public']['Tables']['quick_scoring_categories']['Row'];
export type ExpressCriterion=Database['public']['Tables']['quick_scoring_criteria']['Row'];
export type ExpressResult=Database['public']['Tables']['quick_score_results']['Row'];
export function expressProgress<T extends Pick<ExpressCriterion,'criterion_code'|'category_id'>>(criteria:T[],answers:ExpressAnswers){
 const unanswered=criteria.filter(q=>!Number.isInteger(answers[q.criterion_code])||(answers[q.criterion_code]??-1)<0||(answers[q.criterion_code]??5)>4);
 const answered=criteria.length-unanswered.length;
 return {answered,unanswered,percent:criteria.length?answered/criteria.length*100:0};
}
export function resultCategories(categories:ExpressCategory[],breakdown:unknown){
 const parsed=z.record(z.string(),z.object({percent:z.number().min(0).max(100),weight:z.number(),weighted_score:z.number(),criteria_count:z.number()})).safeParse(breakdown);
 if(!parsed.success)throw new Error('Үнэлгээний үр дүн бүрэн бус байна.');
 return categories.map(category=>{const score=parsed.data[category.category_code];if(!score||score.weight!==category.weight||score.criteria_count!==category.expected_criteria)throw new Error('Ангиллын үр дүн тохирохгүй байна.');return {...category,...score};});
}
export function categoryPriorities<T extends {percent:number;display_order:number}>(categories:T[]){
 const sorted=[...categories].sort((a,b)=>a.percent-b.percent||a.display_order-b.display_order);
 const lowest=sorted[0]?.percent;const highest=sorted.at(-1)?.percent;
 return {improvements:sorted.filter(c=>c.percent===lowest),strengths:sorted.filter(c=>c.percent===highest),tied:lowest===highest};
}
export const expressTypeLabel=(code:string)=>expressBusinessTypes.find(t=>t[0]===code)?.[1]??code;
export const expressDate=(value:string|null)=>value?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ulaanbaatar'}).format(new Date(value)):'—';
export const expressDisplay=(value:number)=>new Intl.NumberFormat('mn-MN',{maximumFractionDigits:1}).format(value);