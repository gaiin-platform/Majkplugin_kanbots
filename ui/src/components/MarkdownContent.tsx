import React, { useState, useCallback, ComponentPropsWithoutRef } from 'react';
import { Button, Tooltip } from '@heroui/react';
import { Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export interface MarkdownLinkProps {
  href?: string;
  children?: React.ReactNode;
  openInNewTab?: boolean;
  className?: string;
}

export const MarkdownLink: React.FC<MarkdownLinkProps> = ({
  href,
  children,
  openInNewTab = true,
  className = ''
}) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (openInNewTab) {
      e.preventDefault();
      if (href) {
        window.open(href, '_blank', 'noopener,noreferrer');
      }
    }
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      className={`text-primary hover:underline cursor-pointer ${className}`}
    >
      {children}
    </a>
  );
};

const extractText = (node: React.ReactNode): string => {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement(node) && node.props.children) {
    return extractText(node.props.children);
  }
  return '';
};

export interface CodeBlockProps {
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
  showCopyButton?: boolean;
  showLanguageLabel?: boolean;
}

export const CodeBlock: React.FC<CodeBlockProps & ComponentPropsWithoutRef<'code'>> = ({
  inline,
  className,
  children,
  showCopyButton = true,
  showLanguageLabel = true,
  ...props
}) => {
  const [copied, setCopied] = useState(false);

  const codeString = extractText(children).replace(/\n$/, '');
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : '';

  const shouldRenderInline =
    inline === true ||
    (inline !== false && !language && !codeString.includes('\n'));

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeString]);

  if (shouldRenderInline) {
    return (
      <code
        className="inline px-1.5 py-0.5 rounded font-mono text-[11px] break-words bg-default-200 dark:bg-default-100 text-default-800 dark:text-default-200 border border-default-300 dark:border-default-200"
        {...props}
      >
        {children}
      </code>
    );
  }

  return (
    <div className="relative group w-full min-w-0 rounded-lg overflow-hidden border border-default-200 my-3">
      <div className="flex items-center justify-between px-4 py-2 bg-default-50 dark:bg-default-100 border-b border-default-200">
        {showLanguageLabel && language && (
          <span className="text-xs font-mono text-default-600 dark:text-default-400 uppercase">
            {language}
          </span>
        )}
        {showCopyButton && (
          <div className="ml-auto">
            <Tooltip content={copied ? 'Copied!' : 'Copy code'}>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                className="h-6 w-6 min-w-0"
                onPress={handleCopy}
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-success" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </Button>
            </Tooltip>
          </div>
        )}
      </div>
      <pre className="!mt-0 !rounded-none overflow-x-auto min-w-0 w-full p-4 !text-[12px] font-mono bg-default-50 dark:bg-default-100/50">
        <code className={`${className || ''} block whitespace-pre !text-[12px] font-mono`} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
};

export interface MarkdownContentProps {
  content: string;
  className?: string;
  linkProps?: Partial<MarkdownLinkProps>;
  codeBlockProps?: Partial<CodeBlockProps>;
  [key: string]: any;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  className = '',
  linkProps = {},
  codeBlockProps = {},
  ...props
}) => {
  const LinkComponent = useCallback((mdProps: any) => (
    <MarkdownLink {...mdProps} {...linkProps} />
  ), [linkProps]);

  const CodeComponent = useCallback((mdProps: any) => (
    <CodeBlock {...mdProps} {...codeBlockProps} />
  ), [codeBlockProps]);

  return (
    <div className={`text-sm prose prose-sm dark:prose-invert max-w-none w-full ${className}`} {...props}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: CodeComponent as any,
          a: LinkComponent,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownContent;
