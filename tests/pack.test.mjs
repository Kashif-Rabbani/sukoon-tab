// node tests/pack.test.mjs
import assert from 'node:assert/strict';
import { columnsFor } from '../js/tabgroups.js';

// The screenshot case: two short groups stack, the tall ones keep their own column.
assert.deepEqual(columnsFor([110, 280, 80, 280], 4), [[0, 2], [1], [3]]);
// Room for everything side by side is not a reason to spread out: still packed.
assert.deepEqual(columnsFor([100, 100, 100], 5), [[0], [1], [2]]);
assert.deepEqual(columnsFor([200, 90, 90], 5), [[0], [1, 2]]);
// Too many columns for the width: masonry into the columns that fit.
assert.deepEqual(columnsFor([280, 280, 280, 100], 2), [[0, 2], [1, 3]]);
console.log('pack ok');
