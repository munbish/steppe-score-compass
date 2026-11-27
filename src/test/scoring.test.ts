import {describe,it,expect} from 'vitest';
import {criteria,categories,calculateScore,calculateKpis,ratio} from '../lib/scoring';
describe('FOOD BIZ SCORE V1.0',()=>{
 it('contains exactly 70 unique criteria',()=>{expect(criteria).toHaveLength(70);expect(new Set(criteria.map(c=>c.id)).size).toBe(70)});
 it('uses category weights 25,20,15,10,10,10,10',()=>expect(categories.map(c=>c.weight)).toEqual([25,20,15,10,10,10,10]));
 it('scores all fives as 100',()=>expect(calculateScore(Object.fromEntries(criteria.map(c=>[c.id,5]))).overall).toBe(100));
 it('does not treat a missing answer as zero',()=>{const r=calculateScore({'financial-01':5,'financial-02':null});expect(r.categories[0]?.score).toBe(25);expect(r.coverage).toBeCloseTo(100/70);expect(r.overall).toBeNull()});
 it('averages assessed criteria by category weight',()=>expect(calculateScore({'financial-01':5,'financial-02':3}).categories[0]?.score).toBe(20));
 it('records an actual zero answer as assessed',()=>{const r=calculateScore({'financial-01':0});expect(r.assessed).toBe(1);expect(r.categories[0]?.score).toBe(0)});
});
describe('financial formulas',()=>{
 const k=calculateKpis({revenue:1000,foodCost:300,laborCost:200,directCost:350,operatingExpenses:400,netProfit:150,transactions:50,fte:5,seats:10,wasteCost:15,repeatCustomers:20,totalCustomers:80,previousRevenue:800,fixedCosts:200,contributionMarginRatio:0.5});
 for(const [name,value] of Object.entries({foodCost:30,laborCost:20,grossProfit:650,grossMargin:65,operatingProfit:250,operatingMargin:25,netMargin:15,averageCheck:20,revenuePerEmployee:200,revenuePerSeat:100,foodWaste:5,repeatRate:25,salesGrowth:25,breakEven:400}))
 it(name+' follows the specified formula',()=>expect(k[name as keyof typeof k]).toBe(value));
 it('handles zero denominators safely',()=>expect(ratio(100,0)).toBeNull());
 it('does not invent missing data',()=>expect(Object.values(calculateKpis({})).every(v=>v===null)).toBe(true));
});
