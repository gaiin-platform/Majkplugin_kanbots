import React, { ReactNode } from 'react';
import { Card, CardBody } from '@heroui/react';
import { ChatAvatar, RoleBadge, CopyButton } from './primitives';
import { MarkdownContent } from './MarkdownContent';
import { ToolCallList, ToolCall } from './ToolCallList';

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Date;
  toolCalls?: ToolCall[];
}

export interface ChatMessageProps {
  message: ChatMessageData;
  showAvatar?: boolean;
  showRoleBadge?: boolean;
  showTimestamp?: boolean;
  showCopyButton?: boolean;
  showToolCalls?: boolean;
  renderContent?: (content: string) => ReactNode;
  renderFooter?: (message: ChatMessageData) => ReactNode;
  avatarProps?: Record<string, any>;
  cardProps?: Record<string, any>;
  className?: string;
  children?: ReactNode;
  [key: string]: any;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  showAvatar = true,
  showRoleBadge = true,
  showTimestamp = true,
  showCopyButton = true,
  showToolCalls = true,
  renderContent,
  renderFooter,
  avatarProps = {},
  cardProps = {},
  className = '',
  children,
  ...props
}) => {
  const isUser = message.role === 'user';

  return (
    <div
      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'} ${className}`}
      {...props}
    >
      {!isUser && showAvatar && (
        <ChatAvatar role="assistant" {...avatarProps} />
      )}

      <Card
        className={`max-w-[600px] min-w-[200px] ${
          isUser
            ? 'bg-primary/10 border-primary/20'
            : 'bg-default-100 border-default-200'
        }`}
        {...cardProps}
      >
        <CardBody className="p-3">
          <div className="space-y-2">
            {showRoleBadge && (
              <div className="flex items-center gap-2">
                <RoleBadge role={message.role} />
              </div>
            )}

            {renderContent ? (
              renderContent(message.content)
            ) : (
              <MarkdownContent content={message.content} />
            )}

            {showToolCalls && message.toolCalls && message.toolCalls.length > 0 && (
              <ToolCallList toolCalls={message.toolCalls} />
            )}

            {children}

            <div className="flex items-center justify-between">
              {showTimestamp && (
                <p className="text-xs text-default-400">
                  {message.createdAt.toLocaleTimeString()}
                </p>
              )}
              <div className="flex items-center gap-2">
                {showCopyButton && (
                  <CopyButton content={message.content} tooltip="Copy message" />
                )}
              </div>
            </div>

            {renderFooter && renderFooter(message)}
          </div>
        </CardBody>
      </Card>

      {isUser && showAvatar && (
        <ChatAvatar role="user" {...avatarProps} />
      )}
    </div>
  );
};

export interface ChatMessageListProps {
  messages: ChatMessageData[];
  loadingIndicator?: ReactNode;
  isLoading?: boolean;
  messageProps?: Partial<ChatMessageProps>;
  className?: string;
  children?: ReactNode;
  [key: string]: any;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  messages,
  loadingIndicator,
  isLoading = false,
  messageProps = {},
  className = '',
  children,
  ...props
}) => {
  return (
    <div className={`space-y-4 ${className}`} {...props}>
      {messages.map((message) => (
        <ChatMessage key={message.id} message={message} {...messageProps} />
      ))}
      {isLoading && loadingIndicator}
      {children}
    </div>
  );
};

export default ChatMessage;
