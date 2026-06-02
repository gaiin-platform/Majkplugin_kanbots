import { useEffect, useState, useMemo } from 'react';
import { PluginThemeProvider } from '@majkapp/plugin-theme';
import {
  Card,
  CardBody,
  Chip,
  Button,
  Skeleton,
  Progress
} from '@heroui/react';
import { useGetSampleItems, useDoSampleAction, useUiLog } from './generated/hooks';
import { useContract } from '@majkapp/journey';
import { SampleDashboard } from './contracts/SampleDashboard.contract';

import {
  PageLayout,
  PageSection,
  DataTable,
  StatusBadge,
  DataTableColumn,
  CreateActionModal,
  ItemDetailsModal,
  AIChat,
  IconButton,
  SectionCard,
  StatDisplay,
  EmptyState,
  ListItem,
  FilterTabs,
  FilterOption,
  Toolbar,
  ToolbarDivider,
  ToolbarGroup,
  ToolbarButton,
  ToolbarDropdown,
  ToolbarSplitButton,
  ViewToggle,
  StatusIndicator,
  Breadcrumbs,
  SearchInput,
  CollapsibleButton,
  ContentPane,
  Timeline,
  TimelineEvent,
  TreeView,
  TreeNode,
  PropertiesPanel,
  EmptyPropertiesPanel
} from './components';

// Showcase components - these require additional dependencies
// See _showcase/README.md for usage instructions
import {
  MapsView,
  SchedulingView,
  CalendarView,
  VisualizationsView,
  ReportsView
} from './_showcase';

import {
  LayoutDashboard,
  ClipboardList,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Zap,
  BarChart3,
  CheckCircle2,
  PauseCircle,
  Eye,
  Edit,
  Download,
  Upload,
  Filter,
  SortAsc,
  Grid,
  List,
  Settings,
  Share2,
  Trash2,
  Copy,
  MoreHorizontal,
  Home,
  Activity,
  Play,
  Clock,
  Info,
  Database,
  Calendar,
  Tag,
  Hash,
  Folder,
  FileCode,
  FilePlus,
  MapPin,
  CalendarClock,
  PieChart,
  FolderOpen,
  File
} from 'lucide-react';

import { Input } from '@heroui/react';

type StatusFilter = 'all' | 'active' | 'inactive';

interface SampleItem {
  id: string;
  name: string;
  value: number;
  status: string;
  createdAt?: string;
}

