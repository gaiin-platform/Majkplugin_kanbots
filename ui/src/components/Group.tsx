/**
 * Group Component
 *
 * Groups related items together with optional title and description.
 *
 * Based on SettingsGroup pattern from the main app.
 */

import React, { ReactNode } from 'react';

interface GroupProps {
  /** Optional group title */
  title?: string;
  /** Optional group description */
  description?: string;
  /** Grouped items */
  children: ReactNode;
  /** Additional className */
  className?: string;
  /** Spacing between items */
  spacing?: 'sm' | 'md' | 'lg';
}

export const Group: React.FC<GroupProps> = ({
  title,
  description,
  children,
  className = '',
  spacing = 'md'
}) => {
  const spacingClasses = {
    sm: 'space-y-2',
    md: 'space-y-3',
    lg: 'space-y-4'
  };

  return (
    <div className={`group ${className}`}>
      {(title || description) && (
        <div className="mb-3">
          {title && (
            <h4 className="text-md font-semibold text-default-900 mb-1">
              {title}
            </h4>
          )}
          {description && (
            <p className="text-sm text-default-600">
              {description}
            </p>
          )}
        </div>
      )}
      <div className={spacingClasses[spacing]}>
        {children}
      </div>
    </div>
  );
};

/**
 * Divider Component
 *
 * Simple horizontal divider with optional label.
 */
interface DividerProps {
  label?: string;
  className?: string;
}

export const GroupDivider: React.FC<DividerProps> = ({
  label,
  className = ''
}) => {
  if (label) {
    return (
      <div className={`flex items-center gap-3 my-4 ${className}`}>
        <div className="flex-1 h-px bg-default-200" />
        <span className="text-xs text-default-500 font-medium uppercase tracking-wider">
          {label}
        </span>
        <div className="flex-1 h-px bg-default-200" />
      </div>
    );
  }

  return <div className={`h-px bg-default-200 my-4 ${className}`} />;
};

export default Group;
