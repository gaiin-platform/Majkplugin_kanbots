/**
 * StatCard Component
 *
 * Display statistics with icon, value, and label.
 * Supports different colors and gradient backgrounds.
 *
 * Based on PreCommitConfigurationPanel stats cards.
 */

import React, { ReactNode } from 'react';
import { Card, CardBody, Progress, Chip } from '@heroui/react';

interface StatCardProps {
  /** Stat label */
  label: string;
  /** Stat value */
  value: ReactNode;
  /** Optional icon (emoji or component) */
  icon?: ReactNode;
  /** Icon background color class */
  iconBg?: string;
  /** Additional className */
  className?: string;
  /** Optional sublabel or context */
  sublabel?: string;
  /** Loading state */
  loading?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  iconBg = 'bg-primary/10',
  className = '',
  sublabel,
  loading = false
}) => {
  return (
    <Card className={`bg-default-50 border border-default-200 ${className}`}>
      <CardBody className="p-4">
        <div className="flex items-center gap-3">
          {icon && (
            <div className={`${iconBg} p-3 rounded-lg`}>
              {typeof icon === 'string' ? (
                <span className="text-2xl">{icon}</span>
              ) : (
                icon
              )}
            </div>
          )}
          <div>
            <div className="text-2xl font-semibold text-default-900">
              {loading ? '...' : value}
            </div>
            <div className="text-xs text-default-600">{label}</div>
            {sublabel && (
              <div className="text-xs text-default-500 mt-0.5">{sublabel}</div>
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
};

/**
 * StatCardWithProgress
 *
 * Stat card with a progress indicator.
 */
interface StatCardWithProgressProps extends StatCardProps {
  /** Progress value (0-100) */
  progress: number;
  /** Progress color */
  progressColor?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

export const StatCardWithProgress: React.FC<StatCardWithProgressProps> = ({
  label,
  value,
  icon,
  iconBg = 'bg-primary/10',
  className = '',
  progress,
  progressColor = 'primary',
  loading = false
}) => {
  return (
    <Card className={`bg-default-50 border border-default-200 ${className}`}>
      <CardBody className="p-4">
        <div className="flex items-center gap-3">
          {icon && (
            <div className={`${iconBg} p-3 rounded-lg`}>
              {typeof icon === 'string' ? (
                <span className="text-2xl">{icon}</span>
              ) : (
                icon
              )}
            </div>
          )}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-default-600">{label}</span>
              <span className="text-sm font-bold text-default-700">
                {loading ? '...' : value}
              </span>
            </div>
            <Progress
              value={loading ? 0 : progress}
              color={progressColor}
              size="sm"
              className="w-full"
            />
          </div>
        </div>
      </CardBody>
    </Card>
  );
};

/**
 * GradientStatCard
 *
 * Stat card with gradient background (like Security Stats).
 */
interface GradientStatCardProps {
  /** Card title */
  title: string;
  /** Card description */
  description?: string;
  /** Icon for the header */
  icon?: ReactNode;
  /** Gradient from color */
  gradientFrom?: string;
  /** Gradient to color */
  gradientTo?: string;
  /** Border color class */
  borderColor?: string;
  /** Content */
  children: ReactNode;
  /** Additional className */
  className?: string;
}

export const GradientStatCard: React.FC<GradientStatCardProps> = ({
  title,
  description,
  icon,
  gradientFrom = 'from-primary-50/50',
  gradientTo = 'to-secondary-50/30',
  borderColor = 'border-primary/20',
  children,
  className = ''
}) => {
  return (
    <Card className={`border-2 ${borderColor} bg-gradient-to-br ${gradientFrom} ${gradientTo} ${className}`}>
      <CardBody className="p-6">
        <div className="flex items-center gap-3 mb-4">
          {icon && (
            <div className="p-2 bg-primary/20 rounded-xl">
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
 * QuickActionCard
 *
 * Pressable card for quick actions (like preset cards).
 */
interface QuickActionCardProps {
  /** Card title */
  title: string;
  /** Card description */
  description: string;
  /** Icon (emoji or component) */
  icon: ReactNode;
  /** Click handler */
  onPress: () => void;
  /** Chip label */
  chipLabel?: string;
  /** Chip color */
  chipColor?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'default';
  /** Additional className */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
}

export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  title,
  description,
  icon,
  onPress,
  chipLabel,
  chipColor = 'primary',
  className = '',
  disabled = false
}) => {
  return (
    <Card
      isPressable={!disabled}
      onPress={onPress}
      className={`
        border-2 border-default-200
        hover:border-primary/50
        transition-all duration-200
        hover:scale-105 hover:shadow-lg
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${className}
      `}
    >
      <CardBody className="p-4 text-center">
        <div className="text-3xl mb-2">
          {typeof icon === 'string' ? icon : icon}
        </div>
        <h4 className="font-semibold text-default-800 mb-1">{title}</h4>
        <p className="text-xs text-default-600 leading-relaxed">{description}</p>
        {chipLabel && (
          <Chip
            size="sm"
            color={chipColor}
            variant="flat"
            className="mt-3 text-xs"
          >
            {chipLabel}
          </Chip>
        )}
      </CardBody>
    </Card>
  );
};

export default StatCard;
