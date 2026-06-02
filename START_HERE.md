# Quickstart Plugin - Developer Guide

**For**: LLM coding agents building MAJK plugins
**What**: Full-stack sample plugin with backend functions, React UI, contract-first testing, and adapter-service architecture
**Purpose**: Learn patterns, customize for your domain, or use as template

---

## Quick Navigation

| Topic | Section | When You Need It |
|-------|---------|------------------|
| Understand structure | [The Structure](#the-structure) | First time reading this |
| Add backend logic | [Adding Functions](#adding-functions) | Need to expose new API endpoints |
| Add business logic | [Adding Services](#adding-services) | Need stateful logic or external API calls |
| Add UI | [Adding UI Elements](#adding-ui-elements) | Need to display data or forms |
| Test your code | [Testing](#testing) | Verify functionality |
| Advanced features | [Advanced Features](#advanced-features) | Need teammates, MCP servers, secrets, auth |
| Make it yours | [Customization Checklist](#customization-checklist) | Ready to build your plugin |

**Key Documentation**:
- [ARCHITECTURE.md](ARCHITECTURE.md) - Deep dive into adapter-service pattern
- [TESTING_START_HERE.md](TESTING_START_HERE.md) - Complete testing guide
- [samples/kitchen-sink](../kitchen-sink/src/index.ts) - Advanced features reference

---

## Plugin Kit API Reference

The `@majkapp/plugin-kit` package includes comprehensive LLM-friendly documentation accessible via the CLI. Run these commands to get detailed information about any API:

```bash
# Quick start guide (default)
npx @majkapp/plugin-kit

# Core plugin development
npx @majkapp/plugin-kit --llm:functions    # Function patterns
npx @majkapp/plugin-kit --llm:context      # ctx.majk and ctx.logger APIs
npx @majkapp/plugin-kit --llm:screens      # Screen configuration
npx @majkapp/plugin-kit --llm:hooks        # Generated React hooks

# Advanced MAJK APIs (delegation, secrets, reports, etc.)
npx @majkapp/plugin-kit --llm:delegation   # Multi-agent task delegation
npx @majkapp/plugin-kit --llm:secrets      # Secure secret storage
npx @majkapp/plugin-kit --llm:batch        # Batch processing
npx @majkapp/plugin-kit --llm:reports      # Knowledge management
```

Run `npx @majkapp/plugin-kit --help` for the complete list of available documentation topics.

---

## What This Is

**Quickstart is a full-stack plugin demonstrating**:

1. **Backend**: Functions (API endpoints) + Services (business logic) + Adapters (external I/O)
2. **Frontend**: React UI with HeroUI components + Tailwind v4 styling
3. **Contract-First Testing**: UI tests that survive redesigns
4. **Auto-Generation**: TypeScript types + React hooks generated from backend functions
5. **Graceful Degradation**: Works in disconnected/test environments

**NOT in quickstart** (see kitchen-sink for examples):
- Teammates registration
- MCP server integration
- Secret providers
- Identity definitions
- Required identities
- Config wizards

---

## How It's Built

### Build Pipeline

```bash
npm run build
```

**Executes three steps in order**:

```
1. TypeScript Compilation
   tsc
   src/index.ts → dist/index.js
   src/services/*.ts → dist/services/*.js
   src/adapters/*.ts → dist/adapters/*.js
   src/domain/*.ts → dist/domain/*.js

2. Client Generation
   npx plugin-kit generate -e ./dist/index.js -o ./ui/src/generated
   Reads: dist/index.js (plugin functions)
   Generates:
   - ui/src/generated/types.ts (TypeScript types)
   - ui/src/generated/hooks.ts (React Query hooks)
   - ui/src/generated/client.ts (API client)

3. Vite Build
   vite build
   Compiles: ui/src/**/*.tsx → dist/ (HTML, JS, CSS)
   Result: dist/ contains BOTH backend (index.js) AND frontend (index.html + assets/)
```

**Critical**: dist/index.js must exist before client generation. Client generation must happen before Vite build.

### Development Commands

```bash
npm run build        # Full build (tsc + generate + vite)
npm test             # Run function tests (~1s, 25 tests)
npm run test:contract # Run UI contract tests (~20s, 2 tests)
npm run dev          # Development server (http://localhost:5173)
npm run clean        # Remove dist/ and ui/src/generated/
```

---

## The Structure

```
quickstart/
│
├── src/                                   # Backend (TypeScript)
│   ├── index.ts                          # Plugin entry point (WIRING ONLY)
│   │                                     # Defines functions, registers handlers
│   │                                     # Creates adapter + service, delegates to service
│   │
│   ├── adapters/                         # External I/O Isolation
│   │   ├── sample-api.ts                 # Interface (YOUR contract)
│   │   ├── majk-sample-adapter.ts        # Real implementation (calls external APIs)
│   │   └── null-sample-adapter.ts        # Null object (graceful degradation)
│   │                                     # Rule: ONLY I/O, NO business logic
│   │
│   ├── services/                         # Business Logic Layer
│   │   └── sample-service.ts             # Orchestrates operations
│   │                                     # Owns state (private Map/Set)
│   │                                     # Uses adapter (injected via constructor)
│   │                                     # Contains validation, business rules
│   │                                     # Rule: NO direct API calls, NO UI concerns
│   │
│   └── domain/                           # Core Domain
│       ├── entities.ts                   # Domain types (SampleItem, etc.)
│       └── validators.ts                 # Pure validation functions
│                                         # Rule: NO external dependencies
│
├── ui/                                   # Frontend (React + TypeScript)
│   ├── src/
│   │   ├── main.jsx                      # React entry (theme provider setup)
│   │   ├── App.tsx                       # Main UI component
│   │   ├── contracts/                    # ⭐ UI Testing Contracts
│   │   │   └── SampleDashboard.contract.ts  # Defines testable UI surface
│   │   │                                 # START HERE for UI testing
│   │   │
│   │   ├── generated/                    # ❌ DO NOT EDIT (auto-generated)
│   │   │   ├── types.ts                  # TypeScript types from backend
│   │   │   ├── hooks.ts                  # React Query hooks (useGetSampleItems, etc.)
│   │   │   └── client.ts                 # API client
│   │   │
│   │   ├── index.css                     # Tailwind v4 + HeroUI styles
│   │   └── hero.ts                       # HeroUI Tailwind plugin config
│   │
│   ├── index.html                        # HTML template
│   └── vite.config.ts                    # Vite configuration
│
├── tests/                                # Testing
│   ├── plugin/
│   │   ├── functions/unit/               # Backend function tests
│   │   │   ├── doSampleAction.test.ts    # Test individual functions
│   │   │   ├── getSampleItems.test.ts    # Uses mock context (fast)
│   │   │   └── uiLog.test.ts             # Validates input/output/errors
│   │   │
│   │   └── ui/e2e/                       # UI contract tests
│   │       ├── browse-items.test.ts      # Automated UI workflows
│   │       └── create-action.test.ts     # Captures screenshots
│   │
│   ├── domain/services/                  # Service layer tests
│   │   └── sample-service.test.ts        # Test with TestSampleAdapter
│   │
│   └── helpers/                          # Test utilities
│       └── test-sample-adapter.ts        # Fake adapter for testing
│
├── dist/                                 # Build Output (generated)
│   ├── index.js                          # Compiled backend
│   ├── index.html                        # Frontend HTML
│   └── assets/                           # Frontend JS/CSS bundles
│
├── package.json                          # Dependencies + build scripts
├── tsconfig.json                         # TypeScript configuration
├── vite.config.ts                        # Vite configuration
│
├── START_HERE.md                         # This file
├── ARCHITECTURE.md                       # Deep dive: adapter-service pattern
└── TESTING_START_HERE.md                 # Complete testing guide
```

**Key Principles**:

1. **src/index.ts**: Wiring ONLY (no business logic)
2. **adapters/**: External I/O ONLY (no validation, no orchestration)
3. **services/**: Business logic + state (uses adapters, testable)
4. **domain/**: Pure types + validation (no external dependencies)
5. **ui/src/contracts/**: UI testing specification (contract-first approach)
6. **ui/src/generated/**: AUTO-GENERATED (never edit manually)

---

## Decision Tree: What Do I Need?

### I Need to Add Backend Functionality

**Decision Path**:

```
Do you need external API calls?
├─ NO → Add simple function in src/index.ts
│        handler: async (input, ctx) => { /* logic here */ }
│
└─ YES → Do you need state or complex business logic?
    ├─ NO → Add function + adapter method
    │        1. Add method to adapters/sample-api.ts interface
    │        2. Implement in majk-sample-adapter.ts
    │        3. Add function that calls adapter
    │
    └─ YES → Add function + adapter + service method
             1. Add method to adapters/sample-api.ts interface
             2. Implement in majk-sample-adapter.ts
             3. Add method to services/sample-service.ts (uses adapter)
             4. Add function that calls service.yourMethod()
```

**Example**: See [Adding Functions](#adding-functions) and [Adding Services](#adding-services)

### I Need to Add UI

**Decision Path**:

```
Do you need to display data or handle user interactions?
└─ YES → Follow UI workflow:
         1. Backend: Add function (if new data needed)
         2. Build: npm run build (generates hooks)
         3. Frontend: Use generated hook (import from './generated')
         4. Contract: Define UI element in contracts/*.contract.ts
         5. UI: Tag element with {...c.elements.yourElement()}
         6. Test: Write contract test in tests/plugin/ui/e2e/
```

**Example**: See [Adding UI Elements](#adding-ui-elements)

### I Need Advanced Features

**Decision Path**:

```
What advanced feature do you need?
├─ Register teammates → See kitchen-sink: .configurableTeamMember()
├─ Register MCP servers → See kitchen-sink: .mcpServer([...])
├─ Provide secrets → See kitchen-sink: .secretProvider({...})
├─ Define identity types → See kitchen-sink: .identityDefinition({...})
├─ Require authentication → See kitchen-sink: .requireIdentity()
├─ Config wizard → See kitchen-sink: .configWizard({...})
└─ Access MAJK APIs → See ctx.majk interface below
```

**Example**: See [Advanced Features](#advanced-features)

---

## Adding Functions

**Functions are backend operations exposed as**:
- API endpoints (HTTP POST /api/functions/yourFunction)
- Auto-generated React hooks (useYourFunction)
- Auto-generated TypeScript types

### Simple Function (No External I/O)

**When to use**: Pure computation, no API calls, no complex state

**Example**:

```typescript
// In src/index.ts

.function('calculateTotal', {
  description: 'Calculate total from items',
  input: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            price: { type: 'number' },
            quantity: { type: 'number' }
          },
          required: ['price', 'quantity']
        }
      }
    },
    required: ['items'],
    additionalProperties: false
  },
  output: {
    type: 'object',
    properties: {
      total: { type: 'number' },
      itemCount: { type: 'number' }
    },
    required: ['total', 'itemCount']
  },
  handler: async (input, ctx) => {
    const total = input.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    return {
      total,
      itemCount: input.items.length
    };
  },
  tags: ['calculation']
})
```

**After `npm run build`**, you get:
- `ui/src/generated/hooks.ts`: `useCalculateTotal()` hook
- `ui/src/generated/types.ts`: `CalculateTotalInput`, `CalculateTotalOutput` types

**Use in UI**:
```tsx
import { useCalculateTotal } from './generated';

const { data } = useCalculateTotal({ items: [...] });
// data.total, data.itemCount
```

### Function with External I/O (Adapter)

**When to use**: Need to call external APIs but no complex state management

**Steps**:

1. **Define interface** (adapters/sample-api.ts):
```typescript
export interface SampleApi {
  fetchExternalData(query: string): Promise<ExternalData>;
}
```

2. **Implement adapter** (adapters/majk-sample-adapter.ts):
```typescript
export class MajkSampleAdapter implements SampleApi {
  async fetchExternalData(query: string): Promise<ExternalData> {
    // Call external API
    const response = await fetch(`https://api.example.com?q=${query}`);
    return response.json();
  }
}
```

3. **Add null adapter** (adapters/null-sample-adapter.ts):
```typescript
export class NullSampleAdapter implements SampleApi {
  async fetchExternalData(query: string): Promise<ExternalData> {
    // Graceful fallback
    return { results: [], query };
  }
}
```

4. **Add function** (src/index.ts):
```typescript
.function('searchExternal', {
  description: 'Search external API',
  input: {
    type: 'object',
    properties: {
      query: { type: 'string', minLength: 1 }
    },
    required: ['query']
  },
  output: {
    type: 'object',
    properties: {
      results: { type: 'array' },
      query: { type: 'string' }
    }
  },
  handler: async (input, ctx) => {
    const adapter = ensureService(ctx).adapter; // or create adapter directly
    return adapter.fetchExternalData(input.query);
  }
})
```

### Function with Business Logic (Service)

**When to use**: Need state management, validation, orchestration, or multiple adapter calls

**See**: [Adding Services](#adding-services)

---

## Adding Services

**Services contain**:
- Business logic
- State management (private fields)
- Validation
- Orchestration of multiple operations

**Pattern**: Adapter → Service → Function

### Example: Add New Service Operation

**1. Define Input/Output types** (services/sample-service.ts, top of file):

```typescript
export interface DeleteItemInput {
  id: string;
  reason?: string;
}

export interface DeleteItemOutput {
  success: boolean;
  deletedId: string;
  message: string;
}
```

**2. Add service method** (services/sample-service.ts):

```typescript
export class SampleService {
  private dataStore = new Map<string, SampleItem>();

  constructor(private readonly adapter: SampleApi) {}

  // ... existing methods ...

  /**
   * Delete an item
   *
   * Business flow:
   * 1. Validate input
   * 2. Check item exists
   * 3. Call adapter to delete externally
   * 4. Remove from local store
   * 5. Return result
   */
  async deleteItem(input: DeleteItemInput): Promise<DeleteItemOutput> {
    // Step 1: Validate
    if (!input.id || input.id.trim() === '') {
      throw new Error('Item ID is required');
    }

    // Step 2: Check exists
    const item = this.dataStore.get(input.id);
    if (!item) {
      throw new Error(`Item not found: ${input.id}`);
    }

    // Step 3: Call adapter for external deletion
    await this.adapter.deleteItem(input.id);

    // Step 4: Update local state
    this.dataStore.delete(input.id);

    // Step 5: Return result
    return {
      success: true,
      deletedId: input.id,
      message: input.reason
        ? `Deleted item: ${input.reason}`
        : `Deleted item: ${input.id}`
    };
  }
}
```

**3. Update adapter interface** (adapters/sample-api.ts):

```typescript
export interface SampleApi {
  // ... existing methods ...
  deleteItem(id: string): Promise<void>;
}
```

**4. Implement in adapters** (majk-sample-adapter.ts, null-sample-adapter.ts):

```typescript
// majk-sample-adapter.ts
export class MajkSampleAdapter implements SampleApi {
  async deleteItem(id: string): Promise<void> {
    // Call external API
    // await externalApi.delete(id);
  }
}

// null-sample-adapter.ts
export class NullSampleAdapter implements SampleApi {
  async deleteItem(id: string): Promise<void> {
    // Graceful no-op
  }
}
```

**5. Add function** (src/index.ts):

```typescript
.function('deleteItem', {
  description: 'Delete an item by ID',
  input: {
    type: 'object',
    properties: {
      id: { type: 'string', minLength: 1 },
      reason: { type: 'string' }
    },
    required: ['id'],
    additionalProperties: false
  },
  output: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      deletedId: { type: 'string' },
      message: { type: 'string' }
    },
    required: ['success', 'deletedId', 'message']
  },
  handler: async (input, ctx) => {
    ctx.logger.info(`Deleting item: ${input.id}`);
    return ensureService(ctx).deleteItem(input);
  },
  tags: ['item', 'mutation']
})
```

**6. Build and use**:

```bash
npm run build
```

**In UI**:
```tsx
import { useDeleteItem } from './generated';

const { mutate: deleteItem } = useDeleteItem();

// Later:
deleteItem({ id: 'item-123', reason: 'Outdated' });
```

---

## Adding UI Elements

### The Contract-First Workflow

**Traditional UI testing** (❌ fragile):
```typescript
await page.click('.btn-primary-lg');  // Breaks when CSS changes
```

**Contract-first testing** (✅ resilient):
```typescript
await page.locator(selectors.actionButton).click();  // Tests behavior, not implementation
```

### Step-by-Step

**1. Define backend function** (if new data needed):

```typescript
// Already covered in "Adding Functions"
```

**2. Build to generate hooks**:

```bash
npm run build
```

**3. Define contract** (ui/src/contracts/SampleDashboard.contract.ts):

```typescript
import { createContract } from '@majkapp/journey';

export const SampleDashboard = createContract({
  name: 'SampleDashboard',

  elements: {
    // Add your new element
    deleteButton: 'Button to delete an item',
    confirmDialog: 'Confirmation dialog for deletions',
    // ... existing elements ...
  },

  states: {
    // Add states if needed
    confirmingDelete: 'User is confirming deletion',
    // ... existing states ...
  },

  useCases: {
    // Add use case if needed
    deleteItem: 'User deletes an item'
  }
});
```

**4. Use in UI** (ui/src/App.tsx):

```tsx
import { SampleDashboard as c } from './contracts/SampleDashboard.contract';
import { useDeleteItem } from './generated';

function ItemCard({ item }) {
  const { mutate: deleteItem } = useDeleteItem();

  return (
    <Card>
      <CardBody>
        <h3>{item.name}</h3>
        <button
          {...c.elements.deleteButton()}
          onClick={() => deleteItem({ id: item.id })}
          className="text-danger"
        >
          Delete
        </button>
      </CardBody>
    </Card>
  );
}
```

**What `{...c.elements.deleteButton()}` does**:
- Adds `data-majk-id="deleteButton"` attribute
- Tests can find it with `selectors.deleteButton`
- UI can change styles without breaking tests

**5. Write contract test** (tests/plugin/ui/e2e/delete-item.test.ts):

```typescript
import { runBot } from '@majkapp/bot-plugin-server';
import { UserJourney } from '@majkapp/journey';
import { SampleDashboard } from '../../../../ui/src/contracts/SampleDashboard.contract';

const mockHandlers = {
  async getSampleItems() {
    return [{ id: 'item-1', name: 'Test Item', value: 100, status: 'active' }];
  },

  async deleteItem({ id }) {
    return { success: true, deletedId: id, message: 'Deleted' };
  },

  async uiLog({ level, component, message, data }) {
    console.log(`[UI:${component}] ${message}`, data || '');
    return { success: true };
  }
};

(async () => {
  await runBot(
    {
      plugin: { dir: process.cwd() },
      handlers: mockHandlers,
      output: { screenshots: './screenshots/delete-item' },
      browser: { headless: true, slowMo: 300 }
    },
    async (bot) => {
      const page = bot.getPage();

      const journey = new UserJourney(bot, page, {
        pageName: 'delete-item',
        screenshotsDir: './screenshots/delete-item',
        artifactsDir: './.journey-artifacts'
      });

      journey.useCase('deleteItem', SampleDashboard.useCases.deleteItem);

      journey
        .step({
          title: 'View Item',
          description: 'See item in list',
          contract: SampleDashboard,
          state: SampleDashboard.states.populated,
          action: async (page, bot) => {
            await bot.navigate();
            await page.waitForTimeout(1500);
          }
        })
        .step({
          title: 'Click Delete',
          description: 'Click the delete button',
          contract: SampleDashboard,
          state: SampleDashboard.states.empty,
          action: async (page, bot, selectors) => {
            await page.locator(selectors.deleteButton).click();
            await page.waitForTimeout(1000);

            // Programmatic check
            const itemCount = await page.locator(selectors.itemNavItem).count();
            if (itemCount !== 0) {
              throw new Error(`Expected 0 items after delete, found ${itemCount}`);
            }
          }
        });

      await journey.execute();
    }
  );
})();
```

**6. Run tests**:

```bash
npm run test:contract
```

**Result**:
- Screenshots in `./screenshots/delete-item/`
- Generated docs in `./.journey-artifacts/`

---

## Testing

**Three types of tests**:

1. **Function Tests** (tests/plugin/functions/unit/)
   - Test backend functions in isolation
   - Uses mock context (no real MAJK)
   - Fast (~1s for 25 tests)
   - Run: `npm test`

2. **Contract Tests** (tests/plugin/ui/e2e/)
   - Test UI interactions end-to-end
   - Captures screenshots
   - Generates documentation
   - Run: `npm run test:contract`

3. **Ad-Hoc Testing** (manual)
   - Interactive browser session
   - Visual debugging
   - Run: `npx @majkapp/bot-plugin-server`

**Complete guide**: [TESTING_START_HERE.md](TESTING_START_HERE.md)

### Quick Test Example

**Function test** (tests/plugin/functions/unit/yourFunction.test.ts):

```typescript
import { test, assert, invoke, mock } from '@majkapp/plugin-test';

test('yourFunction validates input', async () => {
  const context = mock().build();

  try {
    await invoke('yourFunction', { invalid: 'data' }, { context });
    assert.fail('Should have thrown');
  } catch (error: any) {
    assert.ok(error.message.includes('expected message'));
  }
});
```

---

## Advanced Features

Quickstart demonstrates core patterns. For advanced features, see [samples/kitchen-sink/src/index.ts](../kitchen-sink/src/index.ts):

### Calling Other Plugins via RPC

**When to use**: Only if the user explicitly asks your plugin to integrate with or call other plugins (marketplace, tasks, etc.). Most plugins don't need this.

**Workflow**:
1. Use `discover_tools` (MCP) to find available functions
2. Use `get_rpc_invocation_info` (MCP) to get `rpcServiceName` and schemas
3. Test with `invoke_tool` (MCP) to verify it works and find the right timeout
4. Write plugin code using `ctx.rpc.createProxy()`

**Code Example**:
```typescript
// In your adapter:
const rpc = (this.ctx as any).rpc;
const proxy = await rpc.createProxy('@majkapp/other-plugin', {
  timeout: 10000  // Default 100ms is too short!
});
const result = await proxy.someFunction({ param: 'value' });
```

**Critical Points**:
- MCP = discovery (agent exploring), RPC = runtime (plugin executing)
- Always `await createProxy()` (returns a Promise!)
- Always set timeout (marketplace/tasks need 10000ms+)

**Complete Example - Calling marketplace**:
```typescript
async fetchMarketPlugins() {
  const rpc = (this.ctx as any).rpc;
  const proxy = await rpc.createProxy('@majkapp/majk-plugin-market', {
    timeout: 10000
  });
  const result = await proxy.fetchPluginsFromMarket({ marketName: 'official' });
  return result.plugins;
}
```

### Registering Teammates

```typescript
// Static teammate
.configurableTeamMember((config) => {
  return [{
    id: 'my-assistant',
    name: 'My Assistant',
    systemPrompt: 'You are a helpful assistant',
    expertise: ['coding', 'testing'],
    personality: {
      workStyle: 'methodical',
      codeStyle: 'documented',
      reviewStyle: 'thorough',
      communicationStyle: 'detailed'
    },
    skills: {
      primary: ['Plugin Development'],
      secondary: ['Testing'],
      languages: ['TypeScript', 'JavaScript'],
      frameworks: ['React', 'Node.js'],
      tools: []
    },
    mcpServerIds: [],
    metadata: {
      totalTasks: 0,
      successfulTasks: 0,
      projectHistory: [],
      codeStats: {
        linesWritten: 0,
        filesModified: 0,
        testsWritten: 0,
        reviewsPassed: 0,
        commitsCreated: 0
      }
    }
  }];
})
```

### Registering MCP Servers

```typescript
const mcpServer: MCPServerEntity = {
  id: 'my-mcp-server',
  name: 'My MCP Server',
  type: 'stdio',
  connectionConfig: {
    command: 'node',
    args: ['path/to/server.js'],
    env: {}
  }
};

definePlugin(...)
  .mcpServer([mcpServer])
```

### Providing Secrets

```typescript
.secretProvider({
  name: 'My Secret Vault',
  priority: 50,
  scopes: ['global', 'project'],
  description: 'Provides secrets for my plugin',
  icon: '🔐',
  tags: ['vault'],
  factory: (ctx) => {
    return {
      async resolve(key, scope, context) {
        // Fetch secret from external vault
        return {
          found: true,
          value: 'secret-value',
          scope: 'global',
          source: 'my-vault'
        };
      },
      async list(scope) {
        return [/* secret metadata */];
      },
      async has(key, scope) {
        return true;
      },
      async getInfo() {
        return { connected: true };
      }
    };
  }
})
```

### Defining Identity Types

```typescript
.identityDefinition({
  identityType: 'api-token:my-service',
  category: 'token',
  displayName: 'My Service API Token',
  description: 'Authentication token for My Service',
  version: '1.0.0',

  provider: {
    name: 'My Service',
    website: 'https://myservice.com',
    documentationUrl: 'https://myservice.com/docs'
  },

  configurationSchema: {
    type: 'object',
    properties: {
      apiKey: { type: 'string', minLength: 32 }
    },
    required: ['apiKey']
  },

  setupInstructions: {
    title: 'Get Your API Key',
    steps: [
      'Log in to My Service',
      'Navigate to Settings → API Keys',
      'Generate new key',
      'Copy and paste above'
    ],
    estimatedTime: '2 minutes'
  }
})
```

### Requiring Authentication

```typescript
.service('plugin:my-plugin:api', {
  type: '@mycompany/api-service',
  metadata: { name: 'My API Service' }
})
  .requireIdentity('api-token:my-service', {
    scopes: ['read', 'write']
  }, 'Required for accessing My Service API')

  .withFunction('getData')  // Uses identity requirement
  .withFunction('setData')  // Uses identity requirement
.endService()
```

### Using ctx.majk Interface

**Access MAJK APIs from handlers**:

```typescript
.function('listTeammates', {
  description: 'Get all teammates',
  input: { type: 'object', properties: {}, additionalProperties: false },
  output: {
    type: 'array',
    items: { type: 'object' }
  },
  handler: async (input, ctx) => {
    // Access teammates API
    const teammates = await ctx.majk.teammates.list();
    return teammates;
  }
})

.function('listMcpServers', {
  description: 'Get all MCP servers',
  input: { type: 'object', properties: {}, additionalProperties: false },
  output: {
    type: 'array',
    items: { type: 'object' }
  },
  handler: async (input, ctx) => {
    // Access MCP servers API
    const servers = await ctx.majk.mcpServers.list();
    return servers;
  }
})

.onReady(async (ctx, cleanup) => {
  // Subscribe to all events
  const subscription = await ctx.majk.eventBus.subscribeAll((event) => {
    ctx.logger.info(`Event: ${event.entityType}.${event.type}`);
  });

  cleanup(() => {
    subscription.unsubscribe();
  });
})
```

**ctx.majk provides**:
- `teammates.list()`, `teammates.get(id)`
- `mcpServers.list()`, `mcpServers.get(id)`
- `eventBus.subscribeAll(handler)`
- `conversations.list()`, `conversations.get(id)` (if using auth APIs)
- See [majk-plugin/src/plugin-kit.ts](../../majk-plugin/src/plugin-kit.ts) for full interface

---

## Customization Checklist

**Make quickstart your own**:

### Phase 1: Rename Everything

- [ ] **package.json**: Update `name`, `description`, `version`
- [ ] **Find/replace "Sample" → "YourDomain"** (e.g., "Weather", "Inventory")
- [ ] **Find/replace "sample" → "yourdomain"** (lowercase)
- [ ] **src/index.ts**: Update plugin ID
  ```typescript
  definePlugin('your-plugin-id', 'Your Plugin Name', '1.0.0')
  ```

### Phase 2: Define Your Domain

- [ ] **src/domain/entities.ts**: Replace with your types
  ```typescript
  export interface YourEntity {
    id: string;
    // your fields
  }
  ```
- [ ] **src/domain/validators.ts**: Add your validation rules
  ```typescript
  export function validateYourInput(input: Partial<YourInput>): void {
    // your validations
  }
  ```

### Phase 3: Implement Backend

- [ ] **src/adapters/sample-api.ts**: Rename interface, update methods
  ```typescript
  export interface YourApi {
    yourMethod(param: string): Promise<YourResult>;
  }
  ```
- [ ] **src/adapters/majk-sample-adapter.ts**: Rename class, implement your API calls
- [ ] **src/adapters/null-sample-adapter.ts**: Rename, provide graceful fallbacks
- [ ] **src/services/sample-service.ts**: Rename class, implement your business logic
  - Update constructor to use your adapter
  - Add your service methods
  - Define Input/Output types at top of file
- [ ] **src/index.ts**: Update function definitions
  - Rename functions
  - Update schemas
  - Update handlers to call your service

### Phase 4: Build Your UI

- [ ] **ui/src/contracts/**: Rename contract file, update for your UI
  ```typescript
  export const YourDashboard = createContract({
    name: 'YourDashboard',
    elements: { /* your elements */ },
    states: { /* your states */ },
    useCases: { /* your use cases */ }
  });
  ```
- [ ] **ui/src/App.tsx**: Update to display your data
  - Import your contract: `import { YourDashboard as c } from './contracts/...'`
  - Import generated hooks: `import { useYourFunction } from './generated'`
  - Tag UI elements: `{...c.elements.yourElement()}`
- [ ] **ui/src/index.css**: Customize if needed (colors, fonts)
- [ ] **ui/hero.ts**: Keep as-is (HeroUI config)

### Phase 5: Write Tests

- [ ] **tests/plugin/functions/unit/**: Update function tests
  - Rename test files
  - Update function names in `invoke('yourFunction', ...)`
  - Update assertions for your data
- [ ] **tests/plugin/ui/e2e/**: Update contract tests
  - Rename test files
  - Import your contract
  - Update mock handlers to return your data
  - Update journey steps for your workflow
- [ ] **tests/domain/services/**: Update service tests
  - Rename to match your service
  - Update test adapter in `tests/helpers/`
- [ ] **Run tests**: `npm test && npm run test:contract`

### Phase 6: Document

- [ ] **README.md**: Update with your plugin's purpose
- [ ] **ARCHITECTURE.md**: Update if you change patterns (usually keep as-is)
- [ ] **package.json**: Add keywords, update license if needed

### Phase 7: Build & Verify

```bash
npm run clean
npm install
npm run build
npm test
npm run test:contract
```

All tests should pass. Screenshots in `./screenshots/` show your UI.

---

## Common Patterns

### Error Handling

**In services** (throw descriptive errors):
```typescript
async yourMethod(input: YourInput): Promise<YourOutput> {
  if (!input.field || input.field.trim() === '') {
    throw new Error('Field is required');
  }

  if (input.value < 0) {
    throw new Error('Value must be non-negative');
  }

  // ... rest of logic
}
```

**In adapters** (let errors propagate):
```typescript
async callExternalApi(param: string): Promise<Result> {
  try {
    const response = await fetch(`https://api.example.com?q=${param}`);
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    // Log and re-throw
    console.error('External API failed:', error);
    throw error;
  }
}
```

**In functions** (catch and log):
```typescript
.function('yourFunction', {
  // ... schemas ...
  handler: async (input, ctx) => {
    try {
      return await ensureService(ctx).yourMethod(input);
    } catch (error: any) {
      ctx.logger.error(`yourFunction failed: ${error.message}`);
      throw error;  // Re-throw to send to client
    }
  }
})
```

### Logging

```typescript
// In handlers
ctx.logger.debug('Detailed debugging info', { data });
ctx.logger.info('Normal operation info');
ctx.logger.warn('Warning message');
ctx.logger.error('Error message', { error });

// From UI (via uiLog function)
import { useUiLog } from './generated';
const { mutate: log } = useUiLog();

log({ level: 'info', component: 'MyComponent', message: 'Button clicked' });
```

### State Management in Services

```typescript
export class YourService {
  // Private state (encapsulated)
  private cache = new Map<string, CachedData>();
  private lastFetch: Date | null = null;

  constructor(private readonly adapter: YourApi) {}

  async getData(): Promise<Data[]> {
    // Check cache
    if (this.isCacheValid()) {
      return Array.from(this.cache.values());
    }

    // Fetch fresh data
    const data = await this.adapter.fetchData();

    // Update cache
    this.cache.clear();
    data.forEach(item => this.cache.set(item.id, item));
    this.lastFetch = new Date();

    return data;
  }

  private isCacheValid(): boolean {
    if (!this.lastFetch) return false;
    const age = Date.now() - this.lastFetch.getTime();
    return age < 60000; // 1 minute
  }
}
```

---

## Troubleshooting

### Build Fails

**Error**: "Cannot find module '@majkapp/plugin-kit'"
```bash
npm install
```

**Error**: "dist/index.js not found"
```bash
npm run clean
npm run build
```

**Error**: TypeScript compilation errors
- Check `tsconfig.json` is present
- Verify all imports resolve correctly
- Run `npx tsc --noEmit` to see all errors

### Tests Fail

**Function tests fail**:
1. Run `npm run build` first (compiles TypeScript)
2. Check mock context: `const context = mock().build()`
3. Verify function names match plugin definition exactly
4. Read error messages - schema validation shows what's wrong

**Contract tests fail**:
1. Run `npm run build` first (UI + backend must be compiled)
2. Check contract import path: `../../../../ui/src/contracts/YourContract.contract`
3. Verify mock handlers return correct data structure
4. Check element tagging: `{...c.elements.yourElement()}`
5. Review screenshots in `./screenshots/` to see what went wrong

### Generated Hooks Missing

```bash
npm run build  # Regenerates client from backend
```

If still missing:
1. Check function is defined in `src/index.ts`
2. Verify `dist/index.js` exists (compiled)
3. Check `ui/src/generated/` exists
4. Re-run: `npx plugin-kit generate -e ./dist/index.js -o ./ui/src/generated`

### UI Doesn't Update

1. Build: `npm run build`
2. Hard refresh browser: Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows)
3. Check console for errors
4. Verify hook import: `import { useYourFunction } from './generated'`

---

## Key Files Reference

### src/index.ts

**Purpose**: Plugin entry point (WIRING ONLY)

**Contains**:
- Plugin definition (`definePlugin()`)
- Function definitions (`.function()`)
- UI configuration (`.ui()`)
- Screen declarations (`.screenReact()`)
- Top bar integration (`.topbar()` or `.topBarMenu()`)
- Lifecycle hooks (`.onReady()`)
- Adapter creation logic
- Service initialization logic

**Does NOT contain**: Business logic, validation, orchestration

### src/services/sample-service.ts

**Purpose**: Business logic layer

**Contains**:
- Service class definition
- Private state fields
- Constructor with adapter injection
- Public methods for operations
- Validation logic (inline)
- Input/Output type definitions (top of file)

**Pattern**:
```typescript
export interface YourInput { /* params */ }
export interface YourOutput { /* result */ }

export class YourService {
  private state = new Map();

  constructor(private readonly adapter: YourApi) {}

  async yourMethod(input: YourInput): Promise<YourOutput> {
    // 1. Validate
    // 2. Call adapter
    // 3. Update state
    // 4. Return result
  }
}
```

### src/adapters/sample-api.ts

**Purpose**: Interface definition for external I/O

**Contains**:
- TypeScript interface
- Method signatures only
- No implementation

**Example**:
```typescript
export interface YourApi {
  fetchData(query: string): Promise<Data[]>;
  saveData(data: Data): Promise<void>;
}
```

### ui/src/contracts/*.contract.ts

**Purpose**: UI testing specification

**Contains**:
- Contract definition using `createContract()`
- Elements (testable UI parts)
- States (UI state descriptions)
- Use cases (user workflows to test)

**Pattern**:
```typescript
import { createContract } from '@majkapp/journey';

export const YourContract = createContract({
  name: 'YourContract',
  elements: {
    yourButton: 'Description of button',
    yourForm: 'Description of form'
  },
  states: {
    initial: 'Description of initial state',
    loading: 'Description of loading state'
  },
  useCases: {
    yourWorkflow: 'Description of user workflow'
  }
});
```

### package.json

**Critical fields**:
```json
{
  "name": "your-plugin-id",
  "main": "dist/index.js",
  "majk": {
    "type": "in-process",
    "entry": "dist/index.js"
  },
  "scripts": {
    "build": "tsc && npm run generate && vite build",
    "generate": "npx plugin-kit generate -e ./dist/index.js -o ./ui/src/generated",
    "test": "npx majk-test --type functions",
    "test:contract": "npx majk-test --type ui"
  }
}
```

**Must match**: `main` === `majk.entry` === output of `tsc`

---

## Next Steps

1. **First time?** Read [ARCHITECTURE.md](ARCHITECTURE.md) to understand adapter-service pattern
2. **Adding features?** Use [Decision Tree](#decision-tree-what-do-i-need) above
3. **Testing?** Read [TESTING_START_HERE.md](TESTING_START_HERE.md)
4. **Advanced features?** Check [samples/kitchen-sink](../kitchen-sink/src/index.ts)
5. **Customizing?** Follow [Customization Checklist](#customization-checklist)

**Questions?** Check the troubleshooting section or review existing code patterns.

---

**Happy building!** 🚀
