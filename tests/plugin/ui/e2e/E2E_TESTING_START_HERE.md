# E2E Testing Guide - Start Here

This guide explains how to run end-to-end (E2E) tests against a **real MAJK instance**.

## What are E2E Tests?

E2E tests use the UserJourney framework to test against a REAL MAJK instance:
- ✅ Connects to actual running MAJK (not mocks!)
- ✅ Makes real RPC calls to backend functions
- ✅ Tests full integration with MAJK environment
- ✅ Generates user-facing documentation
- ✅ Validates contract coverage

## How to Run with MCP Tools

If you have access to MCP tools, follow these steps:

### 1. Build your plugin
Run `npm run build` in the plugin directory to compile TypeScript and bundle the UI.

### 2. Load plugin into MAJK
Use the `loadLocalPlugin` MCP tool with the absolute plugin path, setting `enableOnInstall: true` and `startOnInstall: true`.

### 3. Get external URL with token
Call `getExternalUrl` MCP tool with your `pluginId` (from package.json) and specify the `hash` parameter (e.g., `"#/dashboard"`) to set the React Router route.

### 4. Copy the generated URL
The tool returns a one-time URL like:
```
http://localhost:55658/plugins/.../dashboard?token=ABC123#/dashboard
```

### 5. Run the test with URL
Execute the E2E test file using `npx tsx`, passing the URL as the `MAJK_PLUGIN_URL` environment variable.

### 6. Check the results
The test runs against real MAJK, makes actual RPC calls, and generates screenshots in `./screenshots/` plus documentation in `./docs/user-guides/`.

### 7. Get fresh token for re-runs
Tokens are one-time use only, so call `getExternalUrl` again before each test run to get a new token.

**Example MCP tool calls:**
```javascript
loadLocalPlugin({
  absolutePath: "/path/to/plugin",
  enableOnInstall: true,
  startOnInstall: true
})

getExternalUrl({
  pluginId: "@majk/quickstart-sample",
  hash: "#/dashboard"
})
```

```bash
MAJK_PLUGIN_URL="..." npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts
```

## How to Run Manually (Without MCP Tools)

If you don't have access to MCP tools, you can run this test manually:

### 1. Build your plugin
Run `npm run build` in the plugin directory to compile TypeScript and bundle the UI.

### 2. Load plugin into MAJK
Open MAJK application, use the plugin manager to load your plugin from its directory.

### 3. Navigate to the plugin screen
In MAJK, navigate to the specific screen you want to test (e.g., the dashboard). This ensures the URL includes the correct route.

### 4. Copy the URL from browser
Copy the complete URL from your browser's address bar. It will look like:
```
http://localhost:55658/plugins/.../ui/dashboard?token=ABC123...#/dashboard
```

### 5. Run the test with URL
Execute the E2E test file using `npx tsx`, passing the URL as the `MAJK_PLUGIN_URL` environment variable:
```bash
export MAJK_PLUGIN_URL="<paste-url-here>"
npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts
```

### 6. Check the results
The test runs against real MAJK, makes actual RPC calls, and generates screenshots in `./screenshots/` plus documentation in `./docs/user-guides/`.

### 7. Get fresh URL for re-runs
Tokens are ONE-TIME USE only. Before each test run, refresh the page in MAJK and copy the new URL with fresh token.

## MCP Tool Details

The automated workflow uses these MCP tools:

### 1. loadLocalPlugin
```javascript
loadLocalPlugin({
  absolutePath: "/path/to/plugin",
  enableOnInstall: true,
  startOnInstall: true
})
```
→ Loads the plugin into running MAJK instance

### 2. getExternalUrl
```javascript
getExternalUrl({
  pluginId: "@majk/quickstart-sample",
  hash: "#/dashboard"
})
```
→ Generates a fresh URL with one-time token
→ Returns: `http://localhost:55658/...?token=XYZ`

### 3. Bash command to run test with the URL
→ Sets MAJK_PLUGIN_URL environment variable
→ Executes: `npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts`

## Difference from Contract Tests

### Contract tests (create-action.test.ts, browse-items.test.ts):
- ✅ Use mock handlers (no real MAJK needed)
- ✅ Fast (seconds)
- ✅ Isolated (no dependencies)
- ✅ Great for development iteration
- ❌ Don't test real backend integration
- ❌ Don't test real RPC calls

### E2E tests (dashboard-journey.e2e.test.ts):
- ✅ Use real MAJK backend
- ✅ Test actual RPC calls
- ✅ Test full integration
- ✅ Validate end-to-end workflow
- ❌ Slower (requires MAJK running)
- ❌ Requires fresh tokens for each run

**Use contract tests during development, E2E tests before deployment.**

## Troubleshooting

### "MAJK_PLUGIN_URL environment variable not set"
- Make sure you set the environment variable before running the test
- Use `export MAJK_PLUGIN_URL="..."` or pass it inline

### "401 Unauthorized" or token errors
- Tokens are one-time use only
- Get a fresh URL before each test run
- Either call `getExternalUrl` again or refresh the page in MAJK

### Test times out or elements not found
- Check that MAJK is running
- Verify the plugin loaded successfully
- Look at screenshots in `./screenshots/e2e-dashboard-journey/` to see what actually loaded
- Check console logs in `./test-logs/e2e-dashboard-journey/console.txt`

### Wrong screen loads
- Make sure the `hash` parameter matches your React Router route
- Verify the URL includes the correct hash fragment (e.g., `#/dashboard`)
- Check the plugin's `.screenReact()` registration in `src/index.ts`

## Available E2E Tests

- **dashboard-journey.e2e.test.ts** - Tests creating an action in the dashboard against real MAJK

Run any test using the steps above, just change the test file name in step 5.