function App() {
  const c = useContract(SampleDashboard);

  const { data: items, loading: itemsLoading, refetch } = useGetSampleItems({});
  const { mutate: doAction, loading: actionLoading } = useDoSampleAction();
  const { mutate: uiLog } = useUiLog();

  const [activeSection, setActiveSection] = useState('dashboard');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SampleItem | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [detailsModalMode, setDetailsModalMode] = useState<'view' | 'edit'>('view');

  useEffect(() => {
    uiLog({
      level: 'info',
      component: 'App',
      message: 'Sample Plugin UI mounted'
    });
  }, [uiLog]);

  const handleCreateAction = async (data: { name: string; value: number }) => {
    uiLog({
      level: 'info',
      component: 'App',
      message: 'User submitted action',
      data
    });

    try {
      await doAction({
        name: data.name,
        value: data.value
      });

      refetch();

      uiLog({
        level: 'info',
        component: 'App',
        message: 'Action completed successfully'
      });
    } catch (error) {
      uiLog({
        level: 'error',
        component: 'App',
        message: 'Action failed',
        data: { error: error instanceof Error ? error.message : String(error) }
      });
      throw error;
    }
  };

  const totalValue = items?.reduce((sum, item) => sum + item.value, 0) || 0;
  const activeItems = items?.filter(item => item.status === 'active').length || 0;

  const [selectedListItem, setSelectedListItem] = useState<SampleItem | null>(null);

  const sections: PageSection[] = useMemo(() => [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-5 h-5" />,
      description: 'Overview and stats'
    },
    {
      id: 'items',
      label: 'Items',
      icon: <ClipboardList className="w-5 h-5" />,
      badge: items?.length || 0,
      description: 'View all items'
    },
    {
      id: 'maps',
      label: 'Maps',
      icon: <MapPin className="w-5 h-5" />,
      description: 'Location tracking'
    },
    {
      id: 'scheduling',
      label: 'Scheduling',
      icon: <CalendarClock className="w-5 h-5" />,
      badge: 7,
      description: 'Task scheduling'
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: <Calendar className="w-5 h-5" />,
      description: 'Events & meetings'
    },
    {
      id: 'visualizations',
      label: 'Charts',
      icon: <PieChart className="w-5 h-5" />,
      description: 'Data visualizations'
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: <Activity className="w-5 h-5" />,
      description: 'Recent events & tasks'
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: <FileText className="w-5 h-5" />,
      badge: 5,
      description: 'Knowledge documents'
    },
    {
      id: 'chat',
      label: 'AI Chat',
      icon: <MessageSquare className="w-5 h-5" />,
      description: 'Chat with AI assistant'
    }
  ], [items?.length]);

  const sidebarFooter = (collapsed: boolean) => (
    <CollapsibleButton
      icon={<Plus className="w-5 h-5" />}
      label="New Action"
      collapsed={collapsed}
      tooltip="New Action"
      color="primary"
      variant="flat"
      size="lg"
      className="shadow-sm hover:shadow-md"
      onPress={() => setIsCreateModalOpen(true)}
      {...c.elements.actionButton()}
    />
  );

  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('name');
  const [searchQuery, setSearchQuery] = useState('');

  const sortOptions = [
    { key: 'name', label: 'Name', icon: <SortAsc className="w-4 h-4" /> },
    { key: 'value', label: 'Value', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'date', label: 'Date', icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'status', label: 'Status', icon: <CheckCircle2 className="w-4 h-4" /> }
  ];

  const exportOptions = [
    { key: 'csv', label: 'Export as CSV', icon: <Download className="w-4 h-4" /> },
    { key: 'json', label: 'Export as JSON', icon: <Download className="w-4 h-4" /> },
    { key: 'pdf', label: 'Export as PDF', icon: <Download className="w-4 h-4" /> }
  ];

  const moreOptions = [
    { key: 'duplicate', label: 'Duplicate', icon: <Copy className="w-4 h-4" /> },
    { key: 'share', label: 'Share', icon: <Share2 className="w-4 h-4" /> },
    { key: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { key: 'delete', label: 'Delete All', icon: <Trash2 className="w-4 h-4" />, color: 'danger' as const }
  ];

  const breadcrumbItems = useMemo(() => {
    const items = [
      { key: 'home', label: 'Home', icon: <Home className="w-3 h-3" />, onClick: () => setActiveSection('dashboard') }
    ];

    const sectionLabels: Record<string, string> = {
      dashboard: 'Dashboard',
      items: 'Items',
      activity: 'Activity',
      reports: 'Reports',
      chat: 'AI Chat'
    };

    if (activeSection !== 'dashboard') {
      items.push({ key: activeSection, label: sectionLabels[activeSection] || activeSection, icon: undefined, onClick: undefined });
    }

    return items;
  }, [activeSection]);

  const contentHeader = (
    <Toolbar className="w-full justify-between">
      <div className="flex items-center gap-3">
        <Breadcrumbs items={breadcrumbItems} />
        <ToolbarDivider />
        <StatusIndicator status="online" />
      </div>

      <div className="flex items-center gap-2">
        <SearchInput
          placeholder="Search..."
          value={searchQuery}
          onValueChange={setSearchQuery}
          className="w-48"
        />

        <ToolbarDivider />

        <ToolbarGroup>
          <ToolbarButton icon={<Filter className="w-4 h-4" />} tooltip="Filter" />
          <ToolbarDropdown
            options={sortOptions}
            value={sortBy}
            onChange={setSortBy}
            icon={<SortAsc className="w-4 h-4" />}
            label="Sort"
          />
        </ToolbarGroup>

        <ViewToggle
          options={[
            { key: 'grid', icon: <Grid className="w-4 h-4" />, tooltip: 'Grid view' },
            { key: 'list', icon: <List className="w-4 h-4" />, tooltip: 'List view' }
          ]}
          value={viewMode}
          onChange={setViewMode}
        />

        <ToolbarDivider />

        <ToolbarSplitButton
          label="Export"
          icon={<Download className="w-4 h-4" />}
          onClick={() => console.log('Export default')}
          options={exportOptions}
          onOptionSelect={(key) => console.log('Export:', key)}
        />

        <ToolbarDropdown
          options={moreOptions}
          icon={<MoreHorizontal className="w-4 h-4" />}
          placeholder=""
          buttonProps={{ isIconOnly: true }}
        />
      </div>
    </Toolbar>
  );

  const mockTimelineEvents: TimelineEvent[] = useMemo(() => [
    {
      id: '1',
      title: 'Task Completed: Data Import',
      description: 'Successfully imported 1,234 records from CSV',
      timestamp: new Date(Date.now() - 1000 * 60 * 5),
      status: 'success',
      icon: <Database className="w-4 h-4" />,
      metadata: { 'Records': 1234, 'Duration': '2.3s' },
      actions: [
        { id: 'a1', name: 'Parse CSV file', status: 'success', duration: 450 },
        { id: 'a2', name: 'Validate schema', status: 'success', duration: 120 },
        { id: 'a3', name: 'Insert records', status: 'success', duration: 1730 }
      ]
    },
    {
      id: '2',
      title: 'Analysis Running: Q4 Report',
      description: 'Generating quarterly performance analysis',
      timestamp: new Date(Date.now() - 1000 * 60 * 15),
      status: 'running',
      icon: <BarChart3 className="w-4 h-4" />,
      actions: [
        { id: 'b1', name: 'Fetch data', status: 'success', duration: 340 },
        { id: 'b2', name: 'Calculate metrics', status: 'running', duration: undefined },
        { id: 'b3', name: 'Generate charts', status: 'pending', duration: undefined }
      ]
    },
    {
      id: '3',
      title: 'Warning: API Rate Limit',
      description: 'Approaching daily rate limit (85%)',
      timestamp: new Date(Date.now() - 1000 * 60 * 30),
      status: 'warning',
      metadata: { 'Used': '8,500', 'Limit': '10,000' }
    },
    {
      id: '4',
      title: 'Failed: Backup Process',
      description: 'Insufficient storage space',
      timestamp: new Date(Date.now() - 1000 * 60 * 60),
      status: 'error',
      actions: [
        { id: 'c1', name: 'Create snapshot', status: 'success', duration: 2340 },
        { id: 'c2', name: 'Compress data', status: 'success', duration: 5670 },
        { id: 'c3', name: 'Upload to S3', status: 'error', duration: 890 }
      ]
    },
    {
      id: '5',
      title: 'Scheduled: Weekly Sync',
      description: 'Will run at 2:00 AM UTC',
      timestamp: new Date(Date.now() - 1000 * 60 * 120),
      status: 'pending',
      icon: <Clock className="w-4 h-4" />
    }
  ], []);

  const mockTreeNodes: TreeNode[] = useMemo(() => [
    {
      id: 'research',
      label: 'Research',
      icon: <Folder className="w-4 h-4" />,
      children: [
        { id: 'r1', label: 'AI Safety Analysis', icon: <FileText className="w-4 h-4" />, badge: 3 },
        { id: 'r2', label: 'Market Research', icon: <FileText className="w-4 h-4" /> },
        {
          id: 'tech',
          label: 'Technical Docs',
          children: [
            { id: 't1', label: 'API Reference', icon: <FileCode className="w-4 h-4" /> },
            { id: 't2', label: 'Architecture', icon: <FileCode className="w-4 h-4" /> }
          ]
        }
      ]
    },
    {
      id: 'decisions',
      label: 'Decisions',
      icon: <Folder className="w-4 h-4" />,
      badge: 2,
      children: [
        { id: 'd1', label: 'Auth Strategy', icon: <FileText className="w-4 h-4" /> },
        { id: 'd2', label: 'Database Choice', icon: <FileText className="w-4 h-4" /> }
      ]
    },
    {
      id: 'drafts',
      label: 'Drafts',
      icon: <Folder className="w-4 h-4" />,
      children: [
        { id: 'dr1', label: 'New Feature Spec', icon: <FilePlus className="w-4 h-4" /> }
      ]
    }
  ], []);

  const [selectedTreeNode, setSelectedTreeNode] = useState<string | undefined>();

  const renderItemRightPanel = () => {
    if (!selectedListItem) {
      return (
        <EmptyPropertiesPanel
          icon={<Info className="w-6 h-6 text-default-400" />}
          title="No item selected"
          description="Select an item from the list to view details"
        />
      );
    }

    return (
      <PropertiesPanel
        title={selectedListItem.name}
        subtitle={`ID: ${selectedListItem.id}`}
        icon={<ClipboardList className="w-5 h-5" />}
        status={
          <Chip
            size="sm"
            color={selectedListItem.status === 'active' ? 'success' : 'default'}
            variant="flat"
          >
            {selectedListItem.status}
          </Chip>
        }
        groups={[
          {
            title: 'Details',
            properties: [
              { label: 'Name', value: selectedListItem.name, copyable: true },
              { label: 'Value', value: `$${selectedListItem.value.toLocaleString()}` },
              { label: 'Status', value: selectedListItem.status },
              { label: 'ID', value: selectedListItem.id, copyable: true }
            ]
          },
          {
            title: 'Metadata',
            properties: [
              { label: 'Created', value: selectedListItem.createdAt || 'Unknown' },
              { label: 'Last Modified', value: 'Just now' },
              { label: 'Version', value: '1.0' }
            ]
          }
        ]}
        actions={[
          { label: 'Edit Item', icon: <Edit className="w-4 h-4" />, onClick: () => {
            setSelectedItem(selectedListItem);
            setDetailsModalMode('edit');
            setIsDetailsModalOpen(true);
          }},
          { label: 'Duplicate', icon: <Copy className="w-4 h-4" />, onClick: () => {} },
          { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, color: 'danger', onClick: () => {} }
        ]}
      />
    );
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <ContentPane>
            <DashboardContent
              items={items}
              itemsLoading={itemsLoading}
              totalValue={totalValue}
              activeItems={activeItems}
              onRefresh={refetch}
              onNavigate={setActiveSection}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
              contract={c}
            />
          </ContentPane>
        );
      case 'items':
        return (
          <ContentPane>
            <ItemsContent
              items={items}
              itemsLoading={itemsLoading}
              onRefresh={refetch}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
              onViewItem={(item) => {
                setSelectedItem(item);
                setDetailsModalMode('view');
                setIsDetailsModalOpen(true);
              }}
              onEditItem={(item) => {
                setSelectedItem(item);
                setDetailsModalMode('edit');
                setIsDetailsModalOpen(true);
              }}
              onSelectItem={setSelectedListItem}
              selectedItemId={selectedListItem?.id}
              contract={c}
            />
          </ContentPane>
        );
      case 'maps':
        return (
          <ContentPane>
            <MapsView />
          </ContentPane>
        );
      case 'scheduling':
        return (
          <ContentPane>
            <SchedulingView />
          </ContentPane>
        );
      case 'calendar':
        return (
          <ContentPane>
            <CalendarView />
          </ContentPane>
        );
      case 'visualizations':
        return (
          <ContentPane>
            <VisualizationsView />
          </ContentPane>
        );
      case 'activity':
        return (
          <ContentPane>
            <ActivityContent events={mockTimelineEvents} />
          </ContentPane>
        );
      case 'reports':
        return (
          <ContentPane>
            <ReportsView onCreateReport={() => setIsCreateModalOpen(true)} />
          </ContentPane>
        );
      case 'chat':
        return <AIChat className="flex-1" />;
      default:
        return null;
    }
  };

  const getRightPanel = () => {
    if (activeSection === 'items') {
      return renderItemRightPanel();
    }
    if (activeSection === 'reports') {
      return (
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-default-700">Document Tree</h4>
          <TreeView
            nodes={mockTreeNodes}
            selectedId={selectedTreeNode}
            onSelect={(node) => setSelectedTreeNode(node.id)}
            defaultExpandedIds={['research', 'decisions']}
          />
        </div>
      );
    }
    return undefined;
  };

  const getRightPanelTitle = () => {
    if (activeSection === 'items') return 'Item Details';
    if (activeSection === 'reports') return 'Navigation';
    return undefined;
  };

  const rightPanel = getRightPanel();
  const rightPanelTitle = getRightPanelTitle();

  return (
    <PluginThemeProvider>
      <PageLayout
        sections={sections}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        title="Sample Plugin"
        subtitle="Manage your sample items and actions"
        sidebarFooter={sidebarFooter}
        contentHeader={contentHeader}
        rightPanel={rightPanel}
        rightPanelTitle={rightPanelTitle}
        rightCollapsed={!rightPanel ? true : undefined}
      >
        <div className="flex flex-col flex-1 min-h-0" {...c.elements.contentPane()}>
          {renderContent()}
        </div>
      </PageLayout>

      <CreateActionModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateAction}
        isLoading={actionLoading}
      />

      <ItemDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedItem(null);
        }}
        item={selectedItem}
        mode={detailsModalMode}
        onSave={async (updatedItem) => {
          uiLog({
            level: 'info',
            component: 'App',
            message: 'Item updated',
            data: updatedItem
          });
          refetch();
        }}
      />
    </PluginThemeProvider>
  );
}

