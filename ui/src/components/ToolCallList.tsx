import React, { useState, ReactNode } from 'react';
import { Card, CardBody, Button, Chip } from '@heroui/react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  Wrench,
  Loader2
} from 'lucide-react';

export interface ToolCall {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'success' | 'error';
  duration?: number;
  result?: any;
  error?: string;
}

export interface ToolCallItemProps {
  tool: ToolCall;
  isLast?: boolean;
  showConnector?: boolean;
  renderResult?: (tool: ToolCall) => ReactNode;
  className?: string;
  [key: string]: any;
}

export const ToolCallItem: React.FC<ToolCallItemProps> = ({
  tool,
  isLast = false,
  showConnector = true,
  renderResult,
  className = '',
  ...props
}) => {
  const statusIcons = {
    pending: <Clock className="w-3.5 h-3.5 text-default-400" />,
    running: <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />,
    success: <CheckCircle2 className="w-3.5 h-3.5 text-success" />,
    error: <XCircle className="w-3.5 h-3.5 text-danger" />
  };

  const statusColors = {
    pending: 'text-default-400',
    running: 'text-primary',
    success: 'text-success',
    error: 'text-danger'
  };

  const statusLabels = {
    pending: 'Pending',
    running: 'Running',
    success: 'Success',
    error: 'Error'
  };

  return (
    <div className={`relative flex items-start gap-0 ${className}`} {...props}>
      {showConnector && !isLast && (
        <div
          className="absolute left-[13px] top-[32px] w-[2px] border-l-2 border-dashed border-default-200 z-0"
          style={{ height: 'calc(100% - 10px)' }}
        />
      )}

      <div className="flex-shrink-0 pt-1 relative z-10">
        <div className="w-7 h-7 rounded-full flex items-center justify-center shadow-sm border-2 bg-default-100 dark:bg-default-200/20 border-default-200">
          {statusIcons[tool.status]}
        </div>
      </div>

      <div className="flex-1 ml-3 min-w-0 pb-3">
        <div className="flex items-center gap-2 py-1">
          <span className={`text-xs font-medium ${statusColors[tool.status]}`}>
            {statusLabels[tool.status]}
          </span>
          <span className="text-sm text-default-700 dark:text-default-400 font-semibold truncate">
            {tool.name}
          </span>
          {tool.duration !== undefined && (
            <Chip
              size="sm"
              variant="flat"
              startContent={<Clock className="w-2.5 h-2.5" />}
              className="h-5 text-xs"
            >
              {(tool.duration / 1000).toFixed(2)}s
            </Chip>
          )}
        </div>
        {renderResult && renderResult(tool)}
      </div>
    </div>
  );
};

export interface ToolCallListProps {
  toolCalls: ToolCall[];
  title?: string;
  icon?: ReactNode;
  defaultExpanded?: boolean;
  collapsible?: boolean;
  showStatus?: boolean;
  renderToolResult?: (tool: ToolCall) => ReactNode;
  className?: string;
  [key: string]: any;
}

export const ToolCallList: React.FC<ToolCallListProps> = ({
  toolCalls,
  title = 'Tool Operations',
  icon,
  defaultExpanded = false,
  collapsible = true,
  showStatus = true,
  renderToolResult,
  className = '',
  ...props
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (toolCalls.length === 0) return null;

  const hasErrors = toolCalls.some(t => t.status === 'error');
  const isRunning = toolCalls.some(t => t.status === 'running');
  const allDone = toolCalls.every(t => t.status === 'success' || t.status === 'error');

  const overallStatus = isRunning ? 'running' : hasErrors ? 'error' : allDone ? 'success' : 'pending';

  const statusDisplay = {
    running: { icon: <Loader2 className="w-3 h-3 text-primary animate-spin" />, label: 'Running', color: 'primary' as const },
    error: { icon: <XCircle className="w-3 h-3 text-danger" />, label: 'Error', color: 'danger' as const },
    success: { icon: <CheckCircle2 className="w-3 h-3 text-success" />, label: 'Done', color: 'success' as const },
    pending: { icon: <Clock className="w-3 h-3 text-default-400" />, label: 'Pending', color: 'default' as const }
  };

  return (
    <Card className={`border border-default-200 bg-default-50 dark:bg-default-100/50 my-2 shadow-sm max-w-[600px] ${className}`} {...props}>
      <CardBody className="p-3">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-default-200">
          <div className="flex items-center gap-2">
            {icon || <Wrench className="w-4 h-4 text-default-500 flex-shrink-0" />}
            <span className="text-sm font-semibold text-default-700">
              {title}
            </span>
            <Chip size="sm" variant="flat" className="h-5 text-xs">
              {toolCalls.length} step{toolCalls.length === 1 ? '' : 's'}
            </Chip>
          </div>

          <div className="flex items-center gap-2">
            {collapsible && (
              <Button
                size="sm"
                variant={expanded ? 'solid' : 'flat'}
                color="primary"
                className="h-6 min-w-0 px-2 text-xs"
                onPress={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
                <span className="ml-1">{expanded ? 'Collapse' : 'Expand'}</span>
              </Button>
            )}
            {showStatus && (
              <Chip
                size="sm"
                variant="flat"
                color={statusDisplay[overallStatus].color}
                className="h-5 text-xs"
                startContent={statusDisplay[overallStatus].icon}
              >
                {statusDisplay[overallStatus].label}
              </Chip>
            )}
          </div>
        </div>

        {(!collapsible || expanded) && (
          <div className="space-y-0">
            {toolCalls.map((tool, idx) => (
              <ToolCallItem
                key={tool.id}
                tool={tool}
                isLast={idx === toolCalls.length - 1}
                renderResult={renderToolResult}
              />
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
};

export default ToolCallList;
