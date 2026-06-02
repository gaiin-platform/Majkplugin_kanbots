# Task Manager Plugin Architecture

This plugin demonstrates the **Lean Adapter-Service Pattern** - a simple, opinionated architecture that keeps plugins testable and flexible without drowning in boilerplate.

---

## Architecture Pattern

### Core Principle
**Clear boundaries with minimal ceremony: adapters for I/O, services for logic, features for UI.**

```
┌─────────────────────────────────────────────────────────┐
│                      index.ts                            │
│                   (Composition Root)                     │
│  • Creates adapter based on context                     │
│  • Creates service with adapter                         │
│  • Creates features with service                        │
│  • Registers handlers that delegate to service          │
│  • NO business logic                                    │
└─────────────────────────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   adapters/  │    │   services/  │    │   features/  │
│              │    │              │    │              │
│ External I/O │◄───│   Business   │◄───│ UI Features  │
│              │    │   Logic +    │    │              │
│ • task-api   │    │   State      │    │ • quick-task │
│ • majk       │    │              │    │              │
│ • test       │    │ task-service │    │              │
└──────────────┘    └──────────────┘    └──────────────┘
                            │
                            ▼
                    ┌──────────────┐
                    │   domain/    │
                    │              │
                    │   Types &    │
                    │   Validators │
                    │              │
                    └──────────────┘
```

---

## Directory Structure

```
src/
├── index.ts                    # Wiring layer (creates service, wires features)
│
├── adapters/                   # External API isolation
│   ├── task-api.ts            # Interface (OUR contract)
│   ├── majk-task-adapter.ts   # Real implementation (production)
│   └── null-task-adapter.ts   # Null object (graceful degradation)
│
├── domain/
│   └── entities.ts            # Domain types only (Task, TaskMessage, etc)
│
├── services/
│   └── task-service.ts        # Business logic + state + validation
│                              # • Owns taskStore
│                              # • Takes adapter in constructor
│                              # • Contains all business methods
│                              # • Inline validation
│                              # • Defines input/output types
│
└── features/                   # UI integrations
    └── quick-task.ts          # NavPane button feature

tests/
└── helpers/
    └── test-task-adapter.js   # Test helper (NOT in src/)
```

**Key Insight:** One service file replaces 6 operation files + interface + factory = dramatic simplification.

---

## The Rules

### Rule 1: `adapters/` has ALL external I/O
- ✅ **Allowed**: API calls, HTTP, credentials, `ctx.majk.*`, SDK usage
- ❌ **NEVER**: Business logic, validation rules, orchestration

**Why**: Isolate external dependencies for testability

**Example**:
```typescript
// ✅ GOOD: Pure I/O, no business logic
export class MajkTaskAdapter implements TaskApi {
  async start(options: TaskStartOptions): Promise<TaskHandle> {
    return await this.majkTasks.start(options);  // Just delegate to external API
  }
}

// ❌ BAD: Business logic in adapter
export class MajkTaskAdapter implements TaskApi {
  async start(options: TaskStartOptions): Promise<TaskHandle> {
    if (!options.title) throw new Error('Title required');  // ❌ Business rule
    return await this.majkTasks.start(options);
  }
}
```

### Rule 2: `domain/` has NO external dependencies
- ✅ **Allowed**: Type definitions, pure validation functions
- ❌ **NEVER**: Imports from services, adapters, features, or `ctx`

**Why**: Domain is the foundation - it depends on nothing

**Example**:
```typescript
// ✅ GOOD: Pure validation function
export function validateTaskStart(input: Partial<StartTaskInput>): void {
  if (!input.title || input.title.trim() === '') {
    throw new Error('Task title is required');
  }
}

// ❌ BAD: Depends on external service
import { TaskService } from '../services/task-service';  // ❌ Domain depends on service
```

### Rule 3: `services/` own state and business logic
- ✅ **Allowed**: Private state fields, adapter usage (injected), domain validators, orchestration
- ❌ **NEVER**: UI details, `ctx` (except via adapter), host integration

