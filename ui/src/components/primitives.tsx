import React, { useState, useCallback, ReactNode, forwardRef, ComponentPropsWithoutRef } from 'react';
import {
  Button,
  ButtonProps,
  Input,
  InputProps,
  Tooltip,
  TooltipProps,
  Chip,
  ChipProps,
  Tabs,
  Tab,
  TabsProps,
  Avatar,
  AvatarProps,
  Textarea,
  TextAreaProps,
  ButtonGroup,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Divider,
  Card,
  CardBody
} from '@heroui/react';
import { Copy, Check, X, ChevronDown } from 'lucide-react';

export interface IconButtonProps extends Omit<ButtonProps, 'isIconOnly'> {
  icon: ReactNode;
  tooltip?: string;
  tooltipProps?: Partial<TooltipProps>;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, tooltip, tooltipProps, className = '', ...props }, ref) => {
    const button = (
      <Button
        ref={ref}
        isIconOnly
        className={`min-w-10 h-10 ${className}`}
        {...props}
      >
        {icon}
      </Button>
    );

    if (tooltip) {
      return (
        <Tooltip content={tooltip} {...tooltipProps}>
          {button}
        </Tooltip>
      );
    }

    return button;
  }
);
IconButton.displayName = 'IconButton';

export interface CopyButtonProps extends Omit<ButtonProps, 'onPress'> {
  content: string;
  tooltip?: string;
  copiedTooltip?: string;
  iconSize?: string;
}

export const CopyButton = forwardRef<HTMLButtonElement, CopyButtonProps>(
  ({ content, tooltip = 'Copy', copiedTooltip = 'Copied!', iconSize = 'w-3.5 h-3.5', className = '', ...props }, ref) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback(async () => {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }, [content]);

    return (
      <Tooltip content={copied ? copiedTooltip : tooltip}>
        <Button
          ref={ref}
          isIconOnly
          size="sm"
          variant="light"
          className={`h-7 w-7 min-w-0 ${className}`}
          onPress={handleCopy}
          {...props}
        >
          {copied ? (
            <Check className={`${iconSize} text-success`} />
          ) : (
            <Copy className={iconSize} />
          )}
        </Button>
      </Tooltip>
    );
  }
);
CopyButton.displayName = 'CopyButton';

export interface SearchInputProps extends Omit<InputProps, 'startContent' | 'isClearable' | 'onClear'> {
  onSearch?: (value: string) => void;
  showIcon?: boolean;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ onSearch, showIcon = true, onValueChange, className = '', ...props }, ref) => {
    const handleChange = useCallback((value: string) => {
      onValueChange?.(value);
      onSearch?.(value);
    }, [onValueChange, onSearch]);

    return (
      <Input
        ref={ref}
        size="sm"
        isClearable
        onClear={() => handleChange('')}
        onValueChange={handleChange}
        startContent={showIcon && (
          <svg className="w-4 h-4 text-default-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        )}
        classNames={{
          base: `flex-1 ${className}`,
          input: 'text-sm',
        }}
        {...props}
      />
    );
  }
);
SearchInput.displayName = 'SearchInput';

export interface FilterOption<T extends string = string> {
  key: T;
  label: string;
  icon?: ReactNode;
  count?: number;
  color?: ChipProps['color'];
}

export interface FilterTabsProps<T extends string = string> extends Omit<TabsProps, 'children' | 'onSelectionChange'> {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  showCounts?: boolean;
}

export function FilterTabs<T extends string = string>({
  options,
  value,
  onChange,
  showCounts = true,
  ...props
}: FilterTabsProps<T>) {
  return (
    <Tabs
      size="sm"
      selectedKey={value}
      onSelectionChange={(key) => onChange(key as T)}
      variant="underlined"
      color="primary"
      classNames={{
        tab: 'px-3 h-8',
        tabContent: 'text-sm font-medium',
        cursor: 'bg-primary',
        ...props.classNames
      }}
      {...props}
    >
      {options.map((option) => (
        <Tab
          key={option.key}
          title={
            <div className="flex items-center gap-1.5">
              {option.icon}
              <span>{option.label}</span>
              {showCounts && option.count !== undefined && (
                <Chip
                  size="sm"
                  variant="flat"
                  color={option.color}
                  className="h-4 min-w-4 px-1 text-[10px]"
                >
                  {option.count}
                </Chip>
              )}
            </div>
          }
        />
      ))}
    </Tabs>
  );
}

export interface RoleBadgeProps extends Omit<ChipProps, 'children'> {
  role: 'user' | 'assistant' | 'system';
  label?: string;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({
  role,
  label,
  className = '',
  ...props
}) => {
  const labels = {
    user: 'You',
    assistant: 'AI Assistant',
    system: 'System'
  };

  const colors = {
    user: 'bg-primary/20 text-primary',
    assistant: 'bg-secondary/20 text-secondary',
    system: 'bg-default-200 text-default-600'
  };

  return (
    <Chip
      size="sm"
      variant="flat"
      className={`${colors[role]} ${className}`}
      {...props}
    >
      {label || labels[role]}
    </Chip>
  );
};

export interface ChatAvatarProps extends AvatarProps {
  role: 'user' | 'assistant';
}

export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  role,
  className = '',
  ...props
}) => {
  const config = {
    user: { name: 'You', bg: 'bg-primary' },
    assistant: { name: 'AI', bg: 'bg-secondary' }
  };

  return (
    <Avatar
      name={config[role].name}
      size="sm"
      className={`flex-shrink-0 ${config[role].bg} text-white ${className}`}
      {...props}
    />
  );
};

