// Unit tests for the pure business rules (no database needed). Run: npm test
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateMedicationInput, buildDoseTimes } = require('../src/services/scheduleService');
const { calcAdherence } = require('../src/services/adherenceService');
const { calcDaysOfSupply, needsAutoRefill } = require('../src/services/refillService');
const { isWithinTakeWindow } = require('../src/services/doseService');

const good = { name: 'Metformin', dosage: '500 mg', unitsPerDose: 1, frequencyPerDay: 2, timesOfDay: ['08:00', '20:00'], durationDays: 30, totalQuantity: 60 };

test('9.1 schedule: frequency x days doses, in UTC from the patient timezone', () => {
  const t = buildDoseTimes({ startDate: '2026-03-01', timesOfDay: ['08:00', '20:00'], durationDays: 30, timezone: 'Asia/Karachi' });
  assert.equal(t.length, 60);
  assert.equal(t[0].toISOString(), '2026-03-01T03:00:00.000Z'); // 08:00 PKT = 03:00 UTC
  assert.equal(t[1].toISOString(), '2026-03-01T15:00:00.000Z');
  assert.equal(t[59].toISOString(), '2026-03-30T15:00:00.000Z');
});

test('9.1 schedule: dayOffset extends a course', () => {
  const t = buildDoseTimes({ startDate: '2026-03-01', timesOfDay: ['09:00'], durationDays: 2, timezone: 'Asia/Karachi', dayOffset: 30 });
  assert.equal(t.length, 2);
  assert.equal(t[0].toISOString(), '2026-03-31T04:00:00.000Z');
});

test('FR-08 validation accepts a good medicine', () => assert.deepEqual(validateMedicationInput(good), []));

test('FR-08 validation rejects frequency / times mismatch, bad quantity, bad days, bad time', () => {
  const fields = (m) => validateMedicationInput({ ...good, ...m }).map((e) => e.field);
  assert.ok(fields({ timesOfDay: ['08:00'] }).includes('timesOfDay'));
  assert.ok(fields({ totalQuantity: 0 }).includes('totalQuantity'));
  assert.ok(fields({ durationDays: -3 }).includes('durationDays'));
  assert.ok(fields({ timesOfDay: ['8am', '20:00'] }).includes('timesOfDay'));
  assert.ok(fields({ frequencyPerDay: 9 }).includes('frequencyPerDay'));
  assert.ok(fields({ name: '' }).includes('name'));
});

test('9.4 adherence = taken / (taken + missed); no data is null (not 0%)', () => {
  assert.equal(calcAdherence(45, 5), 90);
  assert.equal(calcAdherence(0, 4), 0);
  assert.equal(calcAdherence(0, 0), null);
  assert.equal(calcAdherence(2, 1), 66.7);
});

test('9.5 refill example from the design doc: 10 tablets left, 1 x 2/day => 5 days => auto refill', () => {
  const med = { remainingQuantity: 10, unitsPerDose: 1, frequencyPerDay: 2, refillThresholdDays: 5, status: 'active' };
  assert.equal(calcDaysOfSupply(med), 5);
  assert.equal(needsAutoRefill(med, false), true);
  assert.equal(needsAutoRefill({ ...med, remainingQuantity: 12 }, false), false);
  assert.equal(needsAutoRefill(med, true), false); // already a pending request
  assert.equal(needsAutoRefill({ ...med, status: 'paused' }, false), false);
});

test('9.3 take window: 60 min before to 24 h after', () => {
  const due = new Date('2026-03-01T03:00:00Z');
  const at = (mins) => new Date(due.getTime() + mins * 60000);
  assert.equal(isWithinTakeWindow(due, at(-61)), false);
  assert.equal(isWithinTakeWindow(due, at(-60)), true);
  assert.equal(isWithinTakeWindow(due, at(0)), true);
  assert.equal(isWithinTakeWindow(due, at(24 * 60)), true);
  assert.equal(isWithinTakeWindow(due, at(24 * 60 + 1)), false);
});
