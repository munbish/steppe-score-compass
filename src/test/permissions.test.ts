import {describe,it,expect} from 'vitest';
import {navigationPermissions} from '../lib/permissions';
import {foodSafetyRisks,calculateScore,VERSION} from '../lib/scoring';
describe('Role navigation (database enforcement tested separately)',()=>{
 it('does not offer privileged navigation to signed-out users',()=>expect(navigationPermissions([])).toEqual({admin:false,consulting:false,register:false}));
 it('business owners have no consulting or admin navigation',()=>expect(navigationPermissions(['business_owner'])).toEqual({admin:false,consulting:false,register:true}));
 it('consultants get consulting navigation but not platform administration',()=>expect(navigationPermissions(['business_owner','consultant'])).toEqual({admin:false,consulting:true,register:false}));
 it('staff can assess but cannot register organizations or administer the platform',()=>expect(navigationPermissions(['business_owner','staff'])).toEqual({admin:false,consulting:false,register:false}));
 it('super admins can administer and register organizations',()=>expect(navigationPermissions(['super_admin'])).toEqual({admin:true,consulting:true,register:true}));
});
describe('Preserved methodology and independent safety flags',()=>{
 it('continues to use methodology 1.0',()=>expect(VERSION).toBe('1.0'));
 it('flags unimplemented food safety safeguards independently of overall score',()=>expect(foodSafetyRisks({'safety-04':0,'financial-01':0}).map(c=>c.id)).toEqual(['safety-04']));
 it('does not invent a safety failure from a missing answer',()=>expect(foodSafetyRisks({'safety-04':null,'safety-06':5})).toEqual([]));
 it('reproduces a partial result without replacing missing answers with zero',()=>{const input={'financial-01':5,'safety-04':0};const first=calculateScore(input);expect(first).toEqual(calculateScore(JSON.parse(JSON.stringify(input))));expect(first.assessed).toBe(2);expect(first.coverage).toBeCloseTo(2/70*100);expect(first.overall).toBeNull()});
});