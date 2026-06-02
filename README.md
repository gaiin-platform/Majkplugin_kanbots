# Task Manager Sample Plugin

A sample plugin demonstrating the Majk Task Management API with real-time message monitoring.

## Overview

This plugin showcases:

- **Task Starting**: Start new tasks using `majk.tasks.start()` API
- **Real-time Message Monitoring**: Subscribe to task message events using `taskHandle.onMessage()`
- **Task Progress Tracking**: Monitor task progress with `taskHandle.onProgress()`
- **Task Lifecycle Management**: Handle task completion and errors
- **React UI Integration**: Full-featured React dashboard with NextUI components

## Features

### 📋 Task Dashboard

- View all active tasks with their status and message counts
- Real-time task list updates (polls every 3 seconds)
- Color-coded status indicators (running, completed, failed)
- Progress stage indicators when available

### 🚀 Start New Tasks

- Interactive form to start new tasks
- Configure task title, message, and type
- Supported task types:
  - Code Project
  - Automation
  - Analysis
  - Research
  - Chat

### 💬 Real-time Message Monitoring

- Select any active task to view its messages in real-time
- Message polling (updates every 2 seconds)
- Differentiated display for user and assistant messages
- Timestamp display for each message
- Auto-scroll to new messages

## Project Structure

```
task-manager/
├── index.js          # Plugin entry point with Task API integration
├── package.json      # Plugin metadata
├── ui/               # React frontend
│   ├── src/
│   │   ├── App.jsx       # Main UI with task management
│   │   ├── main.jsx      # React entry point
│   │   └── index.css     # Global styles
│   ├── dist/             # Built assets (generated)
│   ├── index.html        # HTML template
│   ├── vite.config.js    # Vite configuration
│   └── package.json      # UI dependencies
└── README.md
```

## Usage

### Installing the Plugin

1. Copy this directory to your Majk plugins directory:
   ```bash
   cp -r task-manager ~/.majk/plugins/
   ```

2. Restart Majk or reload plugins

3. The plugin will appear as "📋 Tasks UI" in the top bar

### Using the Plugin

1. **Open the Dashboard**: Click "📋 Tasks UI" in the top bar

2. **Start a New Task**:
   - Click "+ Start New Task"
   - Enter a task title (e.g., "Fix login bug")
   - Enter a task message describing what you want done
   - Select the task type
   - Click "🚀 Start Task"

3. **Monitor Task Messages**:
   - Click on any task in the "Active Tasks" list
   - Messages will appear in real-time as the task progresses
   - User messages are highlighted in blue
   - Assistant messages are shown in gray

4. **Track Multiple Tasks**:
   - Start multiple tasks simultaneously
   - Switch between tasks to monitor different conversations
   - Message counts update automatically

## Development

### 1. Install Dependencies

```bash
# Install UI dependencies
cd ui
npm install
```

### 2. Build the UI

```bash
cd ui
npm run build
```

For development with live reload:

```bash
cd ui
npm run build:watch
```

### 3. Test in Majk

1. The plugin will automatically serve the built files from `ui/dist/`
2. Reload the plugin in Majk
3. Click the "📋 Tasks UI" button in the topbar
4. Test starting a task and monitoring messages

## API Usage Examples

### Starting a Task (Plugin Backend)

```javascript
const taskHandle = await majk.tasks.start({
  title: 'Sample Task',
  message: 'Please help with this task',
  taskType: 'code-project',
  triggerImmediately: true
});

console.log('Task started:', taskHandle.id);
console.log('Conversation:', taskHandle.conversationId);
```

### Subscribing to Events

```javascript
// Listen for new messages
taskHandle.onMessage((message) => {
  console.log('New message:', message.content);
  console.log('Role:', message.role); // 'user' or 'assistant'
  console.log('Timestamp:', message.timestamp);
});

// Listen for progress updates
taskHandle.onProgress((progress) => {
  console.log('Progress:', progress.stage);
  console.log('Completion:', progress.completion);
});

// Listen for completion
taskHandle.onComplete((result) => {
  console.log('Task completed:', result);
});

// Listen for errors
taskHandle.onError((error) => {
  console.error('Task error:', error.message);
});
```

