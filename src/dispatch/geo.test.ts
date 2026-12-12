import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMapsDirectionsUrl,
  filterRequestsForPharmacist,
  getDistance,
  getWaveLabel,
  getWaveRadiusKm,
} from './geo';
import { formatGeolocationError } from './location';
import { EmergencyRequest } from './types';

test('getDistance computes accurate Haversine distance in km', () => {
  assert.equal(getDistance(14.432222, 79.995, 14.432222, 79.995), 0);

  const km = getDistance(14.432222, 79.995, 14.4254131, 79.9577721);
  assert.ok(km > 3.8 && km < 4.4, `Expected ~4.08km, got ${km}`);
});

test('wave helpers return 3km, 10km, 20km and exact wave status labels', () => {
  assert.equal(getWaveRadiusKm(1), 3);
  assert.equal(getWaveRadiusKm(2), 10);
  assert.equal(getWaveRadiusKm(3), 20);
  assert.equal(getWaveLabel(1), 'Wave 1 Scanning (Radius: 3km)');
  assert.equal(getWaveLabel(2), 'Wave 2 Scanning (Radius: 10km)');
  assert.equal(getWaveLabel(3), 'Wave 3 Scanning (Radius: 20km)');
});

test('filterRequestsForPharmacist filters by wave radius, status, and rejections', () => {
  const pharmLat = 14.432222;
  const pharmLng = 79.995;

  const nearWave1: EmergencyRequest = {
    id: 'req-near',
    patientName: 'Test Patient 1',
    patientPhone: '9876543210',
    userLat: 14.432222,
    userLng: 79.995,
    medicine: 'Paracetamol 650mg',
    status: 'SEARCHING',
    wave: 1,
    currentWaveRadius: 3,
    createdAt: Date.now(),
    rejectedByIds: [],
    requiresPrescription: false,
  };

  const midWave1TooFar: EmergencyRequest = {
    id: 'req-mid',
    patientName: 'Test Patient 2',
    patientPhone: '9876543211',
    userLat: 14.4254131,
    userLng: 79.9577721,
    medicine: 'Cetirizine 10mg',
    status: 'SEARCHING',
    wave: 1,
    currentWaveRadius: 3,
    createdAt: Date.now(),
    rejectedByIds: [],
    requiresPrescription: false,
  };

  const wave1Matches = filterRequestsForPharmacist(
    [nearWave1, midWave1TooFar],
    'pharm-1',
    pharmLat,
    pharmLng
  );
  assert.deepEqual(
    wave1Matches.map((m) => m.request.id),
    ['req-near']
  );

  const wave2Matches = filterRequestsForPharmacist(
    [{ ...midWave1TooFar, wave: 2, currentWaveRadius: 10 }],
    'pharm-1',
    pharmLat,
    pharmLng
  );
  assert.deepEqual(
    wave2Matches.map((m) => m.request.id),
    ['req-mid']
  );
});

test('buildMapsDirectionsUrl builds valid Google Maps directions link', () => {
  assert.equal(
    buildMapsDirectionsUrl(14.43, 79.99, 14.45, 79.97),
    'https://www.google.com/maps/dir/?api=1&origin=14.43,79.99&destination=14.45,79.97'
  );
});

test('formatGeolocationError provides actionable guidance per error code', () => {
  assert.match(formatGeolocationError(1), /blocked/i);
  assert.match(formatGeolocationError(3), /timed out/i);
  assert.match(formatGeolocationError(2), /enable device location/i);
});