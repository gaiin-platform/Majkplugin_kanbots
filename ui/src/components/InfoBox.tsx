/**
 * InfoBox Component
 *
 * Displays informational messages with appropriate styling.
 * Supports info, warning, success, and danger variants.
 *
 * Based on SettingsInfo pattern from the main app.
 */

import React, { ReactNode } from 'react';

interface InfoBoxProps {
  /** Type of info box */
  type?: 'info' | 'warning' | 'success' | 'danger';
  /** Content to display */
  children: ReactNode;
  /** Additional className */
  className?: string;
  /** Optional title */
  title?: string;
  /** Optional icon (defaults to type-appropriate icon) */
  icon?: ReactNode;
}

export const InfoBox: React.FC<InfoBoxProps> = ({
  type = 'info',
  children,
  className = '',
  title,
  icon
}) => {
  const styles = {
    info: {
      bg: 'bg-default-50',
      border: 'border-default-200',
      icon: 'text-default-500',
      title: 'text-default-800',
      text: 'text-default-700'
    },
    warning: {
      bg: 'bg-warning-50',
      border: 'border-warning-200',
      icon: 'text-warning-600',
      title: 'text-warning-900',
      text: 'text-warning-800'
    },
    success: {
      bg: 'bg-success-50',
      border: 'border-success-200',
      icon: 'text-success-600',
      title: 'text-success-900',
      text: 'text-success-800'
    },
    danger: {
      bg: 'bg-danger-50',
      border: 'border-danger-200',
      icon: 'text-danger-600',
      title: 'text-danger-900',
      text: 'text-danger-800'
    }
  };

  const style = styles[type];

  const defaultIcons = {
    info: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    warning: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    success: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    danger: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )
  };

  return (
    <div className={`p-4 ${style.bg} border ${style.border} rounded-lg ${className}`}>
      <div className="flex items-start gap-3">
        <div className={`${style.icon} flex-shrink-0 mt-0.5`}>
          {icon || defaultIcons[type]}
        </div>
        <div className="flex-1">
          {title && (
            <div className={`font-medium ${style.title} mb-1`}>
              {title}
            </div>
          )}
          <div className={`text-sm ${style.text}`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Tip Component
 *
 * A compact info box styled as a helpful tip.
 */
interface TipProps {
  children: ReactNode;
  className?: string;
}

export const Tip: React.FC<TipProps> = ({ children, className = '' }) => {
  return (
    <div className={`flex items-start gap-2 p-3 bg-default-100 rounded-lg ${className}`}>
      <span className="text-primary">💡</span>
      <p className="text-xs text-default-700">
        <span className="font-semibold">Tip:</span> {children}
      </p>
    </div>
  );
};

export default InfoBox;