interface DashboardContentProps {
  items: SampleItem[] | undefined;
  itemsLoading: boolean;
  totalValue: number;
  activeItems: number;
  onRefresh: () => void;
  onNavigate: (section: string) => void;
  onOpenCreateModal: () => void;
  contract: any;
}

function DashboardContent({
  items,
  itemsLoading,
  totalValue,
  activeItems,
  onRefresh,
  onNavigate,
  onOpenCreateModal,
  contract: c
}: DashboardContentProps) {
  // =========================================================================
  // FILE/DIRECTORY PICKER DEMO
  // =========================================================================
  // This demonstrates how to use the mcpDomAgent file picker APIs
  // which work in cross-origin iframes (unlike native File System Access APIs)

  const [selectedDirectory, setSelectedDirectory] = useState('');
  const [selectedFile, setSelectedFile] = useState('');
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [pickerStatus, setPickerStatus] = useState<string>('');

  /**
   * Handle directory selection using the mcpDomAgent bridge
   * This works even in cross-origin iframes because it delegates
   * the picker to the parent window via postMessage
   */
  const handleBrowseDirectory = async () => {
    setPickerError(null);
    setPickerStatus('Opening directory picker...');

    try {
      // Get the directory picker (injected by MAJK platform via mcp-dom-agent.js)
      const directoryPicker = (window as any).mcpDomAgent?.showDirectoryPicker
                           || (window as any).showDirectoryPicker;

      console.log('[FilePickerDemo] Directory picker available:', !!directoryPicker);
      console.log('[FilePickerDemo] window.mcpDomAgent:', (window as any).mcpDomAgent);

      if (!directoryPicker) {
        setPickerError('Directory picker not available. Make sure mcp-dom-agent.js is loaded.');
        setPickerStatus('');
        return;
      }

      setPickerStatus('Waiting for selection...');
      const dirHandle = await directoryPicker();
      console.log('[FilePickerDemo] Directory picker result:', dirHandle);

      if (dirHandle) {
        // Get the full path - may need to prompt user for absolute path
        let fullPath = dirHandle.path || dirHandle.name;
        console.log('[FilePickerDemo] Selected path:', fullPath);

        // If we don't have an absolute path, ask the user
        if (!fullPath || !fullPath.startsWith('/')) {
          fullPath = prompt(
            `Selected: ${dirHandle.name || 'directory'}\n\nPlease enter the full absolute path to this directory:`,
            fullPath || ''
          );
        }

        if (fullPath) {
          setSelectedDirectory(fullPath);
          setPickerStatus(`✓ Selected: ${fullPath}`);
        } else {
          setPickerStatus('Selection cancelled');
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        setPickerStatus('Selection cancelled');
      } else {
        console.error('[FilePickerDemo] Directory picker error:', error);
        setPickerError(`Error: ${error.message}`);
        setPickerStatus('');
      }
    }
  };

  /**
   * Handle file selection using the mcpDomAgent bridge
   */
  const handleBrowseFile = async () => {
    setPickerError(null);
    setPickerStatus('Opening file picker...');

    try {
      // Get the file picker (injected by MAJK platform via mcp-dom-agent.js)
      const filePicker = (window as any).mcpDomAgent?.showOpenFilePicker
                      || (window as any).showOpenFilePicker;

      console.log('[FilePickerDemo] File picker available:', !!filePicker);

      if (!filePicker) {
        setPickerError('File picker not available. Make sure mcp-dom-agent.js is loaded.');
        setPickerStatus('');
        return;
      }

      setPickerStatus('Waiting for selection...');
      const fileHandles = await filePicker({
        multiple: false,
        types: [
          {
            description: 'All Files',
            accept: { '*/*': [] }
          }
        ]
      });
      console.log('[FilePickerDemo] File picker result:', fileHandles);

      if (fileHandles && fileHandles.length > 0) {
        const fileHandle = fileHandles[0];
        let fullPath = fileHandle.path || fileHandle.name;
        console.log('[FilePickerDemo] Selected file:', fullPath);

        // If we don't have an absolute path, ask the user
        if (!fullPath || !fullPath.startsWith('/')) {
          fullPath = prompt(
            `Selected: ${fileHandle.name || 'file'}\n\nPlease enter the full absolute path to this file:`,
            fullPath || ''
          );
        }

        if (fullPath) {
          setSelectedFile(fullPath);
          setPickerStatus(`✓ Selected: ${fullPath}`);
        } else {
          setPickerStatus('Selection cancelled');
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        setPickerStatus('Selection cancelled');
      } else {
        console.error('[FilePickerDemo] File picker error:', error);
        setPickerError(`Error: ${error.message}`);
        setPickerStatus('');
      }
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" {...c.elements.statsGrid()}>
        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <StatDisplay
              value={items?.length || 0}
              label="Total Items"
              icon={<ClipboardList className="w-5 h-5 text-primary" />}
              iconBg="bg-primary/10"
              loading={itemsLoading}
              data-majk-id="totalItemsCount"
            />
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <StatDisplay
              value={activeItems}
              label="Active"
              icon={<CheckCircle2 className="w-5 h-5 text-success" />}
              iconBg="bg-success/10"
              valueColor="text-success"
              loading={itemsLoading}
            />
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <StatDisplay
              value={(items?.length || 0) - activeItems}
              label="Inactive"
              icon={<PauseCircle className="w-5 h-5 text-warning" />}
              iconBg="bg-warning/10"
              valueColor="text-warning"
              loading={itemsLoading}
            />
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <StatDisplay
              value={totalValue}
              label="Total Value"
              icon={<BarChart3 className="w-5 h-5 text-secondary" />}
              iconBg="bg-secondary/10"
              valueColor="text-secondary"
              loading={itemsLoading}
              data-majk-id="totalValue"
            />
          </CardBody>
        </Card>
      </div>

      <SectionCard
        title="Recent Items"
        description="Your latest created items"
        icon={<RefreshCw className="w-5 h-5 text-default-600" />}
        actions={
          <>
            <IconButton
              icon={<RefreshCw className="w-4 h-4" />}
              tooltip="Refresh items"
              size="sm"
              variant="flat"
              onPress={onRefresh}
              isLoading={itemsLoading}
              {...c.elements.refreshButton()}
            />
            <Button size="sm" variant="flat" color="primary" onPress={() => onNavigate('items')}>
              View All
            </Button>
          </>
        }
        {...c.elements.itemsList()}
        data-majk-state={itemsLoading ? 'loading' : items?.length ? 'populated' : 'empty'}
      >
        {itemsLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : items && items.length > 0 ? (
          <div className="space-y-1">
            {items.slice(0, 5).map((item) => (
              <ListItem
                key={item.id}
                statusIndicator={item.status === 'active' ? 'success' : 'default'}
                icon={
                  item.status === 'active' ? (
                    <CheckCircle2 className="w-4 h-4 text-success" />
                  ) : (
                    <PauseCircle className="w-4 h-4 text-default-400" />
                  )
                }
                iconBg={item.status === 'active' ? 'bg-success/10' : 'bg-default-100'}
                title={item.name}
                subtitle={`Value: ${item.value} pts • ID: ${item.id}`}
                badge={
                  <Chip size="sm" variant="flat" color={item.status === 'active' ? 'success' : 'default'}>
                    {item.status}
                  </Chip>
                }
                onClick={() => onNavigate('items')}
                {...c.elements.itemNavItem()}
              />
            ))}
            {items.length > 5 && (
              <div className="text-center py-2">
                <Button size="sm" variant="light" color="primary" onPress={() => onNavigate('items')}>
                  +{items.length - 5} more items
                </Button>
              </div>
            )}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList className="w-8 h-8 text-default-400" />}
            title="No items yet"
            description="Create your first action to get started"
            action={
              <Button
                color="primary"
                onPress={onOpenCreateModal}
                startContent={<Plus className="w-4 h-4" />}
              >
                Create First Action
              </Button>
            }
            {...c.elements.noItemsMessage()}
          />
        )}
      </SectionCard>

      <SectionCard
        title="Quick Actions"
        description="Common tasks at your fingertips"
        icon={<Zap className="w-5 h-5 text-primary" />}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="bordered"
            onPress={onOpenCreateModal}
            startContent={<Plus className="w-4 h-4" />}
            className="flex-1 min-w-[120px]"
          >
            New Item
          </Button>
          <Button
            variant="bordered"
            onPress={onRefresh}
            isLoading={itemsLoading}
            startContent={!itemsLoading && <RefreshCw className="w-4 h-4" />}
            className="flex-1 min-w-[120px]"
          >
            Refresh
          </Button>
          <Button
            variant="bordered"
            onPress={() => onNavigate('items')}
            startContent={<ClipboardList className="w-4 h-4" />}
            className="flex-1 min-w-[120px]"
          >
            View Table
          </Button>
        </div>
      </SectionCard>

      {/* FILE/DIRECTORY PICKER DEMO SECTION */}
      <SectionCard
        title="File/Directory Picker Demo"
        description="Test the mcpDomAgent file picker APIs"
        icon={<FolderOpen className="w-5 h-5 text-warning" />}
      >
        <div className="space-y-4">
          {/* Status/Error Display */}
          {pickerStatus && (
            <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800">
              <p className="text-sm text-primary-700 dark:text-primary-300">{pickerStatus}</p>
            </div>
          )}
          {pickerError && (
            <div className="p-3 rounded-lg bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800">
              <p className="text-sm text-danger-700 dark:text-danger-300">{pickerError}</p>
            </div>
          )}

          {/* Directory Picker */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-default-700">
              Directory Picker
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="/path/to/directory"
                value={selectedDirectory}
                onValueChange={setSelectedDirectory}
                className="flex-1"
                startContent={<Folder className="w-4 h-4 text-default-400" />}
              />
              <Button
                variant="flat"
                color="primary"
                onPress={handleBrowseDirectory}
                startContent={<FolderOpen className="w-4 h-4" />}
              >
                Browse
              </Button>
            </div>
            <p className="text-xs text-default-500">
              Click Browse to select a directory using the native file picker
            </p>
          </div>

          {/* File Picker */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-default-700">
              File Picker
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="/path/to/file.txt"
                value={selectedFile}
                onValueChange={setSelectedFile}
                className="flex-1"
                startContent={<File className="w-4 h-4 text-default-400" />}
              />
              <Button
                variant="flat"
                color="secondary"
                onPress={handleBrowseFile}
                startContent={<FileText className="w-4 h-4" />}
              >
                Browse
              </Button>
            </div>
            <p className="text-xs text-default-500">
              Click Browse to select a file using the native file picker
            </p>
          </div>

          {/* API Status Check */}
          <div className="pt-3 border-t border-default-200">
            <div className="flex items-center gap-2 text-xs text-default-500">
              <span>mcpDomAgent API Status:</span>
              <Chip
                size="sm"
                variant="flat"
                color={(window as any).mcpDomAgent ? 'success' : 'danger'}
              >
                {(window as any).mcpDomAgent ? '✓ Available' : '✗ Not Loaded'}
              </Chip>
            </div>
            <p className="text-xs text-default-400 mt-1">
              The mcpDomAgent provides file picker bridges that work in cross-origin iframes.
              See <code className="text-primary">mcp-dom-agent.js</code> in the public folder.
            </p>
          </div>
        </div>
      </SectionCard>

      {items && items.length > 0 && (
        <SectionCard
          title="Progress Overview"
          description="Completion status of your items"
          icon={<BarChart3 className="w-5 h-5 text-success" />}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-default-700">Active Items</span>
              <span className="text-sm font-bold text-success">{activeItems} / {items.length}</span>
            </div>
            <Progress
              value={items.length ? (activeItems / items.length) * 100 : 0}
              color="success"
              size="md"
              className="w-full"
            />
            <div className="text-xs text-default-500 text-center">
              {items.length ? Math.round((activeItems / items.length) * 100) : 0}% of items are active
            </div>
          </div>
        </SectionCard>
      )}
    </>
  );
}

interface ItemsContentProps {
  items: SampleItem[] | undefined;
  itemsLoading: boolean;
  onRefresh: () => void;
  onOpenCreateModal: () => void;
  onViewItem: (item: SampleItem) => void;
  onEditItem: (item: SampleItem) => void;
  onSelectItem?: (item: SampleItem) => void;
  selectedItemId?: string;
  contract: any;
}

function ItemsContent({
  items,
  itemsLoading,
  onRefresh,
  onOpenCreateModal,
  onViewItem,
  onEditItem,
  onSelectItem,
  selectedItemId,
  contract: c
}: ItemsContentProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredItems = useMemo(() => {
    if (!items) return [];
    if (statusFilter === 'all') return items;
    if (statusFilter === 'active') return items.filter(i => i.status === 'active');
    return items.filter(i => i.status !== 'active');
  }, [items, statusFilter]);

  const filterOptions: FilterOption<StatusFilter>[] = useMemo(() => [
    {
      key: 'all',
      label: 'All',
      icon: <ClipboardList className="w-4 h-4" />,
      count: items?.length || 0
    },
    {
      key: 'active',
      label: 'Active',
      icon: <div className="w-2 h-2 rounded-full bg-success" />,
      count: items?.filter(i => i.status === 'active').length || 0,
      color: 'success'
    },
    {
      key: 'inactive',
      label: 'Inactive',
      icon: <div className="w-2 h-2 rounded-full bg-default-300" />,
      count: items?.filter(i => i.status !== 'active').length || 0
    }
  ], [items]);

  const columns: DataTableColumn<SampleItem>[] = useMemo(() => [
    {
      key: 'name',
      label: 'Name',
      render: (value, row) => (
        <ListItem
          statusIndicator={row.status === 'active' ? 'success' : 'default'}
          icon={
            row.status === 'active' ? (
              <CheckCircle2 className="w-4 h-4 text-success" />
            ) : (
              <PauseCircle className="w-4 h-4 text-default-400" />
            )
          }
          iconBg={row.status === 'active' ? 'bg-success/10' : 'bg-default-100'}
          title={<span className="font-medium text-default-900">{value}</span>}
          subtitle={`ID: ${row.id}`}
          showChevron={false}
          className="p-0"
        />
      )
    },
    {
      key: 'value',
      label: 'Value',
      align: 'end',
      render: (value) => (
        <div className="flex items-center justify-end gap-2">
          <span className="text-lg font-semibold text-primary">{value}</span>
          <span className="text-xs text-default-400">pts</span>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (value) => <StatusBadge status={value} />
    },
    {
      key: 'id',
      label: 'Actions',
      sortable: false,
      align: 'center',
      width: '100px',
      render: (_value, row) => (
        <div className="flex items-center justify-center gap-1">
          <IconButton
            icon={<Eye className="w-4 h-4" />}
            tooltip="View details"
            size="sm"
            variant="light"
            color="primary"
            onPress={() => onViewItem(row)}
          />
          <IconButton
            icon={<Edit className="w-4 h-4" />}
            tooltip="Edit"
            size="sm"
            variant="light"
            color="secondary"
            onPress={() => onEditItem(row)}
          />
        </div>
      )
    }
  ], [onViewItem, onEditItem]);

  return (
    <>
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-default-100">
                <ClipboardList className="w-5 h-5 text-default-600" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">All Items</h3>
                <p className="text-xs text-default-500">
                  {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
                  {statusFilter !== 'all' && ` (${statusFilter})`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                color="primary"
                onPress={onOpenCreateModal}
                startContent={<Plus className="w-4 h-4" />}
              >
                New
              </Button>
              <IconButton
                icon={<RefreshCw className="w-4 h-4" />}
                size="sm"
                variant="flat"
                color="default"
                onPress={onRefresh}
                isLoading={itemsLoading}
                {...c.elements.refreshButton()}
              />
            </div>
          </div>

          <div className="px-4 py-2 border-b border-default-200">
            <FilterTabs<StatusFilter>
              options={filterOptions}
              value={statusFilter}
              onChange={setStatusFilter}
            />
          </div>

          <div
            className="p-4"
            {...c.elements.itemsList()}
            data-majk-state={itemsLoading ? 'loading' : filteredItems.length ? 'populated' : 'empty'}
          >
            <DataTable
              columns={columns}
              data={filteredItems}
              loading={itemsLoading}
              getRowKey={(row) => row.id}
              searchable={true}
              searchPlaceholder="Search items by name, value, or status..."
              exportable={true}
              exportFilename="sample_items"
              paginated={true}
              rowsPerPage={10}
              selectionMode="single"
              selectedKeys={selectedItemId ? new Set([selectedItemId]) : new Set()}
              onRowClick={(row) => onSelectItem?.(row)}
              emptyMessage="No items found"
              emptyContent={
                <EmptyState
                  icon={<ClipboardList className="w-8 h-8 text-default-400" />}
                  title={statusFilter === 'all' ? 'No items yet' : `No ${statusFilter} items`}
                  description={
                    statusFilter === 'all'
                      ? 'Create your first action to see it here.'
                      : 'Try selecting a different filter to see items.'
                  }
                  action={
                    statusFilter === 'all' ? (
                      <Button
                        color="primary"
                        onPress={onOpenCreateModal}
                        startContent={<Plus className="w-4 h-4" />}
                      >
                        Create First Action
                      </Button>
                    ) : undefined
                  }
                  {...c.elements.noItemsMessage()}
                />
              }
            />
          </div>
        </CardBody>
      </Card>

      {items && items.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4" {...c.elements.statsGrid()}>
          <Card className="shadow-sm border border-default-200">
            <CardBody className="p-4 text-center">
              <div className="text-2xl font-bold text-primary">{items.length}</div>
              <div className="text-xs font-medium text-default-600">Total Items</div>
            </CardBody>
          </Card>
          <Card className="shadow-sm border border-default-200">
            <CardBody className="p-4 text-center">
              <div className="text-2xl font-bold text-success">{items.filter(i => i.status === 'active').length}</div>
              <div className="text-xs font-medium text-default-600">Active</div>
            </CardBody>
          </Card>
          <Card className="shadow-sm border border-default-200">
            <CardBody className="p-4 text-center">
              <div className="text-2xl font-bold text-warning">{items.filter(i => i.status !== 'active').length}</div>
              <div className="text-xs font-medium text-default-600">Inactive</div>
            </CardBody>
          </Card>
          <Card className="shadow-sm border border-default-200">
            <CardBody className="p-4 text-center">
              <div className="text-2xl font-bold text-secondary">{items.reduce((sum, i) => sum + i.value, 0)}</div>
              <div className="text-xs font-medium text-default-600">Total Value</div>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}

interface ActivityContentProps {
  events: TimelineEvent[];
}

function ActivityContent({ events }: ActivityContentProps) {
  return (
    <>
      <SectionCard
        title="Recent Activity"
        description="Events and task history"
        icon={<Activity className="w-5 h-5 text-default-600" />}
      >
        <Timeline
          events={events}
          onActionClick={(action, event) => {
            console.log('Action clicked:', action, 'in event:', event);
          }}
        />
      </SectionCard>
    </>
  );
}

export default App;