export interface ChatInputBarProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onClear?: () => void;
  placeholder?: string;
  isLoading?: boolean;
  disabled?: boolean;
  leftActions?: ReactNode;
  rightActions?: ReactNode;
  attachedFiles?: File[];
  onRemoveFile?: (index: number) => void;
  className?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement>;
  [key: string]: any;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  value,
  onChange,
  onSend,
  onClear,
  placeholder = 'Type your message...',
  isLoading = false,
  disabled = false,
  leftActions,
  rightActions,
  attachedFiles = [],
  onRemoveFile,
  className = '',
  textareaRef,
  ...props
}) => {
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className={className} {...props}>
      {attachedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {attachedFiles.map((file, index) => (
            <Chip
              key={index}
              size="sm"
              variant="flat"
              onClose={onRemoveFile ? () => onRemoveFile(index) : undefined}
              classNames={{
                base: 'bg-default-100 max-w-[200px]',
                content: 'truncate'
              }}
            >
              {file.name}
            </Chip>
          ))}
        </div>
      )}
      <div className="flex gap-2 items-center">
        {leftActions}
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={placeholder}
            minRows={1}
            maxRows={4}
            variant="bordered"
            isDisabled={disabled}
            className="flex-1"
            classNames={{
              base: 'min-h-10',
              input: value.trim() ? 'pr-8' : ''
            }}
          />
          {value.trim() && onClear && (
            <button
              onClick={onClear}
              className="absolute right-3 top-3 w-5 h-5 rounded-full bg-default-400 hover:bg-default-500 flex items-center justify-center transition-all duration-200 opacity-70 hover:opacity-100 z-10"
              type="button"
            >
              <X className="w-3 h-3 text-white" />
            </button>
          )}
        </div>
        {rightActions}
        <Button
          color="primary"
          size="md"
          onPress={onSend}
          isDisabled={!value.trim() || isLoading || disabled}
          isLoading={isLoading}
        >
          Send
        </Button>
      </div>
    </div>
  );
};

export interface SectionCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  [key: string]: any;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  description,
  icon,
  actions,
  children,
  className = '',
  ...props
}) => {
  return (
    <Card className={`shadow-md border border-default-200 ${className}`} {...props}>
      <CardBody className="p-0">
        <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="p-2 rounded-lg bg-default-100">
                {icon}
              </div>
            )}
            <div>
              <h3 className="font-semibold text-default-900">{title}</h3>
              {description && (
                <p className="text-xs text-default-500">{description}</p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex items-center gap-2">
              {actions}
            </div>
          )}
        </div>
        <div className="p-4">
          {children}
        </div>
      </CardBody>
    </Card>
  );
};

export interface StatDisplayProps {
  value: ReactNode;
  label: string;
  icon?: ReactNode;
  iconBg?: string;
  valueColor?: string;
  loading?: boolean;
  className?: string;
  [key: string]: any;
}

export const StatDisplay: React.FC<StatDisplayProps> = ({
  value,
  label,
  icon,
  iconBg = 'bg-primary/10',
  valueColor = 'text-default-900',
  loading = false,
  className = '',
  ...props
}) => {
  return (
    <div className={`flex items-center gap-3 ${className}`} {...props}>
      {icon && (
        <div className={`p-2 rounded-lg ${iconBg}`}>
          {icon}
        </div>
      )}
      <div>
        <div className={`text-2xl font-bold ${valueColor}`}>
          {loading ? '...' : value}
        </div>
        <div className="text-xs text-default-500 font-medium">{label}</div>
      </div>
    </div>
  );
};

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  [key: string]: any;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
  ...props
}) => {
  return (
    <div className={`text-center py-8 ${className}`} {...props}>
      {icon && (
        <div className="p-4 rounded-full bg-default-100 dark:bg-default-100/20 w-fit mx-auto mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-medium text-default-900 mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-default-500 mb-4">{description}</p>
      )}
      {action}
    </div>
  );
};

