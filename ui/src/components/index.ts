/**
 * Mini Component Set for MAJK Plugin UIs
 *
 * A collection of reusable components that match the look and feel
 * of the main application's settings pages.
 *
 * Usage:
 * ```tsx
 * import { PageLayout, Section, Item, InfoBox, StatCard } from './components';
 * ```
 */

// Layout Components
export { PageLayout, type PageSection } from './PageLayout';

// Section Components
export { Section, SectionHeader, GradientSection, CardSection } from './Section';

// Item Components
export { Item, ItemRow } from './Item';

// Group Components
export { Group, GroupDivider } from './Group';

// Info Components
export { InfoBox, Tip } from './InfoBox';

// Stat Components
export {
  StatCard,
  StatCardWithProgress,
  GradientStatCard,
  QuickActionCard
} from './StatCard';

// Data Components
export {
  DataTable,
  StatusBadge,
  ValueWithIcon,
  type DataTableColumn,
  type DataTableProps
} from './DataTable';

// Modal Components
export { CreateActionModal } from './CreateActionModal';
export { ItemDetailsModal } from './ItemDetailsModal';

// View Components (core - no heavy dependencies)
export { AIChat } from './AIChat';

// NOTE: Additional view components are in _showcase/ directory:
// - MapsView (requires: leaflet, react-leaflet)
// - VisualizationsView (requires: vega, vega-lite, react-vega)
// - CalendarView, SchedulingView, ReportsView (no extra deps)
// See _showcase/README.md for usage instructions.

// Primitive Components
export {
  IconButton,
  CopyButton,
  SearchInput,
  FilterTabs,
  RoleBadge,
  ChatAvatar,
  ChatInputBar,
  SectionCard,
  StatDisplay,
  EmptyState,
  ListItem,
  Toolbar,
  ToolbarDivider,
  ToolbarGroup,
  ToolbarButton,
  ToolbarDropdown,
  ToolbarSplitButton,
  ViewToggle,
  StatusIndicator,
  Breadcrumbs,
  CollapsibleButton,
  type IconButtonProps,
  type CopyButtonProps,
  type SearchInputProps,
  type FilterOption,
  type FilterTabsProps,
  type RoleBadgeProps,
  type ChatAvatarProps,
  type ChatInputBarProps,
  type SectionCardProps,
  type StatDisplayProps,
  type EmptyStateProps,
  type ListItemProps,
  type ToolbarProps,
  type ToolbarGroupProps,
  type ToolbarButtonProps,
  type DropdownOption,
  type ToolbarDropdownProps,
  type ToolbarSplitButtonProps,
  type ViewToggleOption,
  type ViewToggleProps,
  type StatusIndicatorProps,
  type BreadcrumbItem,
  type BreadcrumbsProps,
  type CollapsibleButtonProps,
  ContentPane,
  type ContentPaneProps
} from './primitives';

// Markdown Components
export {
  MarkdownContent,
  MarkdownLink,
  CodeBlock,
  type MarkdownContentProps,
  type MarkdownLinkProps,
  type CodeBlockProps
} from './MarkdownContent';

// Tool Call Components
export {
  ToolCallList,
  ToolCallItem,
  type ToolCall,
  type ToolCallListProps,
  type ToolCallItemProps
} from './ToolCallList';

// Chat Components
export {
  ChatMessage,
  ChatMessageList,
  type ChatMessageData,
  type ChatMessageProps,
  type ChatMessageListProps
} from './ChatMessage';

// Timeline Components
export {
  Timeline,
  TimelineItem,
  type TimelineEvent,
  type TimelineAction,
  type TimelineEventStatus,
  type TimelineProps,
  type TimelineItemProps
} from './Timeline';

// Tree View Components
export {
  TreeView,
  TreeItem,
  type TreeNode,
  type TreeViewProps,
  type TreeItemProps
} from './TreeView';

// Properties Panel Components
export {
  PropertiesPanel,
  PropertyGroup,
  EmptyPropertiesPanel,
  type PropertiesPanelProps,
  type PropertyGroupProps,
  type PropertyItem,
  type EmptyPropertiesPanelProps
} from './PropertiesPanel';
