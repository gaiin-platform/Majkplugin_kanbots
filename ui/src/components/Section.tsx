/**
 * Section Component
 *
 * Card-based section container with header (icon + title + description).
 * Provides consistent styling for content sections within a page.
 *
 * EXACTLY matches SettingsSection pattern from the main app.
 */

import React, { ReactNode } from 'react';
import { Card, CardBody, CardHeader } from '@heroui/react';

interface SectionProps {
  /** Section title */
  title: string;
  /** Optional description */
  description?: string;
  /** Optional icon (rendered in a colored container) */
  icon?: ReactNode;
  /** Main content */
  children: ReactNode;
  /** Optional action buttons in header */
  actions?: ReactNode;
  /** Additional className for the card */
  className?: string;
}

/**
 * SettingsSection - Provides consistent styling for individual setting sections
 * Matches main app exactly
 */
export const Section: React.FC<SectionProps> = ({
  title,
  description,
  icon,
  children,
  actions,
  className = ''
}) => {
  return (
    <Card className={`shadow-md hover:shadow-lg transition-shadow duration-200 border border-default-200 ${className}`}>
      <CardBody className="p-6">
        {/* Section Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-start gap-3 flex-1">
            {icon && (
              <div className="flex-shrink-0 p-2 bg-default-100 rounded-lg">
                {icon}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-default-900 mb-1">
                {title}
              </h3>
              {description && (
                <p className="text-sm text-default-600">
                  {description}
                </p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex-shrink-0 ml-4">
              {actions}
            </div>
          )}
        </div>

        {/* Section Content */}
        <div className="space-y-4">
          {children}
        </div>
      </CardBody>
    </Card>
  );
};

/**
 * SectionHeader Component
 *
 * Standalone header for use in CardHeader with gradient background.
 * Based on PreCommitConfigurationPanel card headers.
 */
interface SectionHeaderProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  description,
  icon,
  actions
}) => {
  return (
    <div className="flex items-center justify-between w-full">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="p-2 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-xl">
            {icon}
          </div>
        )}
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          {description && (
            <p className="text-sm text-default-600">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
};

/**
 * GradientSection - Section with gradient background like PreCommitConfigurationPanel
 */
interface GradientSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  iconBg?: string;
  children: ReactNode;
  borderColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  className?: string;
}

export const GradientSection: React.FC<GradientSectionProps> = ({
  title,
  description,
  icon,
  iconBg = 'bg-primary/20',
  children,
  borderColor = 'border-primary/20',
  gradientFrom = 'from-primary-50/50',
  gradientTo = 'to-secondary-50/30',
  className = ''
}) => {
  return (
    <Card className={`border-2 ${borderColor} bg-gradient-to-br ${gradientFrom} ${gradientTo} ${className}`}>
      <CardBody className="p-6">
        <div className="flex items-center gap-3 mb-4">
          {icon && (
            <div className={`p-2 ${iconBg} rounded-xl`}>
              {icon}
            </div>
          )}
          <div>
            <h3 className="text-lg font-semibold text-primary-800">{title}</h3>
            {description && (
              <p className="text-sm text-primary-600">{description}</p>
            )}
          </div>
        </div>
        {children}
      </CardBody>
    </Card>
  );
};

/**
 * CardSection - Section using Card with CardHeader for gradient header
 * Matches PreCommitConfigurationPanel card style
 */
interface CardSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export const CardSection: React.FC<CardSectionProps> = ({
  title,
  description,
  icon,
  actions,
  children,
  className = ''
}) => {
  return (
    <Card className={`shadow-lg border border-default-200 ${className}`}>
      <CardHeader className="bg-gradient-to-r from-default-50 to-primary-50/30">
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="p-2 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-xl">
                {icon}
              </div>
            )}
            <div>
              <h3 className="text-lg font-semibold">{title}</h3>
              {description && (
                <p className="text-sm text-default-600">{description}</p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      </CardHeader>
      <CardBody className="p-6">
        {children}
      </CardBody>
    </Card>
  );
};

export default Section;
