import React, { ReactNode } from 'react';
import { Chip, Divider, Button, Tooltip } from '@heroui/react';
import { Copy, ExternalLink, Edit, Trash2 } from 'lucide-react';

export interface PropertyItem {
  label: string;
  value: ReactNode;
  copyable?: boolean;
  link?: string;
}

export interface PropertyGroupProps {
  title?: string;
  properties: PropertyItem[];
  className?: string;
}

export const PropertyGroup: React.FC<PropertyGroupProps> = ({
  title,
  properties,
  className = ''
}) => {
  const handleCopy = async (value: ReactNode) => {
    if (typeof value === 'string' || typeof value === 'number') {
      await navigator.clipboard.writeText(String(value));
    }
  };

  return (
    <div className={className}>
      {title && (
        <h4 className="text-xs font-semibold text-default-500 uppercase tracking-wide mb-2">
          {title}
        </h4>
      )}
      <div className="space-y-3">
        {properties.map((prop, index) => (
          <div key={index} className="flex flex-col gap-1">
            <span className="text-xs text-default-500">{prop.label}</span>
            <div className="flex items-center gap-1">
              {prop.link ? (
                <a
                  href={prop.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline flex items-center gap-1"
                >
                  {prop.value}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-sm text-default-900 flex-1">{prop.value}</span>
              )}
              {prop.copyable && (
                <Tooltip content="Copy">
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    className="w-6 h-6 min-w-6"
                    onPress={() => handleCopy(prop.value)}
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </Tooltip>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface PropertiesPanelProps {
  title?: string;
  subtitle?: string;
  icon?: ReactNode;
  status?: ReactNode;
  groups: PropertyGroupProps[];
  actions?: Array<{
    label: string;
    icon?: ReactNode;
    onClick: () => void;
    color?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
    variant?: 'solid' | 'flat' | 'light' | 'bordered';
  }>;
  headerActions?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  title,
  subtitle,
  icon,
  status,
  groups,
  actions,
  headerActions,
  footer,
  className = ''
}) => {
  return (
    <div className={`flex flex-col h-full ${className}`}>
      {(title || subtitle || icon || status) && (
        <div className="flex-shrink-0 pb-4 border-b border-default-200">
          <div className="flex items-start gap-3">
            {icon && (
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                {icon}
              </div>
            )}
            <div className="flex-1 min-w-0">
              {title && (
                <h3 className="font-semibold text-default-900 truncate">{title}</h3>
              )}
              {subtitle && (
                <p className="text-xs text-default-500 mt-0.5">{subtitle}</p>
              )}
              {status && (
                <div className="mt-2">{status}</div>
              )}
            </div>
            {headerActions && (
              <div className="flex-shrink-0">{headerActions}</div>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto py-4 space-y-6">
        {groups.map((group, index) => (
          <React.Fragment key={index}>
            {index > 0 && <Divider className="my-4" />}
            <PropertyGroup {...group} />
          </React.Fragment>
        ))}
      </div>

      {(actions || footer) && (
        <div className="flex-shrink-0 pt-4 border-t border-default-200 space-y-3">
          {actions && (
            <div className="flex flex-col gap-2">
              {actions.map((action, index) => (
                <Button
                  key={index}
                  size="sm"
                  variant={action.variant || 'flat'}
                  color={action.color || 'default'}
                  startContent={action.icon}
                  onPress={action.onClick}
                  className="w-full justify-start"
                >
                  {action.label}
                </Button>
              ))}
            </div>
          )}
          {footer}
        </div>
      )}
    </div>
  );
};

export interface EmptyPropertiesPanelProps {
  icon?: ReactNode;
  title?: string;
  description?: string;
  className?: string;
}

export const EmptyPropertiesPanel: React.FC<EmptyPropertiesPanelProps> = ({
  icon,
  title = 'No item selected',
  description = 'Select an item to view its details',
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center justify-center h-full text-center p-4 ${className}`}>
      {icon && (
        <div className="w-12 h-12 rounded-full bg-default-100 flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <h4 className="text-sm font-medium text-default-700">{title}</h4>
      <p className="text-xs text-default-500 mt-1">{description}</p>
    </div>
  );
};

export default PropertiesPanel;
