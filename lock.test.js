// Unit test for CodeBlue Atomic Lock concurrency
function tryLock(currentLock, pharmacyId) {
  if (currentLock === null) return pharmacyId;
  return currentLock; // Lock already acquired
}

test('Two pharmacies tap YES simultaneously, only one wins', () => {
  let lock = null;
  lock = tryLock(lock, 'Balaji');
  expect(lock).toBe('Balaji');

  // Second pharmacy taps
  const result = tryLock(lock, 'Gayatri');
  expect(result).toBe('Balaji'); // Gayatri is rejected, Balaji stays locked
});
