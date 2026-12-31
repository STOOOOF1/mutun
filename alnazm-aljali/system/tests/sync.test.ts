import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, setStatus, upsertNote } from '../src/lib/state';
import { mergeStates } from '../src/lib/merge';

test('دمج جهازين لا يمحو تقدمًا', () => {
  let a = emptyState();
  a = setStatus(a, ['v001'], 2, '2026-01-02').state;
  a = upsertNote(a, 'verse', 'v001', 'فائدة', '2026-01-02');
  let b = emptyState();
  b = setStatus(b, ['v002'], 3, '2026-01-03').state;
  b = { ...b, verses: { ...b.verses, v001: { st: 1 } } };
  const m = mergeStates(a, b);
  assert.equal(m.verses['v001'].st, 2);
  assert.equal(m.verses['v002'].st, 3);
  assert.equal(m.notes.length, 1);
  assert.ok(m.events.length >= 2);
});

test('الدمج مع لا شيء يعيد الوارد كما هو', () => {
  const s = emptyState();
  assert.equal(mergeStates(null, s), s);
});
