# E2E Testing for MAJK Plugins

This directory contains End-to-End (E2E) tests that run against a **real MAJK instance**, as opposed to unit tests which run against mocked backends.

## Overview

### What is E2E Testing?

E2E tests verify your plugin works correctly when integrated with a real MAJK instance:

- ✅ **Real backend**: Tests make actual RPC calls to your plugin's functions
- ✅ **Real routing**: Tests navigate through actual MAJK URLs
- ✅ **Real state**: Tests interact with real data in MAJK
- ✅ **Real authentication**: Tests use MAJK's authentication tokens

### Unit Tests vs E2E Tests

| Aspect | Unit Tests | E2E Tests |
|--------|-----------|-----------|
| **Backend** | Mock handlers | Real MAJK functions |
| **RPC Calls** | Intercepted locally | Go to MAJK server |
| **Data** | Controlled test data | Real MAJK state |
| **Speed** | Fast (< 1s) | Slower (5-10s) |
| **Setup** | None | Requires MAJK running |
| **Token** | Not needed | One-time use token |
| **Location** | `tests/plugin/ui/unit/` | `tests/plugin/ui/e2e/` |

## How E2E Tests Work

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  E2E Test Process (tsx dashboard.e2e.test.ts)              │
│  ┌───────────────────────────────────────────────────────┐ │
│  │  1. Read MAJK_PLUGIN_URL from environment             │ │
│  │  2. Launch Playwright browser                         │ │
│  │  3. Navigate to MAJK URL                              │ │
│  │  4. Interact with plugin UI                           │ │
│  │  5. UI makes RPC calls back to MAJK ──────────────┐   │ │
│  └───────────────────────────────────────────────────│───┘ │
└───────────────────────────────────────────────────────│─────┘
                                                        │
                                                        ▼
                                    ┌──────────────────────────────┐
                                    │  Real MAJK Instance          │
                                    │  - Serves plugin UI          │
                                    │  - Handles RPC calls         │
                                    │  - Manages authentication    │
                                    │  - Stores real data          │
                                    └──────────────────────────────┘
```

### Key Concepts

1. **External URL Mode**: Tests use `runBot({ url: externalUrl })` instead of `runBot({ plugin: {...}, handlers: {...} })`
2. **Environment Variable**: `MAJK_PLUGIN_URL` passes the MAJK URL to the test
3. **One-Time Tokens**: MAJK URLs include authentication tokens that expire after one use
4. **Self-Executing**: Tests are TypeScript files that run directly with `tsx`

## Writing E2E Tests

### Basic Structure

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
      // 2. Configure for E2E mode
      url: externalUrl,  // Connect to real MAJK
      browser: {
        headless: true,
        slowMo: 500,
      },
      output: {
        screenshots: './screenshots/my-test',
      },
    },
    async (bot) => {
      const page = bot.getPage();

      // 3. Navigate and wait for app to load
      await bot.navigate();
      await page.waitForSelector('[data-majk-id="someElement"]');

      // 4. Interact with UI
      await page.locator('[data-majk-id="button"]').click();

      // 5. Verify results
      const result = await page.locator('[data-majk-id="result"]').textContent();
      console.log('Result:', result);
    }
  );
})();
```

### Important Patterns

#### ✅ Wait for Elements

Always wait for elements before interacting:

```typescript
// Bad - might fail if React hasn't mounted yet
await page.locator('[data-majk-id="button"]').click();

// Good - wait for element to appear
await page.waitForSelector('[data-majk-id="button"]', { timeout: 10000 });
await page.locator('[data-majk-id="button"]').click();
```

#### ✅ Take Screenshots

Screenshots help debug failures:

```typescript
await bot.screenshot('01-loaded');
await page.locator('[data-majk-id="button"]').click();
await bot.screenshot('02-after-click');
```

#### ✅ Handle Real Data

E2E tests see real data, so don't assume empty state:

```typescript
// Bad - assumes empty state
const count = await page.locator('[data-majk-id="item"]').count();
expect(count).toBe(0); // Might fail if data exists!

// Good - measure change
const beforeCount = await page.locator('[data-majk-id="item"]').count();
await createItem();
const afterCount = await page.locator('[data-majk-id="item"]').count();
expect(afterCount).toBeGreaterThan(beforeCount);
```

## Running E2E Tests

### Method 1: Manual with tsx

1. **Start MAJK** and load your plugin
2. **Navigate to the UI page** you want to test (e.g., dashboard)
3. **Copy the full URL** including the token from your browser
4. **Run the test**:

```bash
export MAJK_PLUGIN_URL="http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=ABC123..."
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
```

### Method 2: Via Plugin Manager

The plugin-manager can orchestrate E2E tests automatically:

```typescript
import { runE2ETest } from '@majkapp/plugin-manager';

await runE2ETest({
  pluginPath: '/path/to/quickstart',
  testScript: 'tests/plugin/ui/e2e/dashboard.e2e.test.ts',
  uiPath: '/ui/dashboard',
  headed: false,
  slowMo: 500,
});
```

This will:
1. Load the plugin in MAJK
2. Get an external URL with token
3. Set `MAJK_PLUGIN_URL` environment variable
4. Run your test with `tsx`

### Method 3: With Journey Framework

You can use the `@majkapp/journey` contract testing framework for E2E tests:

```typescript
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../ui/src/contracts/SampleDashboard.contract';

await runBot({ url: externalUrl }, async (bot) => {
  const page = bot.getPage();
  const journey = new UserJourney(bot, page, {
    pageName: 'dashboard-e2e',
    screenshotsDir: './screenshots/dashboard-e2e',
  });

  journey.step({
    title: 'Verify Dashboard Loads',
    contract: SampleDashboard,
    state: SampleDashboard.states.empty,
    action: async (page, bot) => {
      await bot.navigate();
      // Calls REAL getSampleItems() via RPC
    }
  });

  await journey.execute();
});
```

**The journey code is identical** for unit and E2E tests - only the `runBot()` configuration changes!

## Token Management

### Important: One-Time Tokens

MAJK authentication tokens are **one-time use**:

```bash
# First run - works ✅
export MAJK_PLUGIN_URL="http://localhost:55658/...?token=ABC"
npx tsx dashboard.e2e.test.ts  # ✅ Success

# Second run - fails ❌
npx tsx dashboard.e2e.test.ts  # ❌ 401 Unauthorized (token expired)
```

**Solution**: Generate a fresh URL for each test run by:
1. Refreshing the page in your browser, or
2. Using plugin-manager to generate URLs automatically

## Debugging E2E Tests

### View Screenshots

Screenshots are saved to `./screenshots/` by default:

```bash
# View all screenshots
open screenshots/e2e-dashboard/

# View specific screenshot
open screenshots/e2e-dashboard/02-form-opened.png
```

### Run in Headed Mode

See the browser while testing:

```typescript
await runBot({
  url: externalUrl,
  browser: {
    headless: false,  // Show browser window
    slowMo: 1000,     // Slow down actions
  },
}, async (bot) => {
  // ...
});
```

### Check Console Logs

Look at test output for detailed step-by-step progress:

```
🌐 E2E Test - Dashboard (Real MAJK Instance)
Connecting to: http://localhost:55658/plugins/majk/quickstart-sample/ui/...

📍 Step 1: Navigating to plugin...
⏳ Waiting for React app to mount...
✅ Dashboard loaded

📊 Step 2: Current State (from real MAJK):
   Items in navigation: 0
   Total items stat: 0
   Total value stat: 0
...
```

## Example Tests

### dashboard.e2e.test.ts

Full E2E test that:
- Connects to real MAJK
- Reads dashboard stats
- Opens action form
- Creates a new item
- Verifies the item was created

**Run it:**
```bash
export MAJK_PLUGIN_URL="your-majk-url"
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
```

## Best Practices

1. **Always wait for elements** before interacting
2. **Take screenshots** at key steps for debugging
3. **Handle real data** - don't assume empty state
4. **Use fresh tokens** for each test run
5. **Test end-to-end flows** - not individual functions (use unit tests for that)
6. **Keep tests independent** - don't rely on specific data state
7. **Use meaningful names** - `dashboard.e2e.test.ts` not `test1.ts`

## Troubleshooting

### "Timeout waiting for element"

**Cause**: React app hasn't loaded yet, or element doesn't exist

**Solution**: Increase timeout or check selector:
```typescript
await page.waitForSelector('[data-majk-id="element"]', {
  timeout: 15000  // Increase timeout
});
```

### "401 Unauthorized"

**Cause**: Token has expired (one-time use)

**Solution**: Generate a fresh URL from MAJK

### "Element not found"

**Cause**: Wrong selector or UI structure changed

**Solution**: Check screenshot to see what's actually rendered:
```typescript
await bot.screenshot('debug-state');
// Then open: screenshots/your-test/debug-state.png
```

### "Test passes but nothing changed"

**Cause**: Might be hitting mocks instead of real backend

**Solution**: Verify you're using `url:` not `plugin:` in runBot():
```typescript
// Wrong - this is unit test mode
await runBot({ plugin: {...}, handlers: {...} }, ...)

// Correct - this is E2E mode
await runBot({ url: process.env.MAJK_PLUGIN_URL }, ...)
```

## Further Reading

- [Plugin Manager E2E Testing Docs](../../../../plugin-manager/E2E_JOURNEY_TESTING.md)
- [@majkapp/bot-plugin-server Documentation](https://github.com/majkapp/bot-plugin-server)
- [@majkapp/journey Documentation](https://github.com/majkapp/journey)
