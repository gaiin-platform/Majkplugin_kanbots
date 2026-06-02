/**
 * Display Items Journey Test - UNIT MODE
 *
 * Tests the display items journey with MOCK data.
 * Fast, isolated testing for development.
 *
 * Run: npx tsx tests/plugin/ui/unit/display-items.test.ts
 * Or:  npx majk-test --type ui --env unit
 */

import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

// Mock handlers provide fake data
const mockHandlers = {
  async getSampleItems() {
    return [];
  },

  async doSampleAction({ name, value }: { name: string; value: number }) {
    return {
      id: `item-${Date.now()}`,
      name,
      value,
      status: 'active',
      timestamp: new Date().toISOString()
    };
  },

  async uiLog({ level, component, message, data }: any) {
    console.log(`[UI:${component}] ${message}`, data || '');
    return { success: true };
  },
};

(async () => {
  console.log('\n🧪 Testing Sample Plugin - Display Items Journey (Unit Mode)\n');

  await runBot(
    {
      // UNIT MODE: Local plugin with mocks
      plugin: {
        dir: process.cwd(),
        assetPathPrefix: '/plugin-screens',
      },
      handlers: mockHandlers,
      browser: {
        headless: true,
        slowMo: 300,
      },
      output: {
        screenshots: './screenshots/display-items-unit',
        logs: './test-logs/display-items-unit',
      },
    },
    async (bot) => {
      const page = bot.getPage();

      const journey = new UserJourney(bot, page, {
        pageName: 'display-items-unit',
        screenshotsDir: './screenshots/display-items-unit',
        artifactsDir: './.journey-artifacts',
      });

      journey.useCase('displayItems', {
        narrative: 'Validating Item Display with Mock Data',
        overview: 'Tests that items display correctly using mock handlers',
        acceptanceCriteria: [
          'Empty state displays when no items exist',
          'Items display with correct structure',
          'Stats show accurate calculations',
        ],
        priority: 'high',
      });

      journey
        .step({
          title: 'Verify Empty State',
          description: 'Dashboard starts empty (mock returns [])',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot) => {
            await bot.navigate();
            await page.waitForTimeout(1500);
            console.log('✅ Empty state verified (mock data)');
          },
        })
        .step({
          title: 'Create First Item',
          description: 'Create item via mock handler',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(500);

            await page.locator(selectors.actionNameInput).locator('input').fill('Mock Item');
            await page.locator(selectors.actionValueInput).locator('input').fill('100');
            await page.waitForTimeout(300);

            await page.locator(selectors.submitActionButton).click();
            await page.waitForTimeout(1500);

            console.log('✅ Created Mock Item (via mock handler)');
          },
        })
        .step({
          title: 'Verify Item Appears',
          description: 'Item should appear in list',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot, selectors) => {
            await page.waitForTimeout(1000);

            const items = page.locator(selectors.itemNavItem);
            const count = await items.count();
            if (count !== 1) {
              throw new Error(`Expected 1 item, found: ${count}`);
            }

            console.log('✅ Item verified (mock data)');
          },
        })
        .step({
          title: 'Verify Stats',
          description: 'Stats should calculate correctly',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot) => {
            const totalItems = await page.locator('[data-majk-id="totalItemsCount"]').textContent();
            const totalValue = await page.locator('[data-majk-id="totalValue"]').textContent();

            if (totalItems?.trim() !== '1' || totalValue?.trim() !== '100') {
              throw new Error('Stats incorrect');
            }

            console.log('✅ Stats verified: 1 item, value = 100');
          },
        });

      await journey.execute();
    }
  );

  console.log('\n✅ Unit test passed - mock data worked correctly!\n');
})();
