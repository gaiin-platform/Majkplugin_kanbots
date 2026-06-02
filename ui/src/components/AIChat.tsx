import React, { useState, useRef, useEffect, useCallback, ReactNode } from 'react';
import { Card, CardBody, Spinner } from '@heroui/react';
import { Paperclip, Trash2 } from 'lucide-react';
import { ChatMessage, ChatMessageList, ChatMessageData } from './ChatMessage';
import { ChatAvatar, IconButton, ChatInputBar } from './primitives';
import { ToolCall } from './ToolCallList';

export interface AIChatProps {
  onSendMessage?: (message: string, files?: File[]) => Promise<string>;
  initialMessages?: ChatMessageData[];
  welcomeMessage?: string;
  placeholder?: string;
  showFileAttachment?: boolean;
  showClearChat?: boolean;
  renderMessage?: (message: ChatMessageData) => ReactNode;
  inputBarClassName?: string;
  messagesClassName?: string;
  className?: string;
  children?: ReactNode;
  /** Container ID to position chat bar within (defaults to 'main-content') */
  containerId?: string;
  [key: string]: any;
}

export const AIChat: React.FC<AIChatProps> = ({
  onSendMessage,
  initialMessages,
  welcomeMessage = "Hello! I'm your AI assistant. How can I help you today?",
  placeholder = 'Type your message...',
  showFileAttachment = true,
  showClearChat = true,
  renderMessage,
  inputBarClassName = '',
  messagesClassName = '',
  className = '',
  children,
  containerId = 'main-content',
  ...props
}) => {
  const [messages, setMessages] = useState<ChatMessageData[]>(
    initialMessages || [
      {
        id: '1',
        role: 'assistant',
        content: welcomeMessage,
        createdAt: new Date()
      }
    ]
  );
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = useCallback(async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: ChatMessageData = {
      id: crypto.randomUUID(),
      role: 'user',
      content: inputValue.trim(),
      createdAt: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const currentFiles = [...attachedFiles];
    setInputValue('');
    setAttachedFiles([]);
    setIsLoading(true);

    try {
      if (onSendMessage) {
        const response = await onSendMessage(userMessage.content, currentFiles);
        const assistantMessage: ChatMessageData = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response,
          createdAt: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        await new Promise(resolve => setTimeout(resolve, 1500));
        const mockToolCalls: ToolCall[] = Math.random() > 0.5 ? [
          { id: '1', name: 'searchKnowledge', status: 'success', duration: 234 },
          { id: '2', name: 'analyzeContext', status: 'success', duration: 567 }
        ] : [];

        const responses = [
          "I understand your question. Let me help you with that.\n\nHere's a code example:\n\n```javascript\nconst greeting = 'Hello, world!';\nconsole.log(greeting);\n```\n\nThis demonstrates a simple variable declaration.",
          "That's a great question! Here's what I found...\n\n- First point\n- Second point\n- Third point",
          "Based on my analysis, here are some **important** suggestions:\n\n1. Consider the trade-offs\n2. Review the documentation\n3. Test thoroughly",
        ];

        const assistantMessage: ChatMessageData = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: responses[Math.floor(Math.random() * responses.length)],
          createdAt: new Date(),
          toolCalls: mockToolCalls
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      const errorMessage: ChatMessageData = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        createdAt: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [inputValue, isLoading, onSendMessage, attachedFiles]);

  const clearChat = useCallback(() => {
    setMessages([{
      id: crypto.randomUUID(),
      role: 'assistant',
      content: 'Chat cleared. How can I help you?',
      createdAt: new Date()
    }]);
    setAttachedFiles([]);
  }, []);

  const handleFileSelect = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setAttachedFiles(prev => [...prev, ...Array.from(files)]);
      inputRef.current?.focus();
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const removeAttachedFile = useCallback((index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const loadingIndicator = (
    <div className="flex gap-3 justify-start">
      <ChatAvatar role="assistant" />
      <Card className="bg-default-100">
        <CardBody className="p-3">
          <Spinner size="sm" />
        </CardBody>
      </Card>
    </div>
  );

  return (
    <div className={`chat-pane relative flex flex-col h-full ${className}`} {...props}>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileChange}
        className="hidden"
        accept="*/*"
      />

      <div ref={scrollRef} className={`flex-1 overflow-y-auto p-6 space-y-4 ${messagesClassName}`}>
        {renderMessage ? (
          messages.map(message => (
            <React.Fragment key={message.id}>
              {renderMessage(message)}
            </React.Fragment>
          ))
        ) : (
          <ChatMessageList
            messages={messages}
            isLoading={isLoading}
            loadingIndicator={loadingIndicator}
          />
        )}
        {children}
      </div>

      <div className="flex-shrink-0 p-4">
        <ChatInputBar
          value={inputValue}
          onChange={setInputValue}
          onSend={handleSend}
          onClear={() => setInputValue('')}
          placeholder={placeholder}
          isLoading={isLoading}
          attachedFiles={attachedFiles}
          onRemoveFile={removeAttachedFile}
          textareaRef={inputRef}
          className={`max-w-4xl mx-auto px-4 pt-3 pb-4 bg-default-50 dark:bg-default-100/95 border border-default-200 rounded-xl shadow-lg ${inputBarClassName}`}
          leftActions={
            <>
              {showFileAttachment && (
                <IconButton
                  icon={<Paperclip className="w-5 h-5" />}
                  tooltip="Attach file"
                  variant="flat"
                  onPress={handleFileSelect}
                />
              )}
              {showClearChat && (
                <IconButton
                  icon={<Trash2 className="w-5 h-5" />}
                  tooltip="Clear chat"
                  variant="flat"
                  onPress={clearChat}
                />
              )}
            </>
          }
        />
      </div>
    </div>
  );
};

export default AIChat;