### Managing Active Tasks

```javascript
// Store tasks in a Map
this.activeTasks = new Map();

// Add task when started
this.activeTasks.set(taskHandle.id, {
  handle: taskHandle,
  messages: [],
  progress: null
});

// Update when messages arrive
taskHandle.onMessage((message) => {
  const taskData = this.activeTasks.get(taskHandle.id);
  if (taskData) {
    taskData.messages.push(message);
  }
});
```

## API Endpoints

The plugin exposes three HTTP endpoints:

### POST `/api/tasks/start`

Start a new task.

**Request Body:**
```json
{
  "title": "Task Title",
  "message": "Task description",
  "taskType": "code-project"
}
```

**Response:**
```json
{
  "taskId": "task-1234-abcd",
  "conversationId": "conv-5678-efgh",
  "title": "Task Title",
  "status": "running"
}
```

### GET `/api/tasks`

List all active tasks.

**Response:**
```json
[
  {
    "taskId": "task-1234-abcd",
    "conversationId": "conv-5678-efgh",
    "title": "Task Title",
    "status": "running",
    "messageCount": 5,
    "progress": {
      "stage": "executing",
      "completion": 0.5
    }
  }
]
```

### GET `/api/tasks/:taskId/messages`

Get messages for a specific task.

**Response:**
```json
{
  "taskId": "task-1234-abcd",
  "messages": [
    {
      "role": "user",
      "content": "Task description",
      "timestamp": "2025-01-01T00:00:00.000Z"
    },
    {
      "role": "assistant",
      "content": "Starting work on the task...",
      "timestamp": "2025-01-01T00:00:01.000Z"
    }
  ],
  "messageCount": 2
}
```

## Architecture

### Backend (`index.js`)

- **TaskManagerSample Class**: Main plugin class implementing Majk plugin lifecycle
- **Task Storage**: Uses Map to store active task handles and their state
- **Event Subscriptions**: Sets up listeners for messages, progress, completion, and errors
- **HTTP Server**: Serves API endpoints and React UI

### Frontend (`ui/src/App.jsx`)

- **React Hooks**: Uses useState, useEffect, useRef for state management
- **Polling**: Automatically refreshes task list and messages
- **NextUI Components**: Card, Button, Input, Textarea, Select, Chip, Spinner
- **Theme Integration**: Uses `@majk/plugin-theme` for consistent styling

## Task API Reference

### Key Interfaces

```typescript
interface StartTaskRequest {
  title: string;
  message: string;
  taskType?: 'code-project' | 'automation' | 'analysis' | 'chat' | 'research';
  teamMemberId?: string;
  agentId?: string;
  workingDirectory?: string;
  context?: Record<string, any>;
  triggerImmediately?: boolean;
}

interface TaskHandle {
  readonly id: string;
  readonly conversationId: string;
  readonly title: string;
  readonly status: 'pending' | 'running' | 'completed' | 'failed';

  send(message: string): Promise<void>;
  waitForCompletion(timeout?: number): Promise<TaskResult>;
  stop(): Promise<void>;

  onMessage(handler: (message: TaskMessage) => void): Unsubscribe;
  onProgress(handler: (progress: TaskProgress) => void): Unsubscribe;
  onComplete(handler: (result: TaskResult) => void): Unsubscribe;
  onError(handler: (error: TaskError) => void): Unsubscribe;

  getMessages(): Promise<TaskMessage[]>;
  getConversation(): Promise<Conversation>;
}
```

## Troubleshooting

### "Not Found" Error

- Make sure you've run `npm run build` in the `ui/` directory
- Check that `ui/dist/` exists and contains built files
- Restart the plugin in Majk

### No Tasks Appearing

- Check browser console for errors
- Verify `/api/tasks` endpoint returns data
- Ensure Task Orchestrator is initialized in Majk

### Messages Not Updating

- Check that message polling is active (every 2 seconds)
- Verify `/api/tasks/:taskId/messages` endpoint works
- Look for errors in plugin logs

## License

MIT
