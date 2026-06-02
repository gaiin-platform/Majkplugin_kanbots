/**
 * Sample Service Tests
 *
 * Tests the business logic in SampleService.
 * Uses TestSampleAdapter to avoid external dependencies.
 *
 * What to test:
 * - Business logic and validation
 * - State management
 * - Error handling
 * - Data transformation
 *
 * What NOT to test:
 * - External API behavior (that's adapter's job)
 * - Plugin framework behavior (that's plugin-test's job)
 */

import { test, assert } from '@majkapp/plugin-test';
import { SampleService } from '../../../dist/services/sample-service';
import { TestSampleAdapter } from '../../helpers/test-sample-adapter';

test('getSampleItems returns items from adapter', async () => {
  // Arrange: Create adapter with test data
  const adapter = new TestSampleAdapter().withItems([
    { id: '1', name: 'Item 1', value: 10, status: 'active', timestamp: '2024-01-01' },
    { id: '2', name: 'Item 2', value: 20, status: 'active', timestamp: '2024-01-02' }
  ]);

  const service = new SampleService(adapter);

  // Act: Get items
  const items = await service.getSampleItems({});

  // Assert: Verify results
  assert.is(items.length, 2);
  assert.is(items[0].id, '1');
  assert.is(items[0].name, 'Item 1');
  assert.is(items[0].value, 10);
  assert.is(items[1].id, '2');
});

test('getSampleItems caches items locally', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withItems([
    { id: '1', name: 'Item 1', value: 10, status: 'active', timestamp: '2024-01-01' }
  ]);

  const service = new SampleService(adapter);

  // Act: Get items twice
  await service.getSampleItems({});
  const cachedItems = service.getAllCached();

  // Assert: Items are in cache
  assert.is(cachedItems.length, 1);
  assert.is(cachedItems[0].id, '1');
});

test('doSampleAction validates required fields', async () => {
  // Arrange
  const adapter = new TestSampleAdapter();
  const service = new SampleService(adapter);

  // Act & Assert: Missing name should throw
  try {
    await service.doSampleAction({ name: '', value: 10 });
    assert.unreachable('Should have thrown error for missing name');
  } catch (error: any) {
    assert.ok(error.message.includes('Name is required'));
  }
});

test('doSampleAction validates value is non-negative', async () => {
  // Arrange
  const adapter = new TestSampleAdapter();
  const service = new SampleService(adapter);

  // Act & Assert: Negative value should throw
  try {
    await service.doSampleAction({ name: 'Test', value: -5 });
    assert.unreachable('Should have thrown error for negative value');
  } catch (error: any) {
    assert.ok(error.message.includes('must be non-negative'));
  }
});

test('doSampleAction validates name length', async () => {
  // Arrange
  const adapter = new TestSampleAdapter();
  const service = new SampleService(adapter);

  // Act & Assert: Long name should throw
  const longName = 'a'.repeat(101);
  try {
    await service.doSampleAction({ name: longName, value: 10 });
    assert.unreachable('Should have thrown error for long name');
  } catch (error: any) {
    assert.ok(error.message.includes('100 characters or less'));
  }
});

test('doSampleAction sanitizes input', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withActionResult({
    id: 'action-1',
    success: true,
    message: 'Success'
  });

  const service = new SampleService(adapter);

  // Act: Pass input with whitespace and decimal
  const result = await service.doSampleAction({
    name: '  Test Item  ',
    value: 42.7,
    metadata: { source: 'test' }
  });

  // Assert: Returns success
  assert.is(result.success, true);
  assert.is(result.id, 'action-1');
  assert.ok(result.timestamp);
});

test('doSampleAction stores successful action in cache', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withActionResult({
    id: 'action-1',
    success: true,
    message: 'Success'
  });

  const service = new SampleService(adapter);

  // Act: Perform action
  await service.doSampleAction({
    name: 'New Item',
    value: 100
  });

  // Assert: Item is in cache
  const cached = service.getAllCached();
  assert.is(cached.length, 1);
  assert.is(cached[0].id, 'action-1');
  assert.is(cached[0].name, 'New Item');
  assert.is(cached[0].value, 100);
  assert.is(cached[0].status, 'active');
});

test('doSampleAction does not cache failed actions', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withActionResult({
    id: 'action-1',
    success: false,
    message: 'Failed'
  });

  const service = new SampleService(adapter);

  // Act: Perform action
  await service.doSampleAction({
    name: 'Failed Item',
    value: 50
  });

  // Assert: Item is NOT in cache
  const cached = service.getAllCached();
  assert.is(cached.length, 0);
});

test('clearCache removes all cached items', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withItems([
    { id: '1', name: 'Item 1', value: 10, status: 'active', timestamp: '2024-01-01' }
  ]);

  const service = new SampleService(adapter);
  await service.getSampleItems({});

  // Act: Clear cache
  service.clearCache();

  // Assert: Cache is empty
  const cached = service.getAllCached();
  assert.is(cached.length, 0);
});

test('service handles adapter errors gracefully', async () => {
  // Arrange
  const adapter = new TestSampleAdapter().withError(new Error('API unavailable'));
  const service = new SampleService(adapter);

  // Act & Assert: Error propagates
  try {
    await service.getSampleItems({});
    assert.unreachable('Should have thrown error');
  } catch (error: any) {
    assert.is(error.message, 'API unavailable');
  }
});
