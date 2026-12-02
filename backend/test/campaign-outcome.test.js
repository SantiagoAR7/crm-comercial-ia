import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCampaignOutcome } from '../src/services/campaign-outcome.js';

test('INTERESADO requires explicit acceptance, prices and completed offer', () => {
  const complete = {
    validation: {
      explicitInterest: true,
      pricesCommunicated: true,
      offerCompleted: true,
    },
  };
  assert.equal(normalizeCampaignOutcome('INTERESADO', complete), 'INTERESADO');
  assert.equal(normalizeCampaignOutcome('INTERESADO', {}), 'NO_INTERESADO');
  assert.equal(normalizeCampaignOutcome('INTERESADO', {
    validation: { ...complete.validation, pricesCommunicated: false },
  }), 'NO_INTERESADO');
  assert.equal(normalizeCampaignOutcome('INTERESADO', {
    validation: { ...complete.validation, explicitInterest: false },
  }), 'NO_INTERESADO');
});

test('non-interest outcomes keep their operational meaning', () => {
  assert.equal(normalizeCampaignOutcome('NO_ANSWER'), 'SIN_RESPUESTA');
  assert.equal(normalizeCampaignOutcome('VOICEMAIL'), 'BUZON_DE_VOZ');
  assert.equal(normalizeCampaignOutcome('DNC'), 'NO_LLAMAR');
});