**Why**: Services are the heart of the application - encapsulated, testable, reusable

**Example**:
```typescript
// ✅ GOOD: Service owns state and orchestrates business logic
export class TaskService {
  private taskStore = new Map<string, Task>();  // ✅ Encapsulated state

  constructor(private readonly adapter: TaskApi) {}  // ✅ Adapter injected

  async startTask(input: StartTaskInput): Promise<StartTaskOutput> {
    validateTaskStart(input);  // ✅ Use domain validators
    const handle = await this.adapter.start(...);  // ✅ Delegate I/O to adapter
    this.taskStore.set(handle.id, task);  // ✅ Manage internal state
    return result;
  }
}

// ❌ BAD: Module-level state (shared across instances - bug!)
const taskStore = new Map();  // ❌ Module-level state is shared
export function startTask(...) { taskStore.set(...) }
```

### Rule 4: `features/` depend ONLY on services
- ✅ **Allowed**: Service usage, UI/host integration, event handling
- ❌ **NEVER**: Direct adapter calls, business rules, state management

**Why**: Features are thin UI glue - they shouldn't contain business logic

**Example**:
```typescript
// ✅ GOOD: Feature uses service
export class QuickTaskFeature {
  constructor(private readonly service: TaskService) {}  // ✅ Depend on service

  async handleEvent(ctx, payload) {
    const title = this.buildTitle(payload.context);  // ✅ UI-specific logic
    await this.service.startTask({ title, message });  // ✅ Delegate to service
  }
}

// ❌ BAD: Feature calls adapter directly
export class QuickTaskFeature {
  constructor(private readonly adapter: TaskApi) {}  // ❌ Depend on adapter

  async handleEvent(ctx, payload) {
    const handle = await this.adapter.start(...);  // ❌ Bypasses business logic
  }
}
```

### Rule 5: `index.ts` is ONLY wiring
- ✅ **Allowed**: Creating adapters, creating services, wiring features, simple delegation
- ❌ **NEVER**: Business logic, validation, orchestration, complex transformations

**Why**: Composition root should be simple and obvious

**Example**:
```typescript
// ✅ GOOD: Simple wiring
.onReady(async (ctx, cleanup) => {
  const adapter = createAdapter(ctx);        // ✅ Choose adapter
  const service = new TaskService(adapter);  // ✅ Create service
  const feature = new QuickTaskFeature(service);  // ✅ Wire feature
  await feature.init(ctx, cleanup);
})

// ❌ BAD: Business logic in wiring
.onReady(async (ctx, cleanup) => {
  if (!input.title) throw new Error('Title required');  // ❌ Validation in wiring
  const result = await adapter.start(...);  // ❌ Business logic in wiring
})
```

---

## Flow: Feature → Service → Adapter

**Every operation follows this flow:**

```
1. Feature receives UI event
   ↓
2. Feature calls service method (no infrastructure visible)
   ↓
3. Service validates input (domain validators)
   ↓
4. Service calls adapter for external I/O
   ↓
5. Service updates internal state
   ↓
6. Service returns result
   ↓
7. Feature updates UI
```

**Example:**
```typescript
// Feature (UI layer)
const result = await this.service.startTask({
  title: 'My Task',
  message: 'Do something'
});

// Service (business layer)
async startTask(input: StartTaskInput): Promise<StartTaskOutput> {
  validateTaskStart(input);  // Domain validation
  const handle = await this.adapter.start(...);  // Adapter I/O
  this.taskStore.set(handle.id, task);  // Internal state
  return result;
}

// Adapter (I/O layer)
async start(options: TaskStartOptions): Promise<TaskHandle> {
  return await this.majkTasks.start(options);  // External API
}
```

---

## Testing Strategy

### Unit Tests (90% of tests)
Test services with `TestTaskAdapter`:

