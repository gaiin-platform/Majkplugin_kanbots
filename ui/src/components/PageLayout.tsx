/**
 * PageLayout Component
 *
 * Provides a unified, theme-aware layout for plugin UIs.
 * Features:
 * - Full-height collapsible left sidebar
 * - Optional collapsible right panel
 * - Responsive collapse to tabs on narrow screens
 * - Independent scrolling for sidebar and content
 * - Rich navigation items with hover states
 */

import React, { ReactNode, useState } from 'react';
import { Tabs, Tab, Button, Tooltip } from '@heroui/react';
import { ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';

export interface PageSection {
  id: string;
  label: string;
  icon: ReactNode;
  description?: string;
  badge?: string | number;
}

interface PageLayoutProps {
  /** Navigation sections for sidebar */
  sections: PageSection[];
  /** Currently active section ID */
  activeSection: string;
  /** Callback when section changes */
  onSectionChange: (sectionId: string) => void;
  /** Main content */
  children: ReactNode;
  /** Page title (shown in header) */
  title?: string;
  /** Page subtitle/description */
  subtitle?: string;
  /** Optional header actions (e.g., close button) */
  headerActions?: ReactNode;
  /** Optional footer content for sidebar - can be ReactNode or render function that receives collapsed state */
  sidebarFooter?: ReactNode | ((collapsed: boolean) => ReactNode);
  /** Optional header content for main content area (aligns with sidebar header) */
  contentHeader?: ReactNode;
  /** Optional right panel content */
  rightPanel?: ReactNode;
  /** Right panel title */
  rightPanelTitle?: string;
  /** Right panel width (default: 320) */
  rightPanelWidth?: number;
  /** Control left sidebar collapsed state externally */
  leftCollapsed?: boolean;
  /** Callback when left sidebar collapse state changes */
  onLeftCollapsedChange?: (collapsed: boolean) => void;
  /** Control right panel collapsed state externally */
  rightCollapsed?: boolean;
  /** Callback when right panel collapse state changes */
  onRightCollapsedChange?: (collapsed: boolean) => void;
  /** ID for the main content area (used for chat positioning) */
  mainContentId?: string;
}

export const PageLayout: React.FC<PageLayoutProps> = ({
  sections,
  activeSection,
  onSectionChange,
  children,
  title,
  subtitle,
  headerActions,
  sidebarFooter,
  contentHeader,
  rightPanel,
  rightPanelTitle,
  rightPanelWidth = 320,
  leftCollapsed: controlledLeftCollapsed,
  onLeftCollapsedChange,
  rightCollapsed: controlledRightCollapsed,
  onRightCollapsedChange,
  mainContentId = 'main-content'
}) => {
  const [internalLeftCollapsed, setInternalLeftCollapsed] = useState(false);
  const [internalRightCollapsed, setInternalRightCollapsed] = useState(true);

  const leftCollapsed = controlledLeftCollapsed ?? internalLeftCollapsed;
  const rightCollapsed = controlledRightCollapsed ?? internalRightCollapsed;

  const setLeftCollapsed = (value: boolean) => {
    if (onLeftCollapsedChange) {
      onLeftCollapsedChange(value);
    } else {
      setInternalLeftCollapsed(value);
    }
  };

  const setRightCollapsed = (value: boolean) => {
    if (onRightCollapsedChange) {
      onRightCollapsedChange(value);
    } else {
      setInternalRightCollapsed(value);
    }
  };

  return (
    <div className="min-h-screen h-screen w-full flex overflow-hidden">
      {/* Desktop: Full-height Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 h-full bg-content2 dark:bg-default-100/10 transition-all duration-300 ${
          leftCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {/* Sidebar Header */}
        <div className="px-3 py-4 flex-shrink-0 flex items-center justify-between">
          {!leftCollapsed && (
            <div className="flex-1 min-w-0 mr-2">
              {title && (
                <h1 className="text-lg font-semibold text-default-900 truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs text-default-500 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          )}
          <Tooltip content={leftCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <Button
              isIconOnly
              size="sm"
              variant="light"
              onPress={() => setLeftCollapsed(!leftCollapsed)}
              className="flex-shrink-0"
            >
              {leftCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </Button>
          </Tooltip>
        </div>

        {/* Scrollable Navigation List */}
        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          {sections.map((section) => (
            <Tooltip
              key={section.id}
              content={leftCollapsed ? section.label : undefined}
              placement="right"
              isDisabled={!leftCollapsed}
            >
              <button
                onClick={() => onSectionChange(section.id)}
                className={`group w-full p-3 rounded-lg cursor-pointer transition-all duration-200 text-left ${
                  activeSection === section.id
                    ? 'bg-primary/10 dark:bg-primary/20'
                    : 'hover:bg-default-200/50 dark:hover:bg-default-200/10'
                }`}
              >
                <div className={`flex items-start gap-3 ${leftCollapsed ? 'justify-center' : ''}`}>
                  {/* Icon */}
                  <div className={`flex-shrink-0 mt-0.5 ${
                    activeSection === section.id
                      ? 'text-primary'
                      : 'text-default-500 group-hover:text-default-700'
                  }`}>
                    {section.icon}
                  </div>

                  {/* Label and Description - hidden when collapsed */}
                  {!leftCollapsed && (
                    <>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-medium truncate ${
                            activeSection === section.id
                              ? 'text-primary'
                              : 'text-default-900 group-hover:text-default-900'
                          }`}>
                            {section.label}
                          </span>
                          {section.badge !== undefined && (
                            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${
                              activeSection === section.id
                                ? 'bg-primary text-white'
                                : 'bg-default-300/50 text-default-600 group-hover:bg-default-300'
                            }`}>
                              {section.badge}
                            </span>
                          )}
                        </div>
                        {section.description && (
                          <span className="text-xs text-default-500 line-clamp-1 mt-0.5 block">
                            {section.description}
                          </span>
                        )}
                      </div>

                      {/* Active indicator */}
                      {activeSection === section.id && (
                        <div className="flex-shrink-0">
                          <ChevronRight className="w-4 h-4 text-primary" />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </button>
            </Tooltip>
          ))}
        </nav>

        {/* Sidebar Footer - fixed at bottom */}
        {sidebarFooter && (
          <div className={`p-3 border-t border-default-200 flex-shrink-0 bg-content2 dark:bg-default-100/10 ${
            leftCollapsed ? 'px-2 flex justify-center' : ''
          }`}>
            {typeof sidebarFooter === 'function'
              ? sidebarFooter(leftCollapsed)
              : sidebarFooter
            }
          </div>
        )}
        {/* Spacer to ensure border extends to bottom when no footer */}
        {!sidebarFooter && <div className="flex-shrink-0" />}
      </aside>

      {/* Main Content Area */}
      <main
        id={mainContentId}
        className="flex-1 min-w-0 h-full flex flex-col overflow-hidden bg-default-50 dark:bg-default-50/5 lg:border-l lg:border-default-200 relative"
      >
        {/* Desktop: Content Header - aligns with sidebar header */}
        {contentHeader && (
          <div className="hidden lg:flex items-center px-4 py-4 border-b border-default-200 flex-shrink-0">
            {contentHeader}
          </div>
        )}

        {/* Desktop: Content area */}
        <div className="hidden lg:flex flex-col flex-1 min-h-0">
          {children}
        </div>

        {/* Mobile/Tablet: Title + Tabs + Content */}
        <div className="lg:hidden flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Mobile Header */}
          {(title || subtitle || headerActions) && (
            <div className="px-4 py-4 border-b border-default-200 flex-shrink-0">
              <div className="flex justify-between items-start">
                <div>
                  {title && (
                    <h1 className="text-xl font-bold text-default-900">
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="text-sm text-default-600 mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
                {headerActions && (
                  <div className="flex-shrink-0">
                    {headerActions}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Tabs */}
          <div className="border-b border-default-200 flex-shrink-0 px-2">
            <Tabs
              selectedKey={activeSection}
              onSelectionChange={(key) => onSectionChange(key as string)}
              variant="underlined"
              classNames={{
                tabList: "gap-2 w-full overflow-x-auto",
                cursor: "w-full bg-primary",
                tab: "max-w-fit px-3 h-11",
                tabContent: "group-data-[selected=true]:text-primary"
              }}
            >
              {sections.map((section) => (
                <Tab
                  key={section.id}
                  title={
                    <div className="flex items-center gap-2">
                      {section.icon}
                      <span className="text-sm">{section.label}</span>
                      {section.badge !== undefined && (
                        <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary rounded-full font-medium">
                          {section.badge}
                        </span>
                      )}
                    </div>
                  }
                />
              ))}
            </Tabs>
          </div>

          {/* Mobile Scrollable Content */}
          <div className="flex-1 overflow-y-auto">
            <div className="px-4 py-4 space-y-6">
              {children}
            </div>
          </div>

          {/* Mobile Footer */}
          {sidebarFooter && (
            <div className="p-3 border-t border-default-200 flex-shrink-0 bg-default-50">
              {sidebarFooter}
            </div>
          )}
        </div>
      </main>

      {/* Desktop: Right Panel */}
      {rightPanel && (
        <aside
          className={`hidden lg:flex flex-col flex-shrink-0 h-full bg-content2 dark:bg-default-100/10 border-l border-default-200 transition-all duration-300 ${
            rightCollapsed ? 'w-12' : ''
          }`}
          style={{ width: rightCollapsed ? undefined : rightPanelWidth }}
        >
          {/* Right Panel Header */}
          <div className="px-3 py-4 flex-shrink-0 flex items-center justify-between border-b border-default-200">
            <Tooltip content={rightCollapsed ? 'Expand panel' : 'Collapse panel'} placement="left">
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => setRightCollapsed(!rightCollapsed)}
                className="flex-shrink-0"
              >
                {rightCollapsed ? (
                  <PanelRightOpen className="w-4 h-4" />
                ) : (
                  <PanelRightClose className="w-4 h-4" />
                )}
              </Button>
            </Tooltip>
            {!rightCollapsed && rightPanelTitle && (
              <h2 className="text-sm font-semibold text-default-900 flex-1 ml-2 truncate">
                {rightPanelTitle}
              </h2>
            )}
          </div>

          {/* Right Panel Content */}
          {!rightCollapsed && (
            <div className="flex-1 overflow-y-auto p-4">
              {rightPanel}
            </div>
          )}
        </aside>
      )}
    </div>
  );
};

export default PageLayout;
