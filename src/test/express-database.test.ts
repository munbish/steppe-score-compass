import { beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Requires a privileged test connection; never runs in app code or the browser.
const dbAvailable = Boolean(process.env['EXPRESS_TEST_DATABASE_URL']);
type Results = Record<string, unknown>;
let results: Results = {};

describe.skipIf(!dbAvailable)('Express live database rules (rollback-only fixtures)', () => {
 beforeAll(() => {
  const url = process.env['EXPRESS_TEST_DATABASE_URL'];
  if (!url) throw new Error('Database test connection is required');
  const sql = ['express-database.sql', 'express-child-security.sql', 'express-progress.sql', 'express-phase-three.sql']
   .map(file => readFileSync(`src/test/${file}`, 'utf8')).join('\n');
  const run = spawnSync('psql', [url, '-X', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`.split(url).join('[private connection]');
  if (run.status !== 0) throw new Error(`Express database tests failed: ${output}`);
  const match = output.match(/EXPRESS_TEST_RESULTS (\{[^\n]+\})/);
  const json = match?.[1];
  if (!json) throw new Error('Database test results were not returned');
  results = JSON.parse(json) as Results;
 }, 60000);

 it('seeds exactly eight Express categories', () => expect(results['category_count']).toBe(8));
 it('uses weights totaling 100', () => expect(results['weight_total']).toBe(100));
 it('maps 30 criteria to the eight specified categories', () => expect(results['category_distribution']).toEqual([
  ['legal_safety', 15, 4], ['product_service', 15, 4], ['operations_process', 15, 4], ['finance', 15, 4],
  ['sales_marketing', 10, 4], ['customer_experience', 10, 4], ['hr_culture', 10, 3], ['management_growth', 10, 3],
 ]));
 it('validates exactly 30 rollback-only criteria', () => expect(results['fixture_criteria_count']).toBe(30));
 it('contains exactly 30 approved production criteria', () => expect(results['approved_production_criteria']).toBe(30));
 it('blocks assessments before the approved methodology is ready', () => expect(results['unready_methodology_blocked']).toBe(true));
 it('accepts integer scores 0–4 and rejects out-of-range/fractional answers', () => expect(results['score_bounds']).toEqual([0, 4]));
 it('persists all five approved answer values', () => expect(results['all_five_answers']).toEqual([0, 1, 2, 3, 4]));
 it('prevents duplicate assessment/criterion answers', () => expect(results['duplicates_denied']).toBe(true));
 it('rejects caller-supplied creator identity', () => expect(results['creator_forgery_denied']).toBe(true));
 it('allows organization owners to create and save their assessments', () => expect(results['business_owner_authorized']).toBe(true));
 it('isolates cross-organization reads and writes', () => expect(results['cross_org_isolated']).toBe(true));
 it('allows explicitly enrolled Staff to save but not create', () => expect(results['staff_authorized']).toBe(true));
 it('requires explicit Staff membership', () => expect(results['staff_explicit_membership']).toBe(true));
 it('allows Consultants only within assigned organizations', () => expect(results['consultant_authorized']).toBe(true));
 it('allows authorized Super Admin access', () => expect(results['super_admin_authorized']).toBe(true));
 it('makes completed assessments, answers and results immutable', () => expect(results['completed_immutable']).toBe(true));
 it('keeps cancelled assessments immutable', () => expect(results['cancelled_immutable']).toBe(true));
 it('blocks direct client writes including calculated results', () => expect(results['client_writes_denied']).toBe(true));
 it('rejects mismatched criterion versions', () => expect(results['version_mismatch_denied']).toBe(true));
 it('protects assessment identity from changes', () => expect(results['identity_immutable']).toBe(true));
 it('requires all 30 answers for completion', () => expect(results['missing_answers_rejected']).toBe(true));
 it('scores all fours as 100', () => expect(results['all_fours_score']).toBe(100));
 it('scores all zeros as zero', () => expect(results['all_zeros_score']).toBe(0));
 it('calculates weighted categories as 57.5 for the mixed fixture', () => expect(results['mixed_weighted_score']).toBe(57.5));
 it('preserves calculation precision instead of display rounding', () => expect(results['fractional_score']).toBeCloseTo(5 / 6, 12));
 it('implements the five exact maturity intervals', () => expect(results['maturity_boundaries']).toEqual([
  'STARTER', 'STARTER', 'BASIC', 'BASIC', 'DEVELOPING', 'DEVELOPING', 'ESTABLISHED', 'ESTABLISHED', 'ADVANCED', 'ADVANCED',
 ]));
 it('keeps report reservations locked without storage paths', () => expect(results['reports_locked']).toBe(true));
 it('preserves definitions while permitting identical seed reapplication', () => expect(results['definitions_immutable_idempotent']).toBe(true));
 it('denies anonymous table and function access', () => expect(results['anonymous_denied']).toBe(true));
 it('restores all live table records after the test transaction', () => expect(results['all_records_unchanged']).toBe(true));
 it('supports all twelve universal business types', () => expect(results['business_types']).toEqual([
  'restaurant', 'cafe', 'fast_food', 'canteen', 'catering', 'mining_camp_catering', 'production', 'delivery', 'school_kindergarten', 'bakery', 'food_court', 'other',
 ]));
 it('does not change weighted scoring based on business type', () => expect(results['business_type_independent_score']).toBe(57.5));
});

it('preserves the exact existing Professional 70-criterion scoring engine', () => {
 const hash = createHash('sha256').update(readFileSync('src/lib/scoring.ts')).digest('hex');
 expect(hash).toBe('5afb7ef7b95d0efc28d810fba9d5d932cfa32fb5c3a88935d276bc91c305890b');
});