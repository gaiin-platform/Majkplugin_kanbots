# Testing Guide for MAJK Plugins

## Quick Reference

| Test Type | Command | When to Use |
|-----------|---------|-------------|
| **Function Tests** | `npm test` | Test backend logic and business rules (FAST - start here!) |
| **Contract Tests** | `npm run test:contract` | Automated UI testing with mocks, screenshots, and documentation |
| **E2E Tests (Real MAJK)** | `MAJK_PLUGIN_URL="..." npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts` | Test against real MAJK instance with real backend |
| **Ad-Hoc Testing** | `npx @majkapp/bot-plugin-server` | Quick visual checks, manual exploration |

**Testing workflow**: Start with function tests (fast feedback) → Add contract tests (UI automation with mocks) → Use E2E tests (real MAJK integration) → Use ad-hoc for quick visual checks.

---

## 1. Function Tests (Backend Logic)

**Start here!** Function tests are fast (~1s for 25 tests) and test your core business logic without any UI.

### How to Run

```bash
npm test
```

This runs all tests in:
- `tests/plugin/functions/unit/` - Plugin function tests
- `tests/domain/services/` - Service layer tests

### What Gets Tested

- **Plugin functions**: Input/output validation, schema compliance
- **Service layer**: Business logic, data processing
- **Error handling**: Validation, edge cases
- **Domain logic**: Core functionality independent of MAJK

### Writing Function Tests

Create tests in `tests/plugin/functions/unit/yourFunction.test.ts`:

```typescript
import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('doSampleAction performs action successfully', async () => {
  // Arrange: Create mock MAJK context (no real instance needed)
  const context = mock().build();

  // Act: Call your plugin function
  const result = await invoke('doSampleAction', {
    name: 'Deploy App',
    value: 100
  }, { context });

  // Assert: Verify results
  assert.ok(result.id);
  assert.is(result.success, true);
  assert.ok(result.message);
});

test('doSampleAction validates required fields', async () => {
  const context = mock().build();

  try {
    await invoke('doSampleAction', { name: '', value: 10 }, { context });
    assert.fail('Should have thrown error');
  } catch (error: any) {
    assert.ok(error.message.includes('Name is required'));
  }
});
```

**Key Concepts:**

- **`mock()`**: Creates a fake MAJK context with in-memory storage
- **`invoke(functionName, input, { context })`**: Calls your plugin function
- **`assert`**: Test assertions
  - `assert.ok(value)` - truthy check
  - `assert.is(actual, expected)` - equality
  - `assert.fail(message)` - explicit failure
  - `assert.unreachable(message)` - should never execute

**Pro Tips:**
- Run frequently during development (< 1 second for full suite)
- Test validation logic thoroughly (empty strings, negative numbers, etc.)
- Use descriptive test names that explain what's being tested
- Keep tests isolated - each test should be independent

---

## 2. Contract Tests (Automated UI Testing)

Contract tests automate UI interactions, capture screenshots at each step, and generate user documentation.

### How to Run

```bash
npm run test:contract
```

This runs all tests in `tests/plugin/ui/e2e/` and `tests/plugin/ui/journeys/`.

### What Gets Tested

- **UI interactions**: Button clicks, form inputs, navigation
- **User journeys**: Complete workflows from start to finish
- **Visual regression**: Screenshots prove UI state at each step
- **Contract compliance**: UI elements match defined contracts
- **State transitions**: empty → formOpen → populated

### Test Structure

Contract tests live in `tests/plugin/ui/e2e/`:

```typescript
import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

// Mock handlers return fake data (no real backend needed)
const mockHandlers = {
  async getSampleItems() {
    return [];  // Returns empty array initially
  },

  async doSampleAction({ name, value }: any) {
    return {
      id: 'sample-1',
      success: true,
      message: `Action '${name}' created successfully`,
      timestamp: new Date().toISOString()
    };
  },

  async uiLog({ level, component, message, data }: any) {
    console.log(`[UI:${component}] ${message}`, data || '');
    return { success: true };
  }
};

(async () => {
  await runBot(
    {
      plugin: {
        dir: process.cwd(),
        assetPathPrefix: '/plugin-screens'
      },
      handlers: mockHandlers,
      output: {
        screenshots: './screenshots/my-test'
      },
      browser: {
        headless: true,
        slowMo: 300  // Slow down to see actions clearly
      }
    },
    async (bot) => {
      const page = bot.getPage();

      const journey = new UserJourney(bot, page, {
        pageName: 'my-test',
        screenshotsDir: './screenshots/my-test',
        artifactsDir: './.journey-artifacts'
      });

      // Link this journey to a use case
      journey.useCase('myUseCase', SampleDashboard.useCases.createAction);

      journey
        .step({
          title: 'Open Dashboard',
          description: 'Navigate to the plugin',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot) => {
            await bot.navigate();
            await page.waitForTimeout(1500);
          }
        })
        .step({
          title: 'Click Action Button',
          description: 'Open the action form',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            // selectors automatically finds elements by contract
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(800);
          }
        })
        .step({
          title: 'Fill Form',
          description: 'Enter action details',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionNameInput).fill('Deploy App');
            await page.locator(selectors.actionValueInput).fill('100');
            await page.waitForTimeout(500);
          }
        })
        .step({
          title: 'Submit Action',
          description: 'Create the action',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.submitActionButton).click();
            await page.waitForTimeout(1500);

            // Add programmatic checks
            const itemCount = await page.locator(selectors.itemNavItem).count();
            if (itemCount !== 1) {
              throw new Error(`Expected 1 item, found ${itemCount}`);
            }
          }
        });

      await journey.execute();
    }
  );
})();
```

**Key Concepts:**

1. **Mock Handlers**: Return fake data so tests don't need real APIs
2. **UserJourney**: Sequence of steps that captures screenshots
3. **Contracts**: Define UI elements and expected states (in `ui/src/contracts/`)
4. **Selectors**: Automatically find elements by contract ID
5. **States**: Verify UI is in the correct state after each action

### Contract-First Testing

Contracts define your UI's testable surface in `ui/src/contracts/YourContract.contract.ts`:

```typescript
import { createContract } from '@majkapp/journey';

export const SampleDashboard = createContract({
  name: 'SampleDashboard',

  // UI elements tests can interact with
  elements: {
    actionButton: 'Button to open action form',
    actionForm: 'Form container for creating actions',
    actionNameInput: 'Input field for action name',
    actionValueInput: 'Input field for action value',
    submitActionButton: 'Button to submit the action',
    itemsList: 'Container for the list of items',
    itemNavItem: 'Individual item in the navigation',
    noItemsMessage: 'Empty state message'
  },

  // Expected UI states
  states: {
    empty: {
      description: 'Dashboard with no items',
      requiredElements: ['noItemsMessage', 'actionButton'],
      forbiddenElements: ['actionForm', 'itemNavItem']
    },
    formOpen: {
      description: 'Form is visible and ready for input',
      requiredElements: ['actionForm', 'actionNameInput', 'actionValueInput']
    },
    populated: {
      description: 'Dashboard shows at least one item',
      requiredElements: ['itemsList', 'itemNavItem'],
      forbiddenElements: ['noItemsMessage']
    }
  },

  // User workflows to test
  useCases: {
    createAction: {
      narrative: 'How to Create a Sample Action',
      overview: 'Walk through creating your first action',
      acceptanceCriteria: [
        'Empty state clearly shows no items',
        'User can open form',
        'Created item appears in list'
      ]
    }
  }
});
```

**Tag your React components** with contract IDs:

```tsx
import { SampleDashboard as c } from './contracts/SampleDashboard.contract';

function MyComponent() {
  return (
    <div>
      <button {...c.elements.actionButton()}>
        New Action
      </button>

      <div
        {...c.elements.itemsList()}
        data-majk-state={items.length > 0 ? 'populated' : 'empty'}
      >
        {items.map(item => (
          <div key={item.id} {...c.elements.itemNavItem()}>
            {item.name}
          </div>
        ))}
      </div>
    </div>
  );
}
```

This adds `data-majk-id="actionButton"` attributes that tests use to find elements.

### Viewing Test Results

**Screenshots** appear in subdirectories:

```
screenshots/
├── browse-items/
│   ├── step-1-open-dashboard.png
│   ├── step-2-open-form.png
│   └── step-3-close-form.png
└── create-action/
    ├── step-1-open-dashboard.png
    ├── step-2-open-form.png
    ├── step-3-fill-form.png
    └── step-4-submit.png
```

**Generated Documentation** in `.journey-artifacts/`:

```
.journey-artifacts/
├── user-guide-browse-items.md
└── user-guide-create-action.md
```

These markdown files include:
- Step-by-step instructions with embedded screenshots
- User-facing descriptions of each action
- Expected outcomes and state transitions

**Use these for:**
- Visual regression testing (compare screenshots)
- User documentation (share the markdown guides)
- Debugging UI issues (see exactly what happened)
- Onboarding (show team members how UI works)

---

## 3. E2E Tests (Real MAJK Integration)

E2E (End-to-End) tests run against a **real MAJK instance**, testing your plugin with actual backend functions and real data. Unlike contract tests which use mock handlers, E2E tests make real RPC calls to MAJK.

### Contract Tests vs E2E Tests

| Aspect | Contract Tests | E2E Tests |
|--------|---------------|-----------|
| **Backend** | Mock handlers (fake data) | Real MAJK functions |
| **RPC Calls** | Intercepted locally | Go to MAJK server |
| **Data** | Controlled test data | Real MAJK state |
| **Speed** | Fast (~10s) | Slower (~15-30s) |
| **Setup** | None | Requires MAJK running |
| **Token** | Not needed | One-time use token required |
| **When to Use** | Development & CI/CD | Pre-deployment verification |

### How to Run E2E Tests

**Step 1**: Start MAJK and load your plugin

**Step 2**: Navigate to the UI page you want to test (e.g., dashboard)

**Step 3**: Copy the full URL including the token from your browser:
```
http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=ABC123...
```

**Step 4**: Run the test with the URL:

```bash
export MAJK_PLUGIN_URL="http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=ABC123..."
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
```

### Example E2E Test

E2E tests are located in `tests/plugin/ui/e2e/`:

```typescript
import { runBot } from '@majkapp/bot-plugin-server';

(async () => {
  // 1. Get MAJK URL from environment
  const externalUrl = process.env.MAJK_PLUGIN_URL;

  if (!externalUrl) {
    console.error('ERROR: MAJK_PLUGIN_URL not set!');
    process.exit(1);
  }

  await runBot(
    {
      // E2E MODE: Use external MAJK URL (no plugin, no handlers!)
      url: externalUrl,
      browser: { headless: true, slowMo: 500 },
      output: { screenshots: './screenshots/e2e-dashboard' },
    },
    async (bot) => {
      const page = bot.getPage();

      // Navigate to plugin
      await bot.navigate();
      await page.waitForSelector('[data-majk-id="totalItemsCount"]', { timeout: 10000 });

      // Read real state from MAJK backend
      const itemsCount = await page.locator('[data-majk-id="itemNavItem"]').count();
      console.log(`Items in MAJK: ${itemsCount}`);

      // Interact with UI (makes real RPC call to MAJK)
      await page.locator('[data-majk-id="actionButton"]').click();
      await page.waitForTimeout(1000);

      // Fill form
      await page.locator('[data-majk-id="actionNameInput"]').locator('input').fill('E2E Test Item');
      await page.locator('[data-majk-id="actionValueInput"]').locator('input').fill('777');

      // Submit (calls REAL doSampleAction via RPC)
      await page.locator('[data-majk-id="submitActionButton"]').click();
      await page.waitForTimeout(2000);

      // Verify item was created in MAJK
      const newItemsCount = await page.locator('[data-majk-id="itemNavItem"]').count();
      console.log(`Items after creation: ${newItemsCount}`);

      if (newItemsCount > itemsCount) {
        console.log('✅ SUCCESS: Item created in real MAJK!');
      }
    }
  );
})();
```

### Key Differences from Contract Tests

**Contract Test (Mock Mode):**
```typescript
await runBot(
  {
    plugin: { dir: process.cwd() },
    handlers: mockHandlers,  // ← Fake data
  },
  async (bot) => { /* ... */ }
);
```

**E2E Test (Real MAJK Mode):**
```typescript
await runBot(
  {
    url: process.env.MAJK_PLUGIN_URL,  // ← Real MAJK URL
    // No plugin, no handlers!
  },
  async (bot) => { /* ... */ }
);
```

### Important: One-Time Tokens

MAJK authentication tokens are **one-time use**:

```bash
# First run - works ✅
export MAJK_PLUGIN_URL="http://localhost:55658/...?token=ABC"
npx tsx dashboard.e2e.test.ts  # ✅ Success

# Second run - fails ❌
npx tsx dashboard.e2e.test.ts  # ❌ 401 Unauthorized (token expired)
```

**Solution**: Generate a fresh URL for each test run by refreshing the page in your browser.

### E2E Test Best Practices

**✅ DO:**
- Wait for elements before interacting: `await page.waitForSelector('[data-majk-id="element"]')`
- Take screenshots at key steps for debugging: `await bot.screenshot('step-name')`
- Handle real data - don't assume empty state
- Measure change instead of absolute values:
  ```typescript
  const before = await page.locator('[data-majk-id="item"]').count();
  await createItem();
  const after = await page.locator('[data-majk-id="item"]').count();
  assert(after > before);
  ```
- Use fresh tokens for each test run
- Increase timeouts for real MAJK (10-15 seconds)

**❌ DON'T:**
- Don't assume empty state (real MAJK has data)
- Don't reuse tokens (they're one-time use)
- Don't skip waiting for elements (real MAJK loads slower)
- Don't test only with E2E (use contract tests for most cases)

### When to Use E2E Tests

**Use E2E tests for:**
- ✅ Pre-deployment verification
- ✅ Testing real backend integration
- ✅ Validating actual MAJK environment
- ✅ Critical user journeys in production-like setup

**Use contract tests for:**
- ✅ Development (faster feedback)
- ✅ CI/CD pipelines (no MAJK instance needed)
- ✅ Most automated testing
- ✅ Documentation generation

### Detailed Documentation

For comprehensive E2E testing documentation, see:
- [`tests/plugin/ui/e2e/README.md`](./tests/plugin/ui/e2e/README.md) - Full E2E testing guide
- [`plugin-manager/E2E_JOURNEY_TESTING.md`](../../../../plugin-manager/E2E_JOURNEY_TESTING.md) - Plugin manager E2E orchestration

---

## 4. Ad-Hoc Testing (Manual Exploration)

**Use last** - for quick visual checks when you want to manually explore the UI.

### How to Run

```bash
npx @majkapp/bot-plugin-server
```

This launches an interactive browser where you can:
- Click around your plugin UI manually
- Test interactions by hand
- See visual feedback in real-time
- Debug UI issues visually

### Common Options

```bash
# See the browser window (not headless)
npx @majkapp/bot-plugin-server --headless false

# Slow down actions for easier viewing
npx @majkapp/bot-plugin-server --slowMo 500

# Get all options
npx @majkapp/bot-plugin-server --help
```

### When to Use

- ✅ Quick visual check during development
- ✅ Manually test a new UI feature
- ✅ Explore UI interactively
- ✅ Debug visual issues

### When NOT to Use

- ❌ Automated testing (use contract tests)
- ❌ CI/CD pipelines (use contract tests)
- ❌ Regression testing (use contract tests)

**Ad-hoc is a convenience tool, not a testing strategy.**

---

## Testing Best Practices

### ✅ DO

- **Start with function tests** - fast feedback on core logic
- **Add contract tests for critical paths** - ensures UI works end-to-end
- **Run function tests frequently** - they're fast (~1s)
- **Run contract tests before PRs** - catches UI regressions
- **Use meaningful test names** - describe what's being tested
- **Keep mock handlers simple** - just return the data structure
- **Add programmatic checks in contract tests** - don't rely only on screenshots

```typescript
// Good: Verify programmatically
const itemCount = await page.locator(selectors.itemNavItem).count();
if (itemCount !== 1) {
  throw new Error(`Expected 1 item but found ${itemCount}`);
}
```

- **Test validation logic thoroughly** - empty strings, negative numbers, missing fields
- **Use contracts consistently** - same contract in tests and UI components

### ❌ DON'T

- **Don't test external APIs** in function tests (use mocks)
- **Don't rely only on screenshots** (add programmatic assertions)
- **Don't skip contract tests** because they're slow (they catch real bugs)
- **Don't hardcode delays excessively** - use `waitForTimeout` when needed but prefer waiting for specific elements
- **Don't test implementation details** - test user-facing behavior
- **Don't use ad-hoc testing as your primary strategy** - automate with contract tests

---

## Troubleshooting

### Function Tests Fail

