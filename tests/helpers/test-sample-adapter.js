/**
 * Test Sample Adapter
 *
 * Fake implementation for testing that returns controlled data.
 * No external dependencies - just returns what you tell it to return.
 *
 * Usage in tests:
 *   const adapter = new TestSampleAdapter()
 *     .withItems([{ id: '1', name: 'Test', value: 42, timestamp: '...' }])
 *     .withActionResult({ id: 'act-1', success: true, message: 'Done' });
 *
 *   const service = new SampleService(adapter);
 *   const items = await service.getSampleItems({});
 *   // items will be what you configured with .withItems()
 */

class TestSampleAdapter {
  constructor() {
    this.items = [];
    this.actionResult = {
      id: 'test-action',
      success: true,
      message: 'Test action completed'
    };
    this.throwError = null;
  }

  /**
   * Configure items to return from getSampleItems()
   */
  withItems(items) {
    this.items = items;
    return this;
  }

  /**
   * Configure result to return from performSampleAction()
   */
  withActionResult(result) {
    this.actionResult = result;
    return this;
  }

  /**
   * Make the adapter throw an error on next call
   */
  withError(error) {
    this.throwError = error;
    return this;
  }

  /**
   * Get sample items (returns configured items)
   */
  async getSampleItems() {
    if (this.throwError) {
      const error = this.throwError;
      this.throwError = null; // Reset for next call
      throw error;
    }
    return this.items;
  }

  /**
   * Perform sample action (returns configured result)
   */
  async performSampleAction(options) {
    if (this.throwError) {
      const error = this.throwError;
      this.throwError = null; // Reset for next call
      throw error;
    }
    return this.actionResult;
  }
}

module.exports = { TestSampleAdapter };
