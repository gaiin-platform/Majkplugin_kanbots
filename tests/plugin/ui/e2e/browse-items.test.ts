import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

const mockHandlers = {
  async getSampleItems() {
    return [];
  },

  async uiLog({ level, component, message, data }: any) {
    console.log(`[UI:${component}] ${message}`, data || '');
    return { success: true };
  },
};

(async () => {
  console.log('\n🧪 Testing Sample Plugin - Browse & Refresh Journey\n');

  await runBot(
    {
      plugin: {
        dir: process.cwd(),
        assetPathPrefix: '/plugin-screens',
      },
      handlers: mockHandlers,
      output: {
        screenshots: './screenshots/browse-items',
        logs: './test-logs/browse-items',
      },
      logging: {
        captureConsole: true,
        captureErrors: true,
        realTimeOutput: false,
      },
      browser: {
        headless: true,
        slowMo: 300,
      },
    },
    async (bot) => {
      const page = bot.getPage();

      const journey = new UserJourney(bot, page, {
        pageName: 'browse-items',
        screenshotsDir: './screenshots/browse-items',
        artifactsDir: './.journey-artifacts',
      });

      journey.useCase('browseItems', SampleDashboard.useCases.browseItems);

      journey
        .step({
          title: 'Open Your Dashboard',
          description: 'Navigate to the Sample Plugin dashboard. You\'ll start at an empty dashboard where you can begin organizing your items.',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot) => {
            await bot.navigate();
            await page.waitForTimeout(1500);
          },
        })
        .step({
          title: 'Open Action Form',
          description: 'Click the **New Action** button to open the action creation form. This demonstrates how easy it is to access the form from the empty state.',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(800);
          },
        })
        .step({
          title: 'Close the Form',
          description: 'If you change your mind, simply click the **Cancel** button (✕ Cancel). The form will close and return you to the empty state without creating an item.',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(500);
          },
        })
        .step({
          title: 'Refresh Your Items List',
          description: 'Click the **Refresh** button to update your items list with the latest data. This is useful if items were added from another source or you want to ensure you\'re seeing current information.',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.refreshButton).click();
            await page.waitForTimeout(1000);
          },
        });

      await journey.execute();
    }
  );

  console.log('✅ Browse & refresh journey test passed!\n');
})();