1. **Build first**: `npm run build` (compiles TypeScript)
2. **Check mock context**: Ensure `mock().build()` is called
3. **Verify function names**: Must match plugin definition exactly
4. **Read error messages**: Schema validation shows exactly what's wrong
5. **Check test file location**: Must be in `tests/plugin/functions/unit/` or `tests/domain/services/`

### Contract Tests Fail

1. **Build first**: `npm run build` (UI and plugin must be compiled)
2. **Check contract import path**: Must be `../../../../ui/src/contracts/YourContract.contract`
3. **Verify mock handlers**: Must implement all functions the UI calls
4. **Check contract IDs**: Elements must have `{...c.elements.yourElement()}` in JSX
5. **Review screenshots**: They show exactly what went wrong
6. **Increase timeouts**: Complex UIs may need longer `waitForTimeout()`
7. **Check selectors**: Use `console.log(selectors)` to see available selectors

### Tests Won't Run At All

```bash
# Full rebuild
npm run clean
npm run build
npm test
```

### Screenshots Missing

- Check the `output.screenshots` path in your test
- Ensure `journey.execute()` is called
- Screenshots save to the specified directory after successful steps

### Mock Handlers Not Called

- Verify handler function names match plugin function names exactly
- Check that UI is actually calling the function
- Add `console.log` in mock handlers to debug

---

## Quick Start Checklist

New to testing MAJK plugins? Follow this order:

1. **[ ] Run function tests**: `npm test` - Verify backend works
2. **[ ] Check test output**: All tests should pass
3. **[ ] Run contract tests**: `npm run test:contract` - Verify UI works with mocks
4. **[ ] Review screenshots**: Look in `./screenshots/` subdirectories
5. **[ ] Read generated docs**: Check `./.journey-artifacts/` for user guides
6. **[ ] Try E2E tests**: Test against real MAJK (see [E2E README](./tests/plugin/ui/e2e/README.md))
7. **[ ] Try ad-hoc testing**: `npx @majkapp/bot-plugin-server` for manual exploration

**That's it!** You now know how to test MAJK plugins end-to-end. 🚀

---

## Advanced: Writing Your First Test

### 1. Add a New Function Test

```bash
# Create test file
touch tests/plugin/functions/unit/myNewFunction.test.ts
```

```typescript
import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('myNewFunction works correctly', async () => {
  const context = mock().build();
  const result = await invoke('myNewFunction', { input: 'test' }, { context });
  assert.ok(result);
});
```

```bash
npm test  # Run to verify
```

### 2. Add a New Contract Test

```bash
# Create test file
touch tests/plugin/ui/e2e/my-new-test.test.ts
```

Follow the pattern from `browse-items.test.ts`:
1. Import `runBot`, `UserJourney`, and your contract
2. Define mock handlers
3. Create journey with steps
4. Call `journey.execute()`

```bash
npm run test:contract  # Run to verify
```

---

### 3. Add a New E2E Test

```bash
# Create test file
touch tests/plugin/ui/e2e/my-feature.e2e.test.ts
```

Follow the pattern from `dashboard.e2e.test.ts`:
1. Import `runBot` from `@majkapp/bot-plugin-server`
2. Read `MAJK_PLUGIN_URL` from environment
3. Use `runBot({ url: externalUrl })` (no plugin, no handlers)
4. Navigate and interact with real MAJK UI
5. Verify results from real backend

```bash
# Get fresh URL from MAJK browser
export MAJK_PLUGIN_URL="http://localhost:55658/...?token=..."
npx tsx tests/plugin/ui/e2e/my-feature.e2e.test.ts
```

See the [E2E Testing README](./tests/plugin/ui/e2e/README.md) for full details.

---

## Summary

| Stage | Test Type | Speed | Purpose |
|-------|-----------|-------|---------|
| **1. Development** | Function Tests | ⚡ Fast (~1s) | Verify logic, catch bugs early |
| **2. Integration** | Contract Tests | 🐢 Slower (~10s) | Verify UI with mocks, generate docs |
| **3. Pre-Deployment** | E2E Tests | 🐌 Slowest (~20s) | Verify real MAJK integration |
| **4. Debugging** | Ad-Hoc | 🎯 On-demand | Manual exploration |

**Start with function tests → add contract tests for critical paths → use E2E tests for final verification → use ad-hoc for quick checks.**

Happy testing! 🎉
