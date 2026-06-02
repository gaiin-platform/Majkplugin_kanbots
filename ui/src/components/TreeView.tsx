import React, { ReactNode, useState, useCallback } from 'react';
import { Button, Chip } from '@heroui/react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, File, MoreHorizontal } from 'lucide-react';

export interface TreeNode {
  id: string;
  label: string;
  icon?: ReactNode;
  expandedIcon?: ReactNode;
  children?: TreeNode[];
  badge?: string | number;
  disabled?: boolean;
  data?: any;
}

export interface TreeItemProps {
  node: TreeNode;
  level: number;
  selectedId?: string;
  expandedIds: Set<string>;
  onSelect?: (node: TreeNode) => void;
  onToggle: (nodeId: string) => void;
  onContextMenu?: (node: TreeNode, e: React.MouseEvent) => void;
  renderActions?: (node: TreeNode) => ReactNode;
  className?: string;
}

export const TreeItem: React.FC<TreeItemProps> = ({
  node,
  level,
  selectedId,
  expandedIds,
  onSelect,
  onToggle,
  onContextMenu,
  renderActions,
  className = ''
}) => {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const [showActions, setShowActions] = useState(false);

  const defaultIcon = hasChildren
    ? (isExpanded ? <FolderOpen className="w-4 h-4" /> : <Folder className="w-4 h-4" />)
    : <File className="w-4 h-4" />;

  const icon = isExpanded && node.expandedIcon ? node.expandedIcon : (node.icon || defaultIcon);

  const handleClick = () => {
    if (!node.disabled) {
      onSelect?.(node);
    }
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChildren) {
      onToggle(node.id);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    onContextMenu?.(node, e);
  };

  return (
    <div className={className}>
      <div
        className={`group flex items-center gap-1 py-1.5 px-2 rounded-md cursor-pointer transition-colors ${
          isSelected
            ? 'bg-primary/10 text-primary'
            : node.disabled
            ? 'text-default-300 cursor-not-allowed'
            : 'hover:bg-default-100 text-default-700'
        }`}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        onMouseEnter={() => setShowActions(true)}
        onMouseLeave={() => setShowActions(false)}
      >
        <button
          className={`w-4 h-4 flex items-center justify-center flex-shrink-0 ${
            hasChildren ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={handleToggle}
        >
          {hasChildren && (
            isExpanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )
          )}
        </button>

        <span className={`flex-shrink-0 ${isSelected ? 'text-primary' : 'text-default-500'}`}>
          {icon}
        </span>

        <span className={`flex-1 text-sm truncate ${isSelected ? 'font-medium' : ''}`}>
          {node.label}
        </span>

        {node.badge !== undefined && (
          <Chip
            size="sm"
            variant="flat"
            className="h-4 min-w-4 px-1 text-[10px]"
          >
            {node.badge}
          </Chip>
        )}

        {renderActions && showActions && (
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            {renderActions(node)}
          </div>
        )}
      </div>

      {hasChildren && isExpanded && (
        <div>
          {node.children!.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              level={level + 1}
              selectedId={selectedId}
              expandedIds={expandedIds}
              onSelect={onSelect}
              onToggle={onToggle}
              onContextMenu={onContextMenu}
              renderActions={renderActions}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export interface TreeViewProps {
  nodes: TreeNode[];
  selectedId?: string;
  defaultExpandedIds?: string[];
  expandAll?: boolean;
  onSelect?: (node: TreeNode) => void;
  onContextMenu?: (node: TreeNode, e: React.MouseEvent) => void;
  renderActions?: (node: TreeNode) => ReactNode;
  emptyMessage?: string;
  className?: string;
}

const getAllNodeIds = (nodes: TreeNode[]): string[] => {
  const ids: string[] = [];
  const traverse = (nodeList: TreeNode[]) => {
    for (const node of nodeList) {
      ids.push(node.id);
      if (node.children) {
        traverse(node.children);
      }
    }
  };
  traverse(nodes);
  return ids;
};

export const TreeView: React.FC<TreeViewProps> = ({
  nodes,
  selectedId,
  defaultExpandedIds = [],
  expandAll = false,
  onSelect,
  onContextMenu,
  renderActions,
  emptyMessage = 'No items',
  className = ''
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    if (expandAll) {
      return new Set(getAllNodeIds(nodes));
    }
    return new Set(defaultExpandedIds);
  });

  const handleToggle = useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  if (nodes.length === 0) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <Folder className="w-8 h-8 text-default-300 mx-auto mb-2" />
        <p className="text-sm text-default-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={className}>
      {nodes.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          level={0}
          selectedId={selectedId}
          expandedIds={expandedIds}
          onSelect={onSelect}
          onToggle={handleToggle}
          onContextMenu={onContextMenu}
          renderActions={renderActions}
        />
      ))}
    </div>
  );
};

export default TreeView;
