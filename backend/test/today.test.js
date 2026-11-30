const test = require('node:test');
const assert = require('node:assert/strict');
const { getDayRange } = require('../src/utils/today');

test('winter day in Europe/Stockholm is UTC+1', () => {
  const { start, end, dateKey } = getDayRange(
    new Date('2026-01-15T12:00:00Z'),
    'Europe/Stockholm',
  );

  assert.equal(dateKey, '2026-01-15');
  assert.equal(start.toISOString(), '2026-01-14T23:00:00.000Z');
  assert.equal(end.toISOString(), '2026-01-15T23:00:00.000Z');
});

test('DST start day in Europe/Stockholm is 23 hours long', () => {
  const { start, end, dateKey } = getDayRange(
    new Date('2026-03-29T12:00:00Z'),
    'Europe/Stockholm',
  );

  assert.equal(dateKey, '2026-03-29');
  assert.equal(start.toISOString(), '2026-03-28T23:00:00.000Z');
  assert.equal(end.toISOString(), '2026-03-29T22:00:00.000Z');
});

test('DST end day in Europe/Stockholm is 25 hours long', () => {
  const { start, end, dateKey } = getDayRange(
    new Date('2026-10-25T12:00:00Z'),
    'Europe/Stockholm',
  );

  assert.equal(dateKey, '2026-10-25');
  assert.equal(start.toISOString(), '2026-10-24T22:00:00.000Z');
  assert.equal(end.toISOString(), '2026-10-25T23:00:00.000Z');
});

test('date key follows local midnight, not UTC midnight', () => {
  const { dateKey, start } = getDayRange(
    new Date('2026-03-28T23:30:00Z'),
    'Europe/Stockholm',
  );

  assert.equal(dateKey, '2026-03-29');
  assert.equal(start.toISOString(), '2026-03-28T23:00:00.000Z');
});

test('UTC timezone produces a 24-hour window', () => {
  const { start, end, dateKey } = getDayRange(
    new Date('2026-11-28T12:00:00Z'),
    'UTC',
  );

  assert.equal(dateKey, '2026-11-28');
  assert.equal(start.toISOString(), '2026-11-28T00:00:00.000Z');
  assert.equal(end.toISOString(), '2026-11-29T00:00:00.000Z');
});
