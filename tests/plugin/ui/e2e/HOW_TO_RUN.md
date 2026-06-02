# How to Run E2E Tests

E2E tests connect to a **real MAJK instance** to test your plugin with actual backend functions.

## Quick Start

### 1. Start MAJK
```bash
# Start MAJK with your plugin loaded
```

### 2. Get the Test URL

Navigate to your plugin UI in MAJK (e.g., dashboard), then copy the **full URL** from your browser including the token:

```
http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=ABC123...
```

**Important**: Tokens are **one-time use only**. You need a fresh URL for each test run.

### 3. Run the Test

```bash
export MAJK_PLUGIN_URL="<paste-your-url-here>"
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
```

## Complete Example

```bash
# 1. Start MAJK (in another terminal)
cd /path/to/majk
npm start

# 2. Load plugin and navigate to dashboard in browser
# Copy URL: http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=q3gkNpYEF8NrusLArVTTmlX2HwMHcwA9bKbTYwran7U

# 3. Run test
cd /path/to/quickstart
export MAJK_PLUGIN_URL="http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=q3gkNpYEF8NrusLArVTTmlX2HwMHcwA9bKbTYwran7U"
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
```

## What Happens

The test will:
1. ✅ Connect to your real MAJK instance
2. ✅ Open the plugin UI in a headless browser
3. ✅ Read current data from MAJK
4. ✅ Interact with the UI (clicks, form fills)
5. ✅ Make real RPC calls to your backend functions
6. ✅ Verify the results
7. ✅ Save screenshots to `./screenshots/e2e-dashboard/`

## Expected Output

```
🌐 E2E Test - Dashboard (Real MAJK Instance)

Connecting to: http://localhost:55658/plugins/majk/quickstart-sample/ui...

📍 Step 1: Navigating to plugin...
⏳ Waiting for React app to mount...
✅ Dashboard loaded

📊 Step 2: Current State (from real MAJK):
   Items in navigation: 0
   Total items stat: 0
   Total value stat: 0

🔨 Step 3: Opening action form...
✅ Form opened

📝 Step 4: Filling form fields...
✅ Form filled (Name: "E2E Test Item", Value: 777)

🚀 Step 5: Submitting form (calling real backend)...
⏳ Waiting for backend to process...

📊 Step 6: After Creating Item:
   Items in navigation: 1 (was 0)
   Total items stat: 1 (was 0)
   Total value stat: 777 (was 0)

✅ SUCCESS: Item created in real MAJK backend!
   • Item count increased by 1

✅ E2E test completed!
```

## Troubleshooting

### "401 Unauthorized"
**Problem**: Token expired or invalid

**Solution**: Get a fresh URL from your browser (refresh the page in MAJK)

### "Timeout waiting for element"
**Problem**: UI not loading or element doesn't exist

**Solutions**:
1. Check screenshots in `./screenshots/e2e-dashboard/` to see what loaded
2. Verify MAJK is running and plugin is loaded
3. Ensure you're using the correct URL (should include `/ui/dashboard`)

### "Test passes but data doesn't change"
**Problem**: Test might not be connecting to real MAJK

**Solution**: Verify test uses `runBot({ url: ... })` not `runBot({ plugin: ..., handlers: ... })`

## Token Reuse Error

```bash
# First run - works ✅
export MAJK_PLUGIN_URL="http://localhost:55658/...?token=ABC"
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
# ✅ SUCCESS

# Second run with same token - fails ❌
npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
# ❌ 401 Unauthorized - token already used!
```

**Fix**: Get a new URL from your browser before each test run.

## Next Steps

- See [README.md](./README.md) for comprehensive E2E testing guide
- See [TESTING_START_HERE.md](../../../../TESTING_START_HERE.md) for all testing types
- Learn about contract testing (mocks) vs E2E testing (real MAJK)

## Quick Reference

| Question | Answer |
|----------|--------|
| **Where do I get the URL?** | Copy from browser address bar when plugin UI is open in MAJK |
| **Can I reuse tokens?** | No - one-time use only, get fresh URL each time |
| **Where are screenshots?** | `./screenshots/e2e-dashboard/` |
| **How long does it take?** | ~15-30 seconds (slower than contract tests) |
| **Do I need MAJK running?** | Yes, must be running with plugin loaded |
| **What gets tested?** | Real backend functions, real data, real RPC calls |
