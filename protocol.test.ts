import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MEDICINE,
  DESTINATION_COORDS,
  MAPS_URL,
  ORIGIN_COORDS,
  PHARMACIES,
  WAVE_1_STATUS,
  WAVE_2_STATUS,
  acquireDispatchLock,
  buildDispatchConcurrencyLogs,
  getPharmaciesForWave,
  validateMedicine,
} from './protocol';

test('updated medicine, distance, and NECN/Apollo coordinates match specification', () => {
  assert.equal(DEFAULT_MEDICINE.name, 'Meropenem 1g Injection');
  assert.equal(DEFAULT_MEDICINE.dosageForm, 'IV Vial');
  assert.equal(DEFAULT_MEDICINE.quantity, '1 Vial');
  assert.equal(PHARMACIES.length, 3);
  assert.equal(PHARMACIES[0].name, 'Balaji Medical');
  assert.equal(PHARMACIES[0].fullName, 'Balaji Medical Hall');
  assert.equal(PHARMACIES[0].distanceKm, 2.0);
  assert.equal(PHARMACIES[0].distanceLabel, '2.0 km');
  assert.equal(ORIGIN_COORDS.lat, 14.432222);
  assert.equal(ORIGIN_COORDS.lng, 79.995);
  assert.equal(DESTINATION_COORDS.lat, 14.4254131);
  assert.equal(DESTINATION_COORDS.lng, 79.9577721);
  assert.equal(
    MAPS_URL,
    'https://www.google.com/maps/dir/?api=1&origin=14.432222,79.995&destination=14.4254131,79.9577721'
  );
});

test('wave 1 includes Balaji Medical at 2.0 km and wave 2 expands to 5km', () => {
  const wave1 = getPharmaciesForWave(1);
  const wave2 = getPharmaciesForWave(2);

  assert.deepEqual(
    wave1.map((p) => p.name),
    ['Balaji Medical']
  );
  assert.deepEqual(
    wave2.map((p) => p.name),
    ['Balaji Medical', 'Sai Ram Pharmacy', 'Gayatri Chemists']
  );
  assert.equal(WAVE_1_STATUS, 'Wave 1 (2km): Pinging nearby pharmacies...');
  assert.equal(WAVE_2_STATUS, 'Wave 2 (5km): Expanding search...');
});

test('atomic lock grants Balaji Medical and rejects Gayatri Chemists', () => {
  const logs = buildDispatchConcurrencyLogs();
  assert.equal(logs.length, 3);
  assert.equal(logs[0].text, '[02:14:01] Balaji Medical tapped YES');
  assert.equal(logs[1].text, '[02:14:01] Gayatri Chemists tapped YES');
  assert.equal(
    logs[2].text,
    "[02:14:01] ATOMIC LOCK: Balaji Medical wins. Gayatri rejected ('Already Arranged')."
  );

  const third = acquireDispatchLock('Balaji Medical', PHARMACIES[1], '02:14:02');
  assert.equal(third.accepted, false);
  assert.equal(third.lockHolder, 'Balaji Medical');
});

test('medicine validation blocks blank medicine names', () => {
  assert.equal(validateMedicine(DEFAULT_MEDICINE).valid, true);
  const emptyResult = validateMedicine({
    name: '   ',
    dosageForm: 'IV Vial',
    quantity: '1 Vial',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.error);
});
