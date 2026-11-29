export const VERSION = '1.0';
export const categories = [
 { id: 'financial', name: 'Санхүүгийн гүйцэтгэл', short: 'Санхүү', weight: 25, tone: 'forest' },
 { id: 'operations', name: 'Үйл ажиллагааны үр ашиг', short: 'Үйл ажиллагаа', weight: 20, tone: 'green' },
 { id: 'sales', name: 'Борлуулалт ба бүтээмж', short: 'Борлуулалт', weight: 15, tone: 'mint' },
 { id: 'marketing', name: 'Маркетинг ба брэнд', short: 'Маркетинг', weight: 10, tone: 'gold' },
 { id: 'customer', name: 'Хэрэглэгчийн туршлага', short: 'Хэрэглэгч', weight: 10, tone: 'blue' },
 { id: 'hr', name: 'Хүний нөөц', short: 'Хүний нөөц', weight: 10, tone: 'olive' },
 { id: 'safety', name: 'Хүнсний аюулгүй байдал', short: 'Хүнсний аюулгүй байдал', weight: 10, tone: 'rose' },
] as const;
export const businessTypes = [
 ['restaurant','Ресторан'],['cafe','Кафе / Кофе шоп'],['canteen','Цайны газар'],['catering','Кейтеринг'],['production','Хүнс үйлдвэрлэл'],['institutional','Байгууллагын хоол үйлчилгээ'],
] as const;
const titles: Record<string, string[]> = {
 financial: ['Орлогын бүртгэл','Хүнсний өртгийн хяналт','Хөдөлмөрийн зардал','Нийт ашгийн хяналт','Үйл ажиллагааны ашиг','Цэвэр ашгийн хяналт','Мөнгөн урсгал','Төсөв ба төлөвлөлт','Алдагдалгүй ажиллах цэг','Санхүүгийн тайлагнал'],
 operations: ['Бараа материалын тооллого','Нөөцийн эргэлт','Хүнсний хаягдал','Жор ба порцын стандарт','Захиалга бэлтгэх хугацаа','Гал тогооны бүтээмж','Худалдан авалтын төлөвлөлт','Нийлүүлэгчийн үнэлгээ','Тоног төхөөрөмжийн засвар','Үйл ажиллагааны SOP'],
 sales: ['Дундаж чек','Борлуулалтын өсөлт','Ажилтны бүтээмж','Суудлын орлого','Өдөр тутмын үйлчлүүлэгч','Цэсийн ашигт ажиллагаа','Нэмэлт борлуулалт','Хүргэлтийн борлуулалт','Цагийн борлуулалтын шинжилгээ','Борлуулалтын зорилт'],
 marketing: ['Брэндийн байршуулалт','Зорилтот хэрэглэгч','Facebook идэвхжил','Instagram контент','Google Maps мэдээлэл','Маркетингийн төлөвлөгөө','Сурталчилгааны өгөөж','Контентын тогтмол байдал','Дижитал нэр хүнд','Урамшууллын үр дүн'],
 customer: ['Үйлчилгээний стандарт','Хэрэглэгчийн санал','Гомдол шийдвэрлэлт','Давтан үйлчлүүлэгч','Сэтгэл ханамжийн үнэлгээ','Захиалгын нарийвчлал','Хүлээлгийн хугацаа','Үйлчилгээний орчин','Үнэнч хэрэглэгчийн хөтөлбөр','Хүртээмж'],
 hr: ['Ажилтны тогтвор суурьшил','Ажлын байрны тодорхойлолт','Шинэ ажилтны сургалт','Тогтмол сургалт','Гүйцэтгэлийн үнэлгээ','Ээлжийн төлөвлөлт','Цалин урамшуулал','Хөдөлмөрийн аюулгүй байдал','Удирдлагын харилцаа','Ур чадварын төлөвлөгөө'],
 safety: ['HACCP тогтолцоо','Хувийн ариун цэвэр','Цэвэрлэгээ халдваргүйжүүлэлт','Температурын хяналт','Түүхий эдийн мөрдөн мөшгөлт','Хөндлөн бохирдлын сэргийлэлт','Хадгалалтын стандарт','Харшил үүсгэгчийн хяналт','Дотоод аудит','Хууль шаардлагын нийцэл'],
};
const evidence: Record<string,string> = {
 financial:'Сүүлийн 3 сарын санхүүгийн тайлан, POS бүртгэл, зардлын баримт.',
 operations:'Тооллогын бүртгэл, үйлдвэрлэлийн журнал, батлагдсан стандарт болон хугацааны хэмжилт.',
 sales:'POS тайлан, гүйлгээний тоо, ажиллах цаг, борлуулалтын төлөвлөгөө.',
 marketing:'Сошиал хуудас, кампанит ажлын тайлан, төсөв болон үр дүнгийн бүртгэл.',
 customer:'Санал асуулга, гомдлын бүртгэл, давтан үйлчлүүлэгчийн баталгаажсан мэдээлэл.',
 hr:'Ажилтны бүртгэл, сургалтын журнал, гэрээ болон гүйцэтгэлийн үнэлгээ.',
 safety:'Хүнсний аюулгүй байдлын журам, хяналтын хуудас, аудитын тайлан, температурын бүртгэл.',
};
export const scoreLabels = ['Хэрэгжээгүй','Маш сул','Хөгжиж байгаа','Суурь хэрэгжилт','Сайн хэрэгжилт','Тогтмол, нотолгоотой'];
export const criteria = categories.flatMap(c => (titles[c.id] ?? []).map((name,i)=>({
 id: `${c.id}-${String(i+1).padStart(2,'0')}`, category:c.id, name,
 question:`${name} тогтмол хэмжигдэж, баримтаар баталгаажсан, сайжруулалтын арга хэмжээ хэрэгждэг үү?`,
 evidence:evidence[c.id] ?? '', guidance:'0: Хэрэгжээгүй. 1: Тогтмол бус. 2: Хөгжүүлж байгаа. 3: Суурь стандарттай. 4: Тогтмол хяналттай. 5: Нотолгоонд тулгуурлан тогтмол сайжруулдаг.',
 weight:c.weight/10, kpi: `${c.id}.${i+1}`,
})));
export const businessGuidance: Record<string,string> = {
 restaurant:'Суудлын орлого, дундаж чек, цэсийн ашигт ажиллагаа, үйлчилгээний хугацааг түлхүү үнэлнэ.',
 cafe:'Кофены орцын өртөг, бариста бүтээмж, дундаж чек, давтан үйлчлүүлэгчийг хэмжинэ.',
 canteen:'Нэг порцын өртөг, өдөр тутмын хоолны тоо, үйлчлэх хугацаа, хүнсний хаягдлыг хэмжинэ.',
 catering:'Арга хэмжээний өртөг, гэрээний ашиг, үйлдвэрлэлийн хэмжээ, хүргэлтийн хугацааг хэмжинэ.',
 production:'Нэгж бүтээгдэхүүний өртөг, үйлдвэрлэлийн гарц, хаягдал, мөрдөн мөшгөлтийн бүртгэлийг үнэлнэ.',
 institutional:'Нэг хоолны өртөг, хоол тэжээлийн шаардлага, гэрээний нийцэл, ариун цэврийн хяналтыг үнэлнэ.',
};
export type Answers = Record<string, number | null>;
export function calculateScore(answers: Answers) {
 const result=categories.map(c=>{
  const scores=criteria.filter(x=>x.category===c.id).map(x=>answers[x.id]).filter((x):x is number=>typeof x==='number' && Number.isFinite(x) && x>=0 && x<=5);
  const score=scores.length ? scores.reduce((a,b)=>a+b,0)/scores.length/5*c.weight : null;
  return {...c, score, assessed:scores.length, percent:score===null?null:score/c.weight*100};
 });
 const assessed=result.reduce((a,b)=>a+b.assessed,0);
 // Do not silently assign unassessed categories a zero or normalize their weights.
 const overall=result.every(c=>c.score!==null) ? result.reduce((a,b)=>a+(b.score ?? 0),0) : null;
 return {overall, coverage:assessed/criteria.length*100, assessed, categories:result};
}
export type FinancialData = Record<string,number | null>;
export function ratio(a:number|null|undefined,b:number|null|undefined,m=100) {
 return typeof a==='number'&&typeof b==='number'&&Number.isFinite(a)&&Number.isFinite(b)&&b>0 ? a/b*m : null;
}
export function calculateKpis(d: FinancialData) {
 const difference=(a:number|null|undefined,b:number|null|undefined)=>typeof a==='number'&&typeof b==='number'?a-b:null;
 const grossProfit=difference(d['revenue'],d['directCost']);
 const operatingProfit=difference(grossProfit,d['operatingExpenses']);
 return {
 foodCost:ratio(d['foodCost'],d['revenue']), laborCost:ratio(d['laborCost'],d['revenue']),
 grossProfit,grossMargin:ratio(grossProfit,d['revenue']), operatingProfit,operatingMargin:ratio(operatingProfit,d['revenue']),
 netMargin:ratio(d['netProfit'],d['revenue']), averageCheck:ratio(d['revenue'],d['transactions'],1),
 revenuePerEmployee:ratio(d['revenue'],d['fte'],1),revenuePerSeat:ratio(d['revenue'],d['seats'],1),
 foodWaste:ratio(d['wasteCost'],d['foodCost']),repeatRate:ratio(d['repeatCustomers'],d['totalCustomers']),
 salesGrowth:ratio(difference(d['revenue'],d['previousRevenue']),d['previousRevenue']),breakEven:ratio(d['fixedCosts'],d['contributionMarginRatio'],1),
 };
}
export const kpiLabels: Record<keyof ReturnType<typeof calculateKpis>,string> = {
 foodCost:'Хүнсний өртөг',laborCost:'Хөдөлмөрийн зардал',grossProfit:'Нийт ашиг',grossMargin:'Нийт ашгийн хувь',operatingProfit:'Үйл ажиллагааны ашиг',operatingMargin:'Үйл ажиллагааны ашгийн хувь',netMargin:'Цэвэр ашгийн хувь',averageCheck:'Дундаж чек',revenuePerEmployee:'Нэг ажилтны орлого',revenuePerSeat:'Нэг суудлын орлого',foodWaste:'Хүнсний хаягдал',repeatRate:'Давтан үйлчлүүлэгч',salesGrowth:'Борлуулалтын өсөлт',breakEven:'Алдагдалгүй орлого',
};
export const percentKpis = new Set(['foodCost','laborCost','grossMargin','operatingMargin','netMargin','foodWaste','repeatRate','salesGrowth']);
export const formatNumber=(n:number|null|undefined,digits=0)=>n==null?'—':new Intl.NumberFormat('mn-MN',{maximumFractionDigits:digits}).format(n);
export const demoAnswers:Answers=Object.fromEntries(criteria.map((c,i)=>[c.id, i>=64?null:([4,4,3,5,3,4,4,3,4,3][i%10] ?? 3)]));
// Explicitly labeled example inputs, never persisted as real organizations.
export const demoFinancial:FinancialData={revenue:84500000,foodCost:28730000,laborCost:21125000,directCost:28730000,operatingExpenses:37405000,netProfit:12675000,transactions:2817,fte:12,seats:48,wasteCost:1436500,repeatCustomers:182,totalCustomers:520,previousRevenue:75852782,fixedCosts:18000000,contributionMarginRatio:0.55};

// A zero means an unimplemented food-safety safeguard, independently of total score.
export function foodSafetyRisks(answers:Answers){return criteria.filter(c=>c.category==='safety'&&answers[c.id]===0)}
