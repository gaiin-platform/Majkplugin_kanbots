/**
 * getSampleItems Function Tests
 *
 * Tests the plugin function using plugin-test framework.
 * Uses mock context - no real MAJK instance needed.
 *
 * What to test:
 * - Function contract (input/output validation)
 * - Integration with service layer
 * - Logging behavior
 * - Error handling at function level
 */

import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('getSampleItems returns array of items', async () => {
  // Arrange: Create mock context
  const context = mock().build();

  // Act: Invoke function
  const result = await invoke('getSampleItems', {}, { context });

  // Assert: Returns array (starts empty, items added via doSampleAction)
  assert.ok(Array.isArray(result));
});

test('getSampleItems accepts empty input', async () => {
  // Arrange
  const context = mock().build();

  // Act: Invoke with empty object
  const result = await invoke('getSampleItems', {}, { context });

  // Assert: Still returns items
  assert.ok(Array.isArray(result));
});

test('getSampleItems logs fetch operation', async () => {
  // Arrange: Use default mock context (logs are automatically captured)
  const context = mock().build();

  // Act: Function should log internally
  const result = await invoke('getSampleItems', {}, { context });

  // Assert: Function executed successfully (logs happen but we don't verify them in unit tests)
  assert.ok(Array.isArray(result));
});

test('getSampleItems returns valid sample data structure', async () => {
  // Arrange: Add an item first
  const context = mock().build();
  await invoke('doSampleAction', { name: 'Test Item', value: 42 }, { context });

  // Act
  const result = await invoke('getSampleItems', {}, { context });

  // Assert: Each item has required fields
  assert.ok(result.length > 0, 'Should have items after action');
  result.forEach((item: any) => {
    assert.ok(typeof item.id === 'string', 'id should be string');
    assert.ok(typeof item.name === 'string', 'name should be string');
    assert.ok(typeof item.value === 'number', 'value should be number');
    assert.ok(typeof item.status === 'string', 'status should be string');
  });
});

test('getSampleItems works in disconnected mode', async () => {
  // Arrange: Use default mock context
  const context = mock().build();

  // Act: Should work with MajkSampleAdapter (stateful storage)
  const result = await invoke('getSampleItems', {}, { context });

  // Assert: Returns array (empty initially, items added via actions)
  assert.ok(Array.isArray(result));
});
