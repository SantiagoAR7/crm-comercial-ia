import test from 'node:test';
import assert from 'node:assert/strict';
import {
  campaignWarrantyState,
  isExactOutOfWarrantyCategory,
} from '../src/services/campaign-exclusions.js';

test('campaign calls require category 01 evidence and fail closed otherwise', () => {
  for (const value of ['01', '1', ' 01 ']) {
    assert.equal(isExactOutOfWarrantyCategory({ source_snapshot: { IDCategoriaActivo: value } }), true);
  }

  for (const value of ['03', '3', '', null, undefined, 'FUERA_DE_GARANTIA']) {
    assert.equal(isExactOutOfWarrantyCategory({ source_snapshot: {
      IDCategoriaActivo: value,
      warranty_status: 'FUERA_DE_GARANTIA',
    } }), false);
  }
});

test('category 03 wins over a contradictory stored status', () => {
  const record = {
    source_snapshot: {
      IDCategoriaActivo: '03',
      warranty_status: 'FUERA_DE_GARANTIA',
    },
  };
  assert.equal(campaignWarrantyState(record).status, 'EN_GARANTIA');
  assert.equal(isExactOutOfWarrantyCategory(record), false);
});
