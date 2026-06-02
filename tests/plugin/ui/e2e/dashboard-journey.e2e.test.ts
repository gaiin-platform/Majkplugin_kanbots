/**
 * E2E Journey Test for Dashboard - Tests against Real MAJK Instance
 *
 * This test uses the UserJourney framework to test against a REAL MAJK instance:
 * - Connects to actual running MAJK (not mocks!)
 * - Makes real RPC calls to backend functions
 * - Tests full integration with MAJK environment
 * - Generates user-facing documentation
 * - Validates contract coverage
 *
 * ============================================================================
 * HOW TO RUN WITH MCP TOOLS:
 * ============================================================================
 *
 * If you have access to MCP tools, follow these steps:
 *
 * 1. Build your plugin - Run `npm run build` in the plugin directory to compile
 *    TypeScript and bundle the UI.
 *
 * 2. Load plugin into MAJK - Use the `loadLocalPlugin` MCP tool with the
 *    absolute plugin path, setting `enableOnInstall: true` and `startOnInstall: true`.
 *
 * 3. Get external URL with token - Call `getExternalUrl` MCP tool with your
 *    `pluginId` (from package.json) and specify the `hash` parameter
 *    (e.g., `"#/dashboard"`) to set the React Router route.
 *
 * 4. Copy the generated URL - The tool returns a one-time URL like
 *    `http://localhost:55658/plugins/.../dashboard?token=ABC123#/dashboard`.
 *
 * 5. Run the test with URL - Execute the E2E test file using `npx tsx`,
 *    passing the URL as the `MAJK_PLUGIN_URL` environment variable.
 *
 * 6. Check the results - The test runs against real MAJK, makes actual RPC
 *    calls, and generates screenshots in `./screenshots/` plus documentation
 *    in `./docs/user-guides/`.
 *
 * 7. Get fresh token for re-runs - Tokens are one-time use only, so call
 *    `getExternalUrl` again before each test run to get a new token.
 *
 * Example MCP tool calls:
 *   loadLocalPlugin({ absolutePath: "/path/to/plugin", enableOnInstall: true, startOnInstall: true })
 *   getExternalUrl({ pluginId: "@majk/quickstart-sample", hash: "#/dashboard" })
 *   MAJK_PLUGIN_URL="..." npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts
 *
 * ============================================================================
 * HOW TO RUN MANUALLY (WITHOUT MCP TOOLS):
 * ============================================================================
 *
 * If you don't have access to MCP tools, you can run this test manually:
 *
 * 1. Build your plugin - Run `npm run build` in the plugin directory to compile
 *    TypeScript and bundle the UI.
 *
 * 2. Load plugin into MAJK - Open MAJK application, use the plugin manager to
 *    load your plugin from its directory.
 *
 * 3. Navigate to the plugin screen - In MAJK, navigate to the specific screen
 *    you want to test (e.g., the dashboard). This ensures the URL includes the
 *    correct route.
 *
 * 4. Copy the URL from browser - Copy the complete URL from your browser's
 *    address bar. It will look like:
 *    `http://localhost:55658/plugins/.../ui/dashboard?token=ABC123...#/dashboard`
 *
 * 5. Run the test with URL - Execute the E2E test file using `npx tsx`,
 *    passing the URL as the `MAJK_PLUGIN_URL` environment variable:
 *    export MAJK_PLUGIN_URL="<paste-url-here>"
 *    npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts
 *
 * 6. Check the results - The test runs against real MAJK, makes actual RPC
 *    calls, and generates screenshots in `./screenshots/` plus documentation
 *    in `./docs/user-guides/`.
 *
 * 7. Get fresh URL for re-runs - Tokens are ONE-TIME USE only. Before each
 *    test run, refresh the page in MAJK and copy the new URL with fresh token.
 *
 * ============================================================================
 * MCP TOOL DETAILS:
 * ============================================================================
 *
 * The automated workflow uses these MCP tools:
 *
 * 1. loadLocalPlugin({
 *      absolutePath: "/path/to/plugin",
 *      enableOnInstall: true,
 *      startOnInstall: true
 *    })
 *    → Loads the plugin into running MAJK instance
 *
 * 2. getExternalUrl({
 *      pluginId: "@majk/quickstart-sample",
 *      hash: "#/dashboard"
 *    })
 *    → Generates a fresh URL with one-time token
 *    → Returns: http://localhost:55658/...?token=XYZ
 *
 * 3. Bash command to run test with the URL
 *    → Sets MAJK_PLUGIN_URL environment variable
 *    → Executes: npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts
 *
 * ============================================================================
 * DIFFERENCE FROM CONTRACT TESTS:
 * ============================================================================
 *
 * Contract tests (create-action.test.ts, browse-items.test.ts):
 *   ✓ Use mock handlers (no real MAJK needed)
 *   ✓ Fast (seconds)
 *   ✓ Isolated (no dependencies)
 *   ✓ Great for development iteration
 *   ✗ Don't test real backend integration
 *   ✗ Don't test real RPC calls
 *
 * E2E tests (this file):
 *   ✓ Use real MAJK backend
 *   ✓ Test actual RPC calls
 *   ✓ Test full integration
 *   ✓ Validate end-to-end workflow
 *   ✗ Slower (requires MAJK running)
 *   ✗ Requires fresh tokens for each run
 *
 * Use contract tests during development, E2E tests before deployment.
 */

import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

