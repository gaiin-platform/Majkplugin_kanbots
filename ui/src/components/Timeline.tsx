import React, { ReactNode, useState } from 'react';
import { Card, CardBody, Chip, Button, Tooltip } from '@heroui/react';
import { ChevronDown, ChevronRight, Clock, CheckCircle2, XCircle, AlertCircle, Loader2 } from 'lucide-react';

export type TimelineEventStatus = 'success' | 'error' | 'warning' | 'pending' | 'running';

export interface TimelineAction {
  id: string;
  name: string;
  status: TimelineEventStatus;
  duration?: number;
  timestamp?: Date;
  details?: string;
  icon?: ReactNode;
}

export interface TimelineEvent {
  id: string;
  title: string;
  description?: string;
  timestamp: Date;
  status: TimelineEventStatus;
  icon?: ReactNode;
  actions?: TimelineAction[];
  metadata?: Record<string, string | number>;
}

export interface TimelineItemProps {
  event: TimelineEvent;
  isLast?: boolean;
  defaultExpanded?: boolean;
  onActionClick?: (action: TimelineAction) => void;
  className?: string;
}

const statusConfig: Record<TimelineEventStatus, { icon: ReactNode; color: string; bg: string }> = {
  success: {
    icon: <CheckCircle2 className="w-4 h-4" />,
    color: 'text-success',
    bg: 'bg-success/10'
  },
  error: {
    icon: <XCircle className="w-4 h-4" />,
    color: 'text-danger',
    bg: 'bg-danger/10'
  },
  warning: {
    icon: <AlertCircle className="w-4 h-4" />,
    color: 'text-warning',
    bg: 'bg-warning/10'
  },
  pending: {
    icon: <Clock className="w-4 h-4" />,
    color: 'text-default-400',
    bg: 'bg-default-100'
  },
  running: {
    icon: <Loader2 className="w-4 h-4 animate-spin" />,
    color: 'text-primary',
    bg: 'bg-primary/10'
  }
};

export const TimelineItem: React.FC<TimelineItemProps> = ({
  event,
  isLast = false,
  defaultExpanded = false,
  onActionClick,
  className = ''
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const config = statusConfig[event.status];
  const hasActions = event.actions && event.actions.length > 0;

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  return (
    <div className={`relative ${className}`}>
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${config.bg} ${config.color}`}>
            {event.icon || config.icon}
          </div>
          {!isLast && (
            <div className="w-0.5 flex-1 bg-default-200 mt-2" />
          )}
        </div>

        <div className="flex-1 pb-6">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {hasActions && (
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    className="w-5 h-5 min-w-5"
                    onPress={() => setExpanded(!expanded)}
                  >
                    {expanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </Button>
                )}
                <h4 className="font-medium text-default-900 text-sm">{event.title}</h4>
              </div>
              {event.description && (
                <p className="text-xs text-default-500 mt-0.5 ml-7">{event.description}</p>
              )}
            </div>
            <span className="text-xs text-default-400 flex-shrink-0">
              {formatTime(event.timestamp)}
            </span>
          </div>

          {event.metadata && (
            <div className="flex flex-wrap gap-1 mt-2 ml-7">
              {Object.entries(event.metadata).map(([key, value]) => (
                <Chip key={key} size="sm" variant="flat" className="text-[10px] h-5">
                  {key}: {value}
                </Chip>
              ))}
            </div>
          )}

          {hasActions && expanded && (
            <div className="mt-3 ml-7 space-y-1">
              {event.actions!.map((action) => {
                const actionConfig = statusConfig[action.status];
                return (
                  <div
                    key={action.id}
                    className="flex items-center gap-2 p-2 rounded-lg bg-default-50 hover:bg-default-100 cursor-pointer transition-colors"
                    onClick={() => onActionClick?.(action)}
                  >
                    <div className={`${actionConfig.color}`}>
                      {action.icon || actionConfig.icon}
                    </div>
                    <span className="text-xs font-medium text-default-700 flex-1">
                      {action.name}
                    </span>
                    {action.duration !== undefined && (
                      <span className="text-[10px] text-default-400">
                        {formatDuration(action.duration)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export interface TimelineProps {
  events: TimelineEvent[];
  title?: string;
  emptyMessage?: string;
  onEventClick?: (event: TimelineEvent) => void;
  onActionClick?: (action: TimelineAction, event: TimelineEvent) => void;
  className?: string;
}

export const Timeline: React.FC<TimelineProps> = ({
  events,
  title,
  emptyMessage = 'No events yet',
  onEventClick,
  onActionClick,
  className = ''
}) => {
  if (events.length === 0) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <Clock className="w-8 h-8 text-default-300 mx-auto mb-2" />
        <p className="text-sm text-default-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={className}>
      {title && (
        <h3 className="text-sm font-semibold text-default-900 mb-4">{title}</h3>
      )}
      <div className="space-y-0">
        {events.map((event, index) => (
          <TimelineItem
            key={event.id}
            event={event}
            isLast={index === events.length - 1}
            onActionClick={(action) => onActionClick?.(action, event)}
          />
        ))}
      </div>
    </div>
  );
};

export default Timeline;
