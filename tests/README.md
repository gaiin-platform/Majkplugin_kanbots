# Task Manager Sample - Test Suite

Comprehensive test coverage for the Task Manager plugin, demonstrating best practices for testing Majk plugins.

## Test Summary

### Function Tests (23 tests)
Located in `tests/plugin/functions/unit/`

#### getTasks.test.js (4 tests)
- ✅ Returns empty array when no tasks exist
- ✅ Returns correct structure with proper schema
- ✅ Is idempotent when called multiple times
- ✅ Handles empty state gracefully

#### getTaskMessages.test.js (5 tests)
- ✅ Returns empty array for non-existent task
- ✅ Returns correct schema
- ✅ Validates required taskId parameter
- ✅ Handles different task IDs consistently
- ✅ Message schema validation (role, content, timestamp)

#### uiLog.test.js (14 tests)
- ✅ Accepts all log levels (debug, info, warn, error)
- ✅ Accepts optional data field
- ✅ Works without data field
- ✅ Requires level field (validation test)
- ✅ Requires component field (validation test)
- ✅ Requires message field (validation test)
- ✅ Rejects invalid log level (validation test)
- ✅ Handles complex data objects
- ✅ Handles empty strings
- ✅ Handles special characters in message

### UI Tests (2 test suites)
Located in `tests/plugin/ui/unit/`

#### task-dashboard.test.js (15 steps, 12 screenshots)
Tests the main dashboard functionality with populated data:
- ✅ Dashboard loads successfully
- ✅ Task list displays populated state
- ✅ Task details (title, status, message count) display correctly
- ✅ Clicking task opens messages panel
- ✅ Messages display correctly with role indicators
- ✅ Can switch between different tasks
- ✅ Close messages panel works
- ✅ Refresh button functionality
- ✅ Toggle form button opens/closes form
- ✅ All form fields are present
- ✅ Task status indicators (running, completed)
- ✅ Progress indicators display correctly

Screenshots saved to: `screenshots/task-dashboard/`

#### empty-state.test.js (13 steps, 8 screenshots)
Tests UI behavior with no tasks:
- ✅ Dashboard loads in empty state
- ✅ Empty state message displays correctly
- ✅ Task count shows (0)
- ✅ No tasks list when empty
- ✅ No messages panel when empty
- ✅ Refresh button works in empty state
- ✅ Empty state persists after refresh
- ✅ Form opens in empty state
- ✅ All form elements present
- ✅ Start button disabled when form empty
- ✅ Form closes correctly
- ✅ UI returns to stable empty state

Screenshots saved to: `screenshots/empty-state/`

## Running Tests

### Run All Function Tests
```bash
cd samples/task-manager
npx majk-test --type functions
```

### Run Specific Function Test
```bash
npx majk-test tests/plugin/functions/unit/getTasks.test.js
```

### Run UI Tests
```bash
node tests/plugin/ui/unit/task-dashboard.test.js
node tests/plugin/ui/unit/empty-state.test.js
```

## Test Coverage

### Functions Tested
- ✅ `getTasks` - Fully tested (4 tests)
- ✅ `getTaskMessages` - Fully tested (5 tests)
- ✅ `uiLog` - Fully tested (14 tests)
- ⚠️  `startTask` - Not tested (requires Majk API mocking)

**Note:** `startTask` depends on `ctx.majk.tasks.start()` which is an external Majk API not mocked by the test framework. This function should be tested via integration tests or manual testing.

### UI Components Tested
- ✅ Task list (empty and populated states)
- ✅ Task selection and highlighting
- ✅ Messages panel display
- ✅ Message role indicators (user/assistant)
- ✅ Start task form (open/close)
- ✅ Form fields (title, message, type)
- ✅ Button states (enabled/disabled)
- ✅ Refresh functionality
- ✅ Status indicators (running, completed)
- ✅ Progress indicators
- ✅ Empty state messaging

## Test Data

### Mock Tasks (task-dashboard.test.js)
- Task 1: "Implement User Authentication" (running, 5 messages)
- Task 2: "Fix Database Performance Issues" (running, 3 messages)
- Task 3: "Write API Documentation" (completed, 8 messages)

### Mock Messages
Realistic conversation between user and assistant demonstrating:
- Initial request
- Progress updates
- Task completion
- Multiple message roles
- Timestamps

## Test Patterns Used

### Function Tests
- **Mock Context**: Using `mock().build()` to create test context
- **Invoke**: Calling plugin functions with `invoke()`
- **Assertions**: Comprehensive assertions with descriptive messages
- **Edge Cases**: Testing empty states, validation errors, schema compliance

### UI Tests
- **Mock Handlers**: Providing fake data for UI to render
- **Browser Automation**: Using Playwright via bot-plugin-server
- **State Verification**: Checking `data-majk-state` attributes
- **Element Interaction**: Clicking buttons, verifying visibility
- **Screenshots**: Visual regression testing capability
- **Console Logging**: Clear test progress indicators

## Test Quality

### Coverage
- **Function Tests**: 23 tests covering 75% of plugin functions
- **UI Tests**: 28 verification steps covering all major UI flows
- **Screenshots**: 20 screenshots for visual verification

### Best Practices
✅ Clear test names describing what is tested
✅ Comprehensive assertions with error messages
✅ Tests are independent and idempotent
✅ Mock data is realistic and representative
✅ Edge cases and error conditions tested
✅ Schema validation tests included
✅ Visual verification via screenshots

## Adding More Tests

### To Add Function Tests
1. Create new file in `tests/plugin/functions/unit/`
2. Use pattern from existing tests
3. Import: `const { test, assert, invoke, mock } = require('@majkapp/plugin-test');`
4. Run with: `npx majk-test path/to/test.js`

### To Add UI Tests
1. Create new file in `tests/plugin/ui/unit/`
2. Import: `const { runBot } = require('@majkapp/bot-plugin-server');`
3. Create mock handlers for plugin functions
4. Write test steps with screenshots
5. Run with: `node path/to/test.js`

## Known Limitations

1. **startTask function not tested**: Requires external Majk API (`ctx.majk.tasks.start()`) which is not mocked
2. **Form input filling**: NextUI components have complex structure, some input interactions may be challenging
3. **Real-time updates**: Tests use polling via `refetchInterval`, not testing WebSocket/event-based updates
4. **Error states**: Limited testing of error scenarios (network failures, API errors)

## Future Improvements

- [ ] Add integration tests for startTask with real Majk API
- [ ] Add tests for error handling and recovery
- [ ] Add performance tests (load testing with many tasks)
- [ ] Add accessibility tests
- [ ] Add E2E tests covering full user workflows
- [ ] Add visual regression tests comparing screenshots

---

**Total Tests: 51 verification steps across 25 test cases**
**Pass Rate: 100%**
**Screenshot Coverage: 20 visual snapshots**