```typescript
test('TaskService validates input', async () => {
  const adapter = new TestTaskAdapter();  // ✅ Fast fake
  const service = new TaskService(adapter);

  try {
    await service.startTask({ title: '', message: 'Test' });
    assert.unreachable('Should have thrown');
  } catch (error) {
    assert.ok(error.message.includes('Task title is required'));
  }
});
```

**Result**: Zero external APIs, zero credentials, instant tests

### Integration Tests (10% of tests, optional)
Test adapters with real API:

```typescript
test('MajkTaskAdapter calls real API', async () => {
  const adapter = new MajkTaskAdapter(realCtx.majk.tasks);
  const result = await adapter.start({ title: 'Test', message: 'Msg' });

  assert.ok(result.id);
});
```

**Result**: Verify adapter contract, needs credentials

---

## Benefits vs Operations Pattern

### Before (Operations Pattern):
- **Files**: 6 operation files + interface + factory = 8 files
- **Lines**: ~1,062 lines total, ~120 lines of boilerplate
- **Patterns**: Custom "bound operations" pattern
- **State**: Module-level (shared across instances - bug!)
- **Learning curve**: Medium (need to understand binding)

### After (Service Pattern):
- **Files**: 1 service file = 1 file
- **Lines**: ~894 lines total, 0 lines of boilerplate
- **Patterns**: Standard service class (everyone knows it)
- **State**: Encapsulated in service instance
- **Learning curve**: Low (just a class)

**Net savings**: 168 lines (16%), 7 fewer files, zero custom patterns

---

## Adding New Features

**Want to add a new operation?** Just add a method to TaskService:

```typescript
export class TaskService {
  // Existing methods...

  // New method - that's it!
  async cancelTask(taskId: string): Promise<void> {
    const task = this.taskStore.get(taskId);
    if (!task) throw new Error('Task not found');

    // Business logic here
    task.status = 'cancelled';
  }
}
```

**No need to:**
- ❌ Create new operation file
- ❌ Update barrel exports
- ❌ Update interface
- ❌ Update factory function
- ✅ Just add method and you're done

---

## What Goes Where

| Concern | Location | Example |
|---------|----------|---------|
| API calls | `adapters/` | `await this.majkTasks.start(...)` |
| Business logic | `services/` | `validateTaskStart(input); await this.adapter.start(...)` |
| State management | `services/` (private field) | `private taskStore = new Map()` |
| Validation rules | `domain/validators.ts` | `if (!title) throw new Error(...)` |
| Type definitions | `domain/entities.ts` | `interface Task { id: string; ... }` |
| Service I/O types | `services/task-service.ts` (top) | `export interface StartTaskInput { ... }` |
| UI integration | `features/` | `await this.service.startTask(...)` |
| Wiring | `index.ts` | `new TaskService(adapter)` |

---

## Anti-Patterns

### ❌ DON'T: Put business logic in adapters
```typescript
// ❌ BAD
async start(options) {
  if (!options.title) throw new Error('Title required');  // Validation in adapter
  return await this.majkTasks.start(options);
}
```

### ❌ DON'T: Put I/O in services
```typescript
// ❌ BAD
async startTask(input, ctx) {
  const handle = await ctx.majk.tasks.start(...);  // Direct API call
}
```

### ❌ DON'T: Have features call adapters
```typescript
// ❌ BAD
constructor(private adapter: TaskApi) {}  // Feature depends on adapter
```

### ❌ DON'T: Use module-level state
```typescript
// ❌ BAD
const taskStore = new Map();  // Shared across all plugin instances!
```

---

## Summary

The Lean Adapter-Service pattern is:
- **Simple**: One service class vs complex operation wiring
- **Standard**: Everyone knows service classes
- **Safe**: State encapsulation prevents multi-instance bugs
- **Testable**: Services test with fake adapters
- **Scalable**: Adding methods is trivial
- **Maintainable**: Less code, fewer files, zero boilerplate

**Bottom line**: Focus on building features, not managing architecture.
