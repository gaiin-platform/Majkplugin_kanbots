/**
 * Item Component
 *
 * Individual setting/item row with label, description, and control.
 * Provides consistent styling for form elements and toggles.
 *
 * EXACTLY matches SettingsItem pattern from the main app.
 */

import React, { ReactNode } from 'react';

interface ItemProps {
  /** Item label */
  label: string;
  /** Optional description */
  description?: string;
  /** Additional content below label/description */
  children?: ReactNode;
  /** Control element (switch, button, etc.) displayed on the right */
  control?: ReactNode;
  /** Full width layout - control below content */
  fullWidth?: boolean;
  /** Additional className */
  className?: string;
}

/**
 * SettingsItem - Individual setting row with consistent styling
 * Matches main app exactly
 */
export const Item: React.FC<ItemProps> = ({
  label,
  description,
  children,
  control,
  fullWidth = false,
  className = ''
}) => {
  return (
    <div className={`settings-item p-4 bg-default-50 rounded-lg border border-default-200 ${
      fullWidth ? '' : 'flex items-center justify-between gap-4'
    } ${className}`}>
      <div className={fullWidth ? 'mb-4' : 'flex-1 min-w-0'}>
        <div className="font-medium text-default-900 mb-1">
          {label}
        </div>
        {description && (
          <div className="text-sm text-default-600">
            {description}
          </div>
        )}
        {children && (
          <div className="mt-2">
            {children}
          </div>
        )}
      </div>
      {control && (
        <div className={fullWidth ? '' : 'flex-shrink-0'}>
          {control}
        </div>
      )}
    </div>
  );
};

/**
 * ItemRow Component
 *
 * Simplified row for displaying key-value pairs.
 */
interface ItemRowProps {
  label: string;
  value: ReactNode;
  className?: string;
}

export const ItemRow: React.FC<ItemRowProps> = ({
  label,
  value,
  className = ''
}) => {
  return (
    <div className={`flex items-center justify-between py-2 ${className}`}>
      <span className="text-sm text-default-600">{label}</span>
      <span className="text-sm font-medium text-default-900">{value}</span>
    </div>
  );
};

export default Item;
