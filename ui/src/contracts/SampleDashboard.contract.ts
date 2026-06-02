import { createContract } from '@majkapp/journey';

export const SampleDashboard = createContract({
  name: 'SampleDashboard',

  elements: {
    noItemsMessage: 'Empty state message shown when no items exist',
    actionButton: 'Button to open action form / toggle form visibility',
    refreshButton: 'Button to refresh items list',
    actionForm: 'Form container for creating new actions',
    actionNameInput: 'Input field for action name',
    actionValueInput: 'Input field for action value',
    submitActionButton: 'Button to submit the action',
    itemsList: 'Container for the list of items',
    itemNavItem: 'Individual item in the navigation pane',
    contentPane: 'Main content area',
    statsGrid: 'Statistics display showing totals',
  },

  actions: {
    openForm: 'Open the action creation form',
    submitAction: 'Submit the action form',
    refresh: 'Refresh the items list',
  },

  states: {
    empty: {
      description: 'Dashboard with no items - showing empty state',
      requiredElements: ['noItemsMessage', 'actionButton', 'refreshButton', 'contentPane'],
      forbiddenElements: ['actionForm', 'itemNavItem'],
      expectations: [
        'You\'ll see a message indicating no items exist yet',
        'The "New Action" button is visible to create your first item',
        'The dashboard displays a clean layout ready for your first action',
      ],
    },

    formOpen: {
      description: 'Action creation form is visible and ready for input',
      requiredElements: ['actionForm', 'actionNameInput', 'actionValueInput', 'submitActionButton', 'actionButton'],
      expectations: [
        'The action form appears in the main content area',
        'You\'ll see empty fields for action name and value',
        'The Submit button is ready to create your action once you fill in the details',
        'The "Cancel" button allows you to close the form',
      ],
    },

    populated: {
      description: 'Dashboard showing at least one item in the list',
      requiredElements: ['itemsList', 'itemNavItem', 'actionButton', 'refreshButton'],
      forbiddenElements: ['noItemsMessage'],
      expectations: [
        'Your newly created items appear in the left sidebar',
        'Each item displays its name, value, and status',
        'The "New Action" button remains available to add more items',
      ],
    },
  },

  useCases: {
    createAction: {
      narrative: 'How to Create a Sample Action',
      overview: 'This guide walks you through creating your first sample action. Actions demonstrate how to interact with the plugin\'s functionality and create new items in your dashboard.',
      acceptanceCriteria: [
        'Empty state clearly shows no items exist',
        'User can open action creation form',
        'Form accepts name and value',
        'Created item appears in the list',
      ],
      dontCareAbout: [
        'Button text or icons (emoji vs text vs SVG)',
        'Form layout (modal vs inline vs page)',
        'List styling (cards vs rows)',
        'Colors, fonts, spacing',
        'Animation effects',
      ],
      priority: 'high',
    },

    browseItems: {
      narrative: 'Browsing and Refreshing Items',
      overview: 'Learn how to view your items and refresh the list. This guide shows you how to use the refresh button and navigate between empty and populated states.',
      acceptanceCriteria: [
        'Refresh button updates items list',
        'Stats display shows accurate counts',
        'Empty state appears when no items',
      ],
      dontCareAbout: [
        'Button styling or animations',
        'Icon choices (emoji vs SVG)',
        'Exact button placement or size',
        'Loading indicator styles',
      ],
      priority: 'medium',
    },
  },
});
