/**
 * ReportsView - Document browser with tree navigation
 *
 * @showcase This component is in _showcase/ for reference.
 * @requires (no additional dependencies - uses HeroUI only)
 * @usage Copy to components/, import in App.tsx
 *
 * Features:
 * - Tree-based navigation with expand/collapse
 * - Rich list items with icons and status indicators
 * - View selector dropdown (All, Tree, Recent, Favorites)
 * - Action toolbar with refresh, download, mark all read
 * - Based on ReportsSidePanel design patterns
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Card,
  CardBody,
  Button,
  Chip,
  Tooltip,
  ScrollShadow,
  Skeleton
} from '@heroui/react';
import {
  FileText,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Download,
  CheckCheck,
  ShieldCheck,
  ShieldOff,
  Circle,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Clock,
  Eye
} from 'lucide-react';

// Sample report data structure
interface ReportNode {
  id: string;
  name: string;
  path: string;
  type: 'folder' | 'report';
  children?: ReportNode[];
  // Report-specific fields
  title?: string;
  preview?: string;
  hasWitness?: boolean;
  isRead?: boolean;
  updatedAt?: string;
  status?: 'valid' | 'invalid' | 'draft';
}

// Sample data - in a real app this would come from an API
const SAMPLE_REPORTS: ReportNode[] = [
  {
    id: '1',
    name: 'Research',
    path: '/research',
    type: 'folder',
    children: [
      {
        id: '1-1',
        name: 'AI Safety',
        path: '/research/ai-safety',
        type: 'folder',
        children: [
          {
            id: '1-1-1',
            name: 'Alignment Overview',
            path: '/research/ai-safety/alignment.md',
            type: 'report',
            title: 'AI Alignment Overview',
            preview: 'A comprehensive overview of AI alignment research...',
            hasWitness: true,
            isRead: true,
            updatedAt: '2024-01-15T10:30:00Z',
            status: 'valid'
          },
          {
            id: '1-1-2',
            name: 'Interpretability',
            path: '/research/ai-safety/interpretability.md',
            type: 'report',
            title: 'Neural Network Interpretability',
            preview: 'Methods for understanding neural network decisions...',
            hasWitness: false,
            isRead: false,
            updatedAt: '2024-01-14T15:20:00Z',
            status: 'draft'
          }
        ]
      },
      {
        id: '1-2',
        name: 'Market Analysis',
        path: '/research/market-analysis',
        type: 'folder',
        children: [
          {
            id: '1-2-1',
            name: 'Q4 Report',
            path: '/research/market-analysis/q4-report.md',
            type: 'report',
            title: 'Q4 2024 Market Analysis',
            preview: 'Quarterly analysis of market trends and performance...',
            hasWitness: true,
            isRead: true,
            updatedAt: '2024-01-10T09:00:00Z',
            status: 'valid'
          }
        ]
      }
    ]
  },
  {
    id: '2',
    name: 'Decisions',
    path: '/decisions',
    type: 'folder',
    children: [
      {
        id: '2-1',
        name: 'Architecture',
        path: '/decisions/architecture.md',
        type: 'report',
        title: 'System Architecture Decision',
        preview: 'Key decisions about system architecture...',
        hasWitness: true,
        isRead: false,
        updatedAt: '2024-01-12T14:45:00Z',
        status: 'invalid'
      }
    ]
  },
  {
    id: '3',
    name: 'Notes',
    path: '/notes',
    type: 'folder',
    children: [
      {
        id: '3-1',
        name: 'Meeting Notes',
        path: '/notes/meeting-notes.md',
        type: 'report',
        title: 'Team Meeting Notes',
        preview: 'Notes from weekly team meetings...',
        hasWitness: false,
        isRead: true,
        updatedAt: '2024-01-16T11:00:00Z',
        status: 'draft'
      }
    ]
  }
];

// Count reports in a node
function countReports(node: ReportNode): number {
  if (node.type === 'report') return 1;
  return (node.children || []).reduce((sum, child) => sum + countReports(child), 0);
}

// Count unread reports in a node
function countUnread(node: ReportNode): number {
  if (node.type === 'report') return node.isRead ? 0 : 1;
  return (node.children || []).reduce((sum, child) => sum + countUnread(child), 0);
}

interface ReportTreeNodeProps {
  node: ReportNode;
  depth: number;
  expandedPaths: Set<string>;
  onToggle: (path: string) => void;
  onSelect: (node: ReportNode) => void;
  selectedPath?: string;
}

const ReportTreeNode: React.FC<ReportTreeNodeProps> = ({
  node,
  depth,
  expandedPaths,
  onToggle,
  onSelect,
  selectedPath
}) => {
  const isExpanded = expandedPaths.has(node.path);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedPath === node.path;

  if (node.type === 'report') {
    const isUnread = !node.isRead;

    return (
      <button
        onClick={() => onSelect(node)}
        className={`
          flex items-start gap-2 w-full p-2 rounded-lg text-left group
          transition-all duration-200
          ${isSelected
            ? 'bg-primary/10 dark:bg-primary/20'
            : 'hover:bg-default-100 dark:hover:bg-default-100/10'
          }
          ${isUnread ? 'bg-primary/5' : ''}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {/* Unread indicator */}
        {isUnread ? (
          <Circle className="w-2 h-2 text-primary fill-primary mt-1.5 flex-shrink-0" />
        ) : (
          <div className="w-2 flex-shrink-0" />
        )}

        {/* File icon */}
        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
          isSelected ? 'text-primary' : isUnread ? 'text-primary' : 'text-default-500'
        }`} />

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className={`text-sm truncate ${
            isSelected ? 'text-primary font-semibold' :
            isUnread ? 'font-semibold text-default-900' : 'font-medium text-default-900'
          }`}>
            {node.title || node.name}
          </div>
          {node.preview && (
            <div className="text-xs text-default-500 truncate">
              {node.preview}
            </div>
          )}
          <div className="flex items-center gap-2 mt-1">
            {node.hasWitness ? (
              <Tooltip content={node.status === 'valid' ? 'Witness valid' : node.status === 'invalid' ? 'Witness stale' : 'Has witness'}>
                <ShieldCheck className={`w-3 h-3 ${
                  node.status === 'valid' ? 'text-success' :
                  node.status === 'invalid' ? 'text-warning' : 'text-default-400'
                }`} />
              </Tooltip>
            ) : (
              <Tooltip content="No witness">
                <ShieldOff className="w-3 h-3 text-default-300" />
              </Tooltip>
            )}
            <span className="text-xs text-default-400">
              {node.updatedAt && new Date(node.updatedAt).toLocaleDateString()}
            </span>
            {node.status === 'draft' && (
              <Chip size="sm" variant="flat" className="h-4 px-1 text-[10px]">
                Draft
              </Chip>
            )}
          </div>
        </div>

        {/* Hover action */}
        <ChevronRight className={`w-4 h-4 flex-shrink-0 transition-opacity ${
          isSelected ? 'text-primary opacity-100' : 'text-default-400 opacity-0 group-hover:opacity-100'
        }`} />
      </button>
    );
  }

  // Folder node
  const reportCount = countReports(node);
  const unreadCount = countUnread(node);

  return (
    <div>
      <button
        onClick={() => onToggle(node.path)}
        className={`
          flex items-center gap-2 w-full p-2 rounded-lg text-left
          hover:bg-default-100 dark:hover:bg-default-100/10
          transition-all duration-200
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {/* Expand/collapse icon */}
        {hasChildren ? (
          isExpanded ? (
            <ChevronDown className="w-4 h-4 text-default-500 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-default-500 flex-shrink-0" />
          )
        ) : (
          <div className="w-4 flex-shrink-0" />
        )}

        {/* Folder icon */}
        <FolderOpen className="w-4 h-4 text-primary flex-shrink-0" />

        {/* Name */}
        <span className="text-sm font-medium text-default-900 truncate flex-1">
          {node.name}
        </span>

        {/* Badges */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {unreadCount > 0 && (
            <Chip size="sm" color="primary" variant="flat" className="h-5 min-w-5 px-1.5">
              {unreadCount}
            </Chip>
          )}
          <Chip size="sm" variant="flat" className="h-5 min-w-5 px-1.5">
            {reportCount}
          </Chip>
        </div>
      </button>

      {/* Children */}
      {isExpanded && hasChildren && (
        <div className="mt-0.5">
          {node.children!.map(child => (
            <ReportTreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expandedPaths={expandedPaths}
              onToggle={onToggle}
              onSelect={onSelect}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface ReportsViewProps {
  onCreateReport?: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  onCreateReport
}) => {
  const [loading, setLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportNode | null>(null);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => {
    // Start with top-level folders expanded
    const initial = new Set<string>();
    SAMPLE_REPORTS.forEach(node => initial.add(node.path));
    return initial;
  });

  const togglePath = useCallback((path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const handleSelectReport = useCallback((node: ReportNode) => {
    setSelectedReport(node);
  }, []);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    // Simulate API call
    setTimeout(() => setLoading(false), 1000);
  }, []);

  const totalReports = useMemo(() => {
    return SAMPLE_REPORTS.reduce((sum, node) => sum + countReports(node), 0);
  }, []);

  const totalUnread = useMemo(() => {
    return SAMPLE_REPORTS.reduce((sum, node) => sum + countUnread(node), 0);
  }, []);

  return (
    <>
      {/* Main Content Card */}
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          {/* Header */}
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">Reports</h3>
                <p className="text-xs text-default-500">
                  {totalReports} reports • {totalUnread} unread
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1">
              <Tooltip content="Search reports">
                <Button isIconOnly size="sm" variant="light">
                  <Search className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Filter">
                <Button isIconOnly size="sm" variant="light">
                  <Filter className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Mark all as read">
                <Button isIconOnly size="sm" variant="light">
                  <CheckCheck className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Export all">
                <Button isIconOnly size="sm" variant="light">
                  <Download className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Refresh">
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  onPress={handleRefresh}
                  isLoading={loading}
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
              </Tooltip>
              <Button
                size="sm"
                color="primary"
                onPress={onCreateReport}
                startContent={<Plus className="w-4 h-4" />}
              >
                New
              </Button>
            </div>
          </div>

          {/* Tree Browser */}
          <div className="flex" style={{ height: '400px' }}>
            {/* Left: Tree Navigation */}
            <div className="w-80 border-r border-default-200 flex flex-col">
              {/* View Selector */}
              <div className="px-3 py-2 border-b border-default-200 flex items-center justify-between">
                <select className="text-sm bg-transparent border border-default-300 rounded-lg px-2 py-1 text-default-900 focus:outline-none focus:ring-2 focus:ring-primary/50">
                  <option value="all">All Reports</option>
                  <option value="recent">Recently Updated</option>
                  <option value="unread">Unread</option>
                  <option value="drafts">Drafts</option>
                </select>
                <Button isIconOnly size="sm" variant="light">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </div>

              {/* Tree */}
              <ScrollShadow className="flex-1 p-2">
                {loading ? (
                  <div className="space-y-2 p-2">
                    {[1, 2, 3, 4, 5].map(i => (
                      <Skeleton key={i} className="h-10 rounded-lg" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {SAMPLE_REPORTS.map(node => (
                      <ReportTreeNode
                        key={node.id}
                        node={node}
                        depth={0}
                        expandedPaths={expandedPaths}
                        onToggle={togglePath}
                        onSelect={handleSelectReport}
                        selectedPath={selectedReport?.path}
                      />
                    ))}
                  </div>
                )}
              </ScrollShadow>
            </div>

            {/* Right: Preview Pane */}
            <div className="flex-1 flex flex-col">
              {selectedReport ? (
                <>
                  {/* Preview Header */}
                  <div className="px-4 py-3 border-b border-default-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-semibold text-default-900">{selectedReport.title}</h4>
                        <p className="text-xs text-default-500 font-mono">{selectedReport.path}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Tooltip content="View full report">
                          <Button size="sm" variant="flat" color="primary" startContent={<Eye className="w-3 h-3" />}>
                            View
                          </Button>
                        </Tooltip>
                        <Button isIconOnly size="sm" variant="light">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Preview Content */}
                  <ScrollShadow className="flex-1 p-4">
                    <div className="space-y-4">
                      {/* Status badges */}
                      <div className="flex flex-wrap gap-2">
                        {selectedReport.hasWitness ? (
                          <Chip
                            size="sm"
                            variant="flat"
                            color={selectedReport.status === 'valid' ? 'success' : selectedReport.status === 'invalid' ? 'warning' : 'default'}
                            startContent={<ShieldCheck className="w-3 h-3" />}
                          >
                            {selectedReport.status === 'valid' ? 'Valid' : selectedReport.status === 'invalid' ? 'Stale' : 'Has Witness'}
                          </Chip>
                        ) : (
                          <Chip size="sm" variant="flat" startContent={<ShieldOff className="w-3 h-3" />}>
                            No Witness
                          </Chip>
                        )}
                        {selectedReport.status === 'draft' && (
                          <Chip size="sm" variant="flat" color="warning">
                            Draft
                          </Chip>
                        )}
                        <Chip size="sm" variant="flat" startContent={<Clock className="w-3 h-3" />}>
                          {selectedReport.updatedAt && new Date(selectedReport.updatedAt).toLocaleDateString()}
                        </Chip>
                      </div>

                      {/* Preview text */}
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <p className="text-default-600">{selectedReport.preview}</p>
                        <p className="text-default-500 italic text-sm">
                          Click "View" to see the full report content...
                        </p>
                      </div>
                    </div>
                  </ScrollShadow>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-default-400 p-8">
                  <FileText className="w-12 h-12 mb-4 opacity-30" />
                  <p className="text-center">Select a report to preview</p>
                </div>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-default-900">{totalReports}</div>
                <div className="text-xs text-default-500 font-medium">Total Reports</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Circle className="w-5 h-5 text-primary fill-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-primary">{totalUnread}</div>
                <div className="text-xs text-default-500 font-medium">Unread</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <ShieldCheck className="w-5 h-5 text-success" />
              </div>
              <div>
                <div className="text-2xl font-bold text-success">3</div>
                <div className="text-xs text-default-500 font-medium">Validated</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="shadow-sm border border-default-200">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <Clock className="w-5 h-5 text-warning" />
              </div>
              <div>
                <div className="text-2xl font-bold text-warning">2</div>
                <div className="text-xs text-default-500 font-medium">Drafts</div>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
};

export default ReportsView;
