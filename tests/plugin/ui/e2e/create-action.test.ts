import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

let mockItemsStorage: any[] = [];
let itemIdCounter = 0;

const mockHandlers = {
  async doSampleAction({ name, value, metadata }: any) {
    const item = {
      id: `sample-${++itemIdCounter}`,
      name,
      value,
      status: 'active',
      timestamp: new Date().toISOString(),
      metadata,
    };
    mockItemsStorage.push(item);
    return {
      id: item.id,
      success: true,
      message: `Action '${name}' created successfully`,
      timestamp: item.timestamp,
    };
  },

  async getSampleItems() {
    return mockItemsStorage;
  },

  async uiLog({ level, component, message, data }: any) {
    console.log(`[UI:${component}] ${message}`, data || '');
    return { success: true };
  },
};

(async () => {
  console.log('\n🧪 Testing Sample Plugin - Contract-First Journey\n');

  await runBot(
    {
      plugin: {
        dir: process.cwd(),
        assetPathPrefix: '/plugin-screens',
      },
      handlers: mockHandlers,
      output: {
        screenshots: './screenshots/create-action',
        logs: './test-logs/create-action',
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
        pageName: 'create-action',
        screenshotsDir: './screenshots/create-action',
        artifactsDir: './.journey-artifacts',
      });

      journey.useCase('createAction', SampleDashboard.useCases.createAction);

      journey
        .step({
          title: 'Open Your Dashboard',
          description: 'Navigate to the Sample Plugin dashboard. If this is your first time, you\'ll see an empty dashboard ready for your first action.',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot) => {
            await bot.navigate();
            await page.waitForTimeout(1500);
          },
        })
        .step({
          title: 'Open Action Form',
          description: 'Click the **New Action** button to open the action creation form. The form will appear in the main content area with fields ready for input.',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionButton).click();
            await page.waitForTimeout(800);
          },
        })
        .step({
          title: 'Fill in Action Details',
          description: 'Enter a name for your action (like "Deploy Application") and provide a numeric value. The value could represent priority, quantity, or any relevant metric for your use case.',
          contract: SampleDashboard,
          state: SampleDashboard.states.formOpen,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.actionNameInput).fill('Deploy Application');
            await page.locator(selectors.actionValueInput).fill('100');
            await page.waitForTimeout(500);
          },
        })
        .step({
          title: 'Submit Your Action',
          description: 'Click the **Submit Action** button to create your action. Your new item will appear in the left sidebar, and you can create more actions or view statistics!',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.submitActionButton).click();
            await page.waitForTimeout(1500);
          },
        });

      await journey.execute();
    }
  );

  console.log('✅ Contract-first journey test passed!\n');
})();