export interface ListItemProps {
  icon?: ReactNode;
  iconBg?: string;
  statusIndicator?: 'success' | 'warning' | 'danger' | 'default' | null;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  onClick?: () => void;
  showChevron?: boolean;
  className?: string;
  children?: ReactNode;
  [key: string]: any;
}

export const ListItem: React.FC<ListItemProps> = ({
  icon,
  iconBg = 'bg-default-100',
  statusIndicator,
  title,
  subtitle,
  badge,
  onClick,
  showChevron = true,
  className = '',
  children,
  ...props
}) => {
  const statusColors = {
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    default: 'bg-default-300'
  };

  return (
    <div
      className={`group p-3 rounded-lg transition-all ${onClick ? 'cursor-pointer hover:bg-default-100 dark:hover:bg-default-100/10' : ''} ${className}`}
      onClick={onClick}
      {...props}
    >
      <div className="flex items-center gap-3">
        {statusIndicator && (
          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusColors[statusIndicator]}`} />
        )}
        {icon && (
          <div className={`p-2 rounded-lg flex-shrink-0 ${iconBg}`}>
            {icon}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {typeof title === 'string' ? (
              <span className="font-medium text-default-900 truncate">{title}</span>
            ) : title}
            {badge}
          </div>
          {subtitle && (
            <div className="text-xs text-default-500 mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
        {children}
        {onClick && showChevron && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
            <svg className="w-4 h-4 text-default-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

export interface ToolbarProps {
  children: ReactNode;
  className?: string;
  [key: string]: any;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className={`flex items-center gap-2 flex-wrap ${className}`} {...props}>
      {children}
    </div>
  );
};

export const ToolbarDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <Divider orientation="vertical" className={`h-6 mx-1 ${className}`} />
);

export interface ToolbarGroupProps {
  children: ReactNode;
  className?: string;
  [key: string]: any;
}

export const ToolbarGroup: React.FC<ToolbarGroupProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <ButtonGroup size="sm" variant="flat" className={className} {...props}>
      {children}
    </ButtonGroup>
  );
};

export interface ToolbarButtonProps extends Omit<ButtonProps, 'size'> {
  icon?: ReactNode;
  tooltip?: string;
}

export const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>(
  ({ icon, tooltip, children, className = '', ...props }, ref) => {
    const button = (
      <Button
        ref={ref}
        size="sm"
        variant="flat"
        className={`min-w-0 ${icon && !children ? 'px-2' : ''} ${className}`}
        {...props}
      >
        {icon}
        {children}
      </Button>
    );

    if (tooltip) {
      return <Tooltip content={tooltip}>{button}</Tooltip>;
    }
    return button;
  }
);
ToolbarButton.displayName = 'ToolbarButton';

export interface DropdownOption {
  key: string;
  label: string;
  icon?: ReactNode;
  description?: string;
  color?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

export interface ToolbarDropdownProps {
  options: DropdownOption[];
  value?: string;
  onChange?: (key: string) => void;
  label?: string;
  icon?: ReactNode;
  placeholder?: string;
  className?: string;
  buttonProps?: Partial<ButtonProps>;
}

export const ToolbarDropdown: React.FC<ToolbarDropdownProps> = ({
  options,
  value,
  onChange,
  label,
  icon,
  placeholder = 'Select...',
  className = '',
  buttonProps = {}
}) => {
  const selectedOption = options.find(o => o.key === value);

  return (
    <Dropdown>
      <DropdownTrigger>
        <Button
          size="sm"
          variant="flat"
          className={`min-w-0 ${className}`}
          endContent={<ChevronDown className="w-3 h-3" />}
          {...buttonProps}
        >
          {icon}
          {label || selectedOption?.label || placeholder}
        </Button>
      </DropdownTrigger>
      <DropdownMenu
        aria-label="Options"
        selectedKeys={value ? [value] : []}
        selectionMode="single"
        onSelectionChange={(keys) => {
          const selected = Array.from(keys)[0] as string;
          onChange?.(selected);
        }}
      >
        {options.map((option) => (
          <DropdownItem
            key={option.key}
            startContent={option.icon}
            description={option.description}
            color={option.color}
          >
            {option.label}
          </DropdownItem>
        ))}
      </DropdownMenu>
    </Dropdown>
  );
};

export interface ToolbarSplitButtonProps {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  options: DropdownOption[];
  onOptionSelect?: (key: string) => void;
  color?: ButtonProps['color'];
  className?: string;
}

export const ToolbarSplitButton: React.FC<ToolbarSplitButtonProps> = ({
  label,
  icon,
  onClick,
  options,
  onOptionSelect,
  color = 'default',
  className = ''
}) => {
  return (
    <ButtonGroup size="sm" className={className}>
      <Button color={color} variant="flat" onPress={onClick} startContent={icon}>
        {label}
      </Button>
      <Dropdown>
        <DropdownTrigger>
          <Button color={color} variant="flat" isIconOnly className="min-w-8">
            <ChevronDown className="w-3 h-3" />
          </Button>
        </DropdownTrigger>
        <DropdownMenu
          aria-label="More options"
          onAction={(key) => onOptionSelect?.(key as string)}
        >
          {options.map((option) => (
            <DropdownItem
              key={option.key}
              startContent={option.icon}
              description={option.description}
              color={option.color}
            >
              {option.label}
            </DropdownItem>
          ))}
        </DropdownMenu>
      </Dropdown>
    </ButtonGroup>
  );
};

export interface ViewToggleOption {
  key: string;
  icon: ReactNode;
  tooltip?: string;
}

export interface ViewToggleProps {
  options: ViewToggleOption[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}

export const ViewToggle: React.FC<ViewToggleProps> = ({
  options,
  value,
  onChange,
  className = ''
}) => {
  return (
    <ButtonGroup size="sm" className={className}>
      {options.map((option) => {
        const isActive = option.key === value;
        const button = (
          <Button
            key={option.key}
            isIconOnly
            variant={isActive ? 'solid' : 'flat'}
            color={isActive ? 'primary' : 'default'}
            onPress={() => onChange(option.key)}
            className="min-w-8"
          >
            {option.icon}
          </Button>
        );

        if (option.tooltip) {
          return (
            <Tooltip key={option.key} content={option.tooltip}>
              {button}
            </Tooltip>
          );
        }
        return button;
      })}
    </ButtonGroup>
  );
};

export interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'busy' | 'away';
  label?: string;
  showDot?: boolean;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  showDot = true,
  className = ''
}) => {
  const statusConfig = {
    online: { color: 'bg-success', text: 'text-success', label: 'Online' },
    offline: { color: 'bg-default-300', text: 'text-default-500', label: 'Offline' },
    busy: { color: 'bg-danger', text: 'text-danger', label: 'Busy' },
    away: { color: 'bg-warning', text: 'text-warning', label: 'Away' }
  };

  const config = statusConfig[status];

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      {showDot && <div className={`w-2 h-2 rounded-full ${config.color}`} />}
      {label !== undefined ? (
        <span className={`text-xs font-medium ${config.text}`}>{label}</span>
      ) : (
        <span className={`text-xs font-medium ${config.text}`}>{config.label}</span>
      )}
    </div>
  );
};

export interface BreadcrumbItem {
  key: string;
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  separator?: ReactNode;
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  items,
  separator = '/',
  className = ''
}) => {
  return (
    <nav className={`flex items-center gap-1 text-sm ${className}`}>
      {items.map((item, index) => (
        <React.Fragment key={item.key}>
          {index > 0 && (
            <span className="text-default-400 mx-1">{separator}</span>
          )}
          <button
            onClick={item.onClick}
            className={`flex items-center gap-1 ${
              index === items.length - 1
                ? 'text-default-900 font-medium'
                : 'text-default-500 hover:text-default-700'
            } ${item.onClick ? 'cursor-pointer' : 'cursor-default'}`}
            disabled={!item.onClick}
          >
            {item.icon}
            {item.label}
          </button>
        </React.Fragment>
      ))}
    </nav>
  );
};

export interface CollapsibleButtonProps extends Omit<ButtonProps, 'children'> {
  icon: ReactNode;
  label: string;
  collapsed?: boolean;
  tooltip?: string;
}

export const CollapsibleButton = forwardRef<HTMLButtonElement, CollapsibleButtonProps>(
  ({ icon, label, collapsed = false, tooltip, className = '', ...props }, ref) => {
    const button = (
      <Button
        ref={ref}
        className={`transition-all ${collapsed ? 'min-w-10 px-0' : 'w-full'} ${className}`}
        {...props}
      >
        {collapsed ? icon : (
          <>
            {icon}
            <span className="ml-2">{label}</span>
          </>
        )}
      </Button>
    );

    if (collapsed && tooltip) {
      return (
        <Tooltip content={tooltip} placement="right">
          {button}
        </Tooltip>
      );
    }

    return button;
  }
);
CollapsibleButton.displayName = 'CollapsibleButton';

export interface ContentPaneProps {
  children: ReactNode;
  className?: string;
  [key: string]: any;
}

export const ContentPane: React.FC<ContentPaneProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className="flex-1 overflow-y-auto" {...props}>
      <div className={`px-6 py-6 space-y-6 ${className}`}>
        {children}
      </div>
    </div>
  );
};
