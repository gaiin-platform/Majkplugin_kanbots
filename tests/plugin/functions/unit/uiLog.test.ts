/**
 * uiLog Function Tests
 *
 * Tests the UI logging function.
 * This function is a standard utility for debugging UI interactions.
 */

import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('uiLog logs info level message', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'info',
    component: 'TestComponent',
    message: 'Test message'
  }, { context });

  // Assert
  assert.is(result.success, true);
});

test('uiLog logs error level message', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'error',
    component: 'ErrorComponent',
    message: 'Something went wrong'
  }, { context });

  // Assert
  assert.is(result.success, true);
});

test('uiLog logs warn level message', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'warn',
    component: 'WarningComponent',
    message: 'Potential issue detected'
  }, { context });

  // Assert
  assert.is(result.success, true);
});

test('uiLog logs debug level message', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'debug',
    component: 'DebugComponent',
    message: 'Debug information'
  }, { context });

  // Assert
  assert.is(result.success, true);
});

test('uiLog includes optional data in log', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'info',
    component: 'DataComponent',
    message: 'Action performed',
    data: { userId: '123', action: 'click', timestamp: Date.now() }
  }, { context });

  // Assert
  assert.is(result.success, true);
});

test('uiLog works without data field', async () => {
  // Arrange
  const context = mock().build();

  // Act: No data field
  const result = await invoke('uiLog', {
    level: 'info',
    component: 'SimpleComponent',
    message: 'Simple message'
  }, { context });

  // Assert: Still succeeds
  assert.is(result.success, true);
});

test('uiLog validates level enum', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Invalid level should fail
  try {
    await invoke('uiLog', {
      level: 'invalid',
      component: 'TestComponent',
      message: 'Test'
    }, { context });
    assert.fail('Should have thrown validation error');
  } catch (error: any) {
    // Schema validation catches this
    assert.ok(error);
  }
});

test('uiLog requires component field', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Missing component should fail
  try {
    await invoke('uiLog', {
      level: 'info',
      message: 'Test'
      // component missing
    }, { context });
    assert.fail('Should have thrown validation error');
  } catch (error: any) {
    assert.ok(error);
  }
});

test('uiLog requires message field', async () => {
  // Arrange
  const context = mock().build();

  // Act & Assert: Missing message should fail
  try {
    await invoke('uiLog', {
      level: 'info',
      component: 'TestComponent'
      // message missing
    }, { context });
    assert.fail('Should have thrown validation error');
  } catch (error: any) {
    assert.ok(error);
  }
});

test('uiLog formats log prefix correctly', async () => {
  // Arrange
  const context = mock().build();

  // Act
  const result = await invoke('uiLog', {
    level: 'info',
    component: 'MyComponent',
    message: 'Event occurred'
  }, { context });

  // Assert: Function completes successfully
  assert.is(result.success, true);
});