(async () => {
  const externalUrl = process.env.MAJK_PLUGIN_URL;

  if (!externalUrl) {
    console.error('\n❌ ERROR: MAJK_PLUGIN_URL environment variable not set!');
    console.error('\nUsage:');
    console.error('  MAJK_PLUGIN_URL="<your-majk-url>" npx tsx tests/plugin/ui/e2e/dashboard-journey.e2e.test.ts\n');
    process.exit(1);
  }

  console.log('\n🧪 E2E Journey Test - Dashboard (Real MAJK Instance)\n');
  console.log(`Connecting to: ${externalUrl.substring(0, 60)}...\n`);

  await runBot(
    {
      // E2E MODE: Use external MAJK URL (no plugin config, no mock handlers)
      url: externalUrl,
      browser: {
        headless: true,
        slowMo: 500,
      },
      output: {
        screenshots: './screenshots/e2e-dashboard-journey',
        logs: './test-logs/e2e-dashboard-journey',
      },
      logging: {
        captureConsole: true,
        captureErrors: true,
        realTimeOutput: true,
      },
    },
    async (bot) => {
      const page = bot.getPage();

      const journey = new UserJourney(bot, page, {
        pageName: 'e2e-dashboard-journey',
        screenshotsDir: './screenshots/e2e-dashboard-journey',
        artifactsDir: './.journey-artifacts',
      });

      journey.useCase('createAction', SampleDashboard.useCases.createAction);

      journey
        .step({
          title: 'Load Dashboard from Real MAJK',
          description: 'Navigate to the Sample Plugin dashboard in your running MAJK instance. The dashboard will load with real data from your MAJK backend. In this test run, we start with an empty dashboard to demonstrate the full creation workflow.',
          contract: SampleDashboard,
          // In E2E, the state depends on real data - use empty for clean test run
          state: SampleDashboard.states.empty,
          action: async (page, bot) => {
            await bot.navigate();
            console.log('⏳ Waiting for React app to mount from real MAJK...');
            await page.waitForSelector('[data-majk-id="totalItemsCount"]', { timeout: 10000 });
            await page.waitForTimeout(1500);

            // Log current state from real MAJK
            const itemsCount = await page.locator('[data-majk-id="itemNavItem"]').count();
            const totalItemsText = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
            const totalValueText = await page.locator('[data-majk-id="totalValue"]').textContent();

            console.log('📊 Current State in Real MAJK:');
            console.log(`   Items in navigation: ${itemsCount}`);
            console.log(`   Total items stat: ${totalItemsText}`);
            console.log(`   Total value stat: ${totalValueText}`);
          },
        })
        .step({
          title: 'Open Action Creation Form',
          description: 'Click the **New Action** button to open the action creation form. The form provides fields for creating a new item that will be stored in your real MAJK backend.',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            console.log('🔨 Opening action form...');
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(800);
            console.log('✅ Form opened');
          },
        })
        .step({
          title: 'Fill in Action Details',
          description: 'Enter a name for your action (e.g., "E2E Test Item") and provide a numeric value (e.g., 777). These fields demonstrate how users can input data that will be sent to the backend via RPC.',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            console.log('📝 Filling form fields...');

            // Wait for form inputs to be ready
            await page.waitForSelector(selectors.actionNameInput, { timeout: 5000 });

            // Fill fields - targeting the HeroUI Input component wrappers directly
            await page.locator(selectors.actionNameInput).fill('E2E Test Item');
            await page.locator(selectors.actionValueInput).fill('777');

            await page.waitForTimeout(500);
            console.log('✅ Form filled (Name: "E2E Test Item", Value: 777)');
          },
        })
        .step({
          title: 'Submit Action to Real MAJK Backend',
          description: 'Click the **Create Action** button to submit your action. This will trigger a **real RPC call** to the `doSampleAction` function in your MAJK backend, create the item, and update the dashboard with live data.',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot, selectors) => {
            // Capture state before submission
            const itemsCountBefore = await page.locator('[data-majk-id="itemNavItem"]').count();
            const totalItemsBefore = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
            const totalValueBefore = await page.locator('[data-majk-id="totalValue"]').textContent();

            console.log('🚀 Submitting form (calling REAL backend via RPC)...');
            await page.locator(selectors.submitActionButton).click();

            console.log('⏳ Waiting for real backend to process...');
            await page.waitForTimeout(2000);

            // Verify state after submission
            const itemsCountAfter = await page.locator('[data-majk-id="itemNavItem"]').count();
            const totalItemsAfter = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
            const totalValueAfter = await page.locator('[data-majk-id="totalValue"]').textContent();

            console.log('📊 After Creating Item in Real MAJK:');
            console.log(`   Items in navigation: ${itemsCountAfter} (was ${itemsCountBefore})`);
            console.log(`   Total items stat: ${totalItemsAfter} (was ${totalItemsBefore})`);
            console.log(`   Total value stat: ${totalValueAfter} (was ${totalValueBefore})`);

            if (itemsCountAfter > itemsCountBefore) {
              console.log('✅ SUCCESS: Item created in real MAJK backend!');
              console.log(`   • Item count increased by ${itemsCountAfter - itemsCountBefore}`);
            } else {
              console.log('⚠️  WARNING: Item count did not increase');
              console.log('   This might indicate an issue with the backend integration');
            }
          },
        });

      await journey.execute();
    }
  );

  console.log('\n✅ E2E Journey test completed!\n');
  console.log('📄 Check .journey-artifacts/ for coverage reports');
  console.log('📸 Check screenshots/e2e-dashboard-journey/ for screenshots\n');
})();
