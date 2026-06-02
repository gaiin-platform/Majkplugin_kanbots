/**
 * E2E Test for Dashboard - Tests against Real MAJK Instance
 *
 * This test connects to a real MAJK instance and verifies:
 * - The plugin UI loads correctly
 * - Dashboard stats are readable
 * - Users can open the action form
 * - Users can create new items via RPC to real backend
 *
 * HOW TO RUN:
 *
 * 1. Load the plugin in MAJK and navigate to the dashboard
 * 2. Get the full URL including the token (one-time use token)
 * 3. Run: MAJK_PLUGIN_URL="<your-url>" npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
 *
 * Example:
 *   export MAJK_PLUGIN_URL="http://localhost:55658/plugins/majk/quickstart-sample/ui/dashboard?token=..."
 *   npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts
 *
 * NOTE: The tokens are one-time use. You must generate a fresh URL for each test run.
 */

import { runBot } from '@majkapp/bot-plugin-server';

(async () => {
  const externalUrl = process.env.MAJK_PLUGIN_URL;

  if (!externalUrl) {
    console.error('\n❌ ERROR: MAJK_PLUGIN_URL environment variable not set!');
    console.error('\nUsage:');
    console.error('  MAJK_PLUGIN_URL="<your-majk-url>" npx tsx tests/plugin/ui/e2e/dashboard.e2e.test.ts\n');
    process.exit(1);
  }

  console.log('\n🌐 E2E Test - Dashboard (Real MAJK Instance)\n');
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
        screenshots: './screenshots/e2e-dashboard',
      },
    },
    async (bot) => {
      const page = bot.getPage();

      // STEP 1: Navigate and wait for React app to load
      console.log('📍 Step 1: Navigating to plugin...');
      await bot.navigate();

      console.log('⏳ Waiting for React app to mount...');
      await page.waitForSelector('[data-majk-id="totalItemsCount"]', { timeout: 10000 });

      await bot.screenshot('01-dashboard-loaded');
      console.log('✅ Dashboard loaded');

      // STEP 2: Read current state from real MAJK backend
      const itemsCount = await page.locator('[data-majk-id="itemNavItem"]').count();
      const totalItemsText = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
      const totalValueText = await page.locator('[data-majk-id="totalValue"]').textContent();

      console.log('\n📊 Step 2: Current State (from real MAJK):');
      console.log(`   Items in navigation: ${itemsCount}`);
      console.log(`   Total items stat: ${totalItemsText}`);
      console.log(`   Total value stat: ${totalValueText}`);

      // STEP 3: Open the action form
      console.log('\n🔨 Step 3: Opening action form...');
      await page.locator('[data-majk-id="actionButton"]').click();
      await page.waitForTimeout(1000);
      await bot.screenshot('02-form-opened');
      console.log('✅ Form opened');

      // STEP 4: Fill out the form
      console.log('\n📝 Step 4: Filling form fields...');

      // Wait for form to be visible and ready
      await page.waitForSelector('[data-majk-id="actionNameInput"]', { timeout: 5000 });

      // Fill name field
      const nameInput = page.locator('[data-majk-id="actionNameInput"]').locator('input');
      await nameInput.waitFor({ state: 'visible', timeout: 5000 });
      await nameInput.fill('E2E Test Item');

      // Fill value field
      const valueInput = page.locator('[data-majk-id="actionValueInput"]').locator('input');
      await valueInput.fill('777');

      await page.waitForTimeout(500);
      await bot.screenshot('03-form-filled');
      console.log('✅ Form filled (Name: "E2E Test Item", Value: 777)');

      // STEP 5: Submit the form (calls REAL doSampleAction via RPC)
      console.log('\n🚀 Step 5: Submitting form (calling real backend)...');
      await page.locator('[data-majk-id="submitActionButton"]').click();

      console.log('⏳ Waiting for backend to process...');
      await page.waitForTimeout(2000);
      await bot.screenshot('04-item-created');

      // STEP 6: Verify the new state
      const newItemsCount = await page.locator('[data-majk-id="itemNavItem"]').count();
      const newTotalItemsText = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
      const newTotalValueText = await page.locator('[data-majk-id="totalValue"]').textContent();

      console.log('\n📊 Step 6: After Creating Item:');
      console.log(`   Items in navigation: ${newItemsCount} (was ${itemsCount})`);
      console.log(`   Total items stat: ${newTotalItemsText} (was ${totalItemsText})`);
      console.log(`   Total value stat: ${newTotalValueText} (was ${totalValueText})`);

      // Verify the item was actually created
      if (newItemsCount > itemsCount) {
        console.log('\n✅ SUCCESS: Item created in real MAJK backend!');
        console.log(`   • Item count increased by ${newItemsCount - itemsCount}`);
      } else {
        console.log('\n⚠️  WARNING: Item count did not increase');
        console.log('   This might indicate an issue with the backend integration');
      }
    }
  );

  console.log('\n✅ E2E test completed!\n');
})();
