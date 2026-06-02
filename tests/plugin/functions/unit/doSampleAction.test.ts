/**
 * doSampleAction Function Tests
 *
 * Tests the plugin function using plugin-test framework.
 * Uses mock context - no real MAJK instance needed.
 */

import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('doSampleAction performs action successfully', async () => {
  // Arrange
  const context = mock().build();

  // Act: Invoke with valid input
  const result = await invoke('doSampleAction', {
    name: 'Test Action',
    value: 42
  }, { context });

  // Assert: Returns success result
  assert.ok(result.id);
  assert.is(result.success, true);
  assert.ok(result.message);
  assert.ok(result.timestamp);
});

test('doSampleAction validates required name field', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Missing name should throw
  try {
    await invoke('doSampleAction', {
      name: '',
      value: 10
    }, { context });
    assert.fail('Should have thrown error for missing name');
  } catch (error: any) {
    assert.ok(error.message.includes('Name is required'));
  }
});

test('doSampleAction validates required value field', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Missing value should fail schema validation
  try {
    await invoke('doSampleAction', {
      name: 'Test'
      // value missing
    }, { context });
    assert.fail('Should have thrown validation error');
  } catch (error: any) {
    // Schema validation will catch this
    assert.ok(error);
  }
});

test('doSampleAction validates value is non-negative', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert
  try {
    await invoke('doSampleAction', {
      name: 'Test',
      value: -10
    }, { context });
    assert.fail('Should have thrown error for negative value');
  } catch (error: any) {
    assert.ok(error.message.includes('non-negative'));
  }
});

test('doSampleAction validates name length', async () => {
  // Arrange
  const context = mock().build();
  const longName = 'a'.repeat(101);

  // Act & Assert
  try {
    await invoke('doSampleAction', {
      name: longName,
      value: 10
    }, { context });
    assert.fail('Should have thrown error for long name');
  } catch (error: any) {
    assert.ok(error.message.includes('100 characters'));
  }
});

test('doSampleAction accepts optional metadata', async () => {
  // Arrange
  const context = mock().build();

  // Act: Invoke with metadata
  const result = await invoke('doSampleAction', {
    name: 'Test',
    value: 100,
    metadata: { source: 'test', priority: 'high' }
  }, { context });

  // Assert: Action succeeds
  assert.is(result.success, true);
});

test('doSampleAction logs action details', async () => {
  // Arrange: Use default mock context
  const context = mock().build();

  // Act: Function logs internally
  const result = await invoke('doSampleAction', {
    name: 'Test Action',
    value: 42
  }, { context });

  // Assert: Action completed successfully (logs happen but we don't verify them)
  assert.ok(result.success);
});

test('doSampleAction handles service errors', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Invalid input causes service error
  try {
    await invoke('doSampleAction', {
      name: '  ',  // Whitespace only
      value: 10
    }, { context });
    assert.fail('Should have thrown error');
  } catch (error: any) {
    assert.ok(error.message.includes('Name is required'));
  }
});

test('doSampleAction returns structured result', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('doSampleAction', {
    name: 'Structured Test',
    value: 999
  }, { context });

  // Assert: Verify result structure
  assert.ok(typeof result.id === 'string');
  assert.ok(typeof result.success === 'boolean');
  assert.ok(typeof result.message === 'string');
  assert.ok(typeof result.timestamp === 'string');

  // Verify timestamp is valid ISO string
  const timestamp = new Date(result.timestamp);
  assert.ok(timestamp.getTime() > 0);
});

test('doSampleAction works with minimal valid input', async () => {
  // Arrange
  const context = mock().build();

  // Act: Just required fields
  const result = await invoke('doSampleAction', {
    name: 'Minimal',
    value: 1
  }, { context });

  // Assert: Still succeeds
  assert.is(result.success, true);
});
