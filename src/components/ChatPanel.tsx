import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Maximize2, Send, Square, Trash2, X, Zap } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useCreditStore } from '../store/useCreditStore';
import { useChat } from '../hooks/useChat';
import type { ChatMessage } from '../types/chat';
import { MessageMarkdown } from './chat/MessageMarkdown';

interface ChatPanelProps {
  /** Mod skrin penuh (dikawal oleh dashboard supaya tab mobile boleh auto-expand). */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

/** Gelembung satu mesej */
const MessageBubble: React.FC<{
  message: ChatMessage;
  labelYou: string;
  labelAi: string;
  roomy?: boolean;
}> = ({ message, labelYou, labelAi, roomy = false }) => {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <span className="mb-1.5 px-1 text-[10px] font-medium uppercase tracking-[0.16em] text-text-tertiary">
        {isUser ? labelYou : labelAi}
      </span>
      <div
        className={`max-w-[88%] break-words rounded-2xl text-base leading-relaxed shadow-sm ${
          roomy ? 'px-5 py-4' : 'px-4 py-3.5'
        } ${
          message.error
            ? 'border border-accent-down/30 bg-accent-down/15 text-sm text-accent-down'
            : isUser
              ? 'rounded-br-md bg-accent-ai text-bg-base'
              : 'rounded-bl-md border border-white/10 bg-white/[0.04] text-text-primary'
        }`}
      >
        {isAssistant && !message.error ? (
          <MessageMarkdown content={message.content} streaming={message.streaming} />
        ) : (
          <div className="whitespace-pre-wrap">
            {message.content || (message.streaming ? '…' : '')}
          </div>
        )}
      </div>
    </div>
  );
};

export const ChatPanel: React.FC<ChatPanelProps> = ({ expanded, onExpandedChange }) => {
  const { t } = useLangStore();
  const { messages, isStreaming, sendMessage, stop, clearMessages, creditError, clearCreditError } =
    useChat();
  const coreNode = useCreditStore((s) => s.coreNode);
  const refreshCredit = useCreditStore((s) => s.refresh);
  const [input, setInput] = useState('');
  const [internalExpanded, setInternalExpanded] = useState(false);

  const isExpanded = expanded ?? internalExpanded;
  const setExpanded = useCallback(
    (value: boolean) => {
      if (onExpandedChange) onExpandedChange(value);
      else setInternalExpanded(value);
    },
    [onExpandedChange],
  );

  const noCredits = coreNode !== null && coreNode <= 0;

  // Muat baki kredit semasa panel dibuka
  useEffect(() => {
    void refreshCredit();
  }, [refreshCredit]);

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll ke bawah bila ada mesej/token baharu
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  // Kunci scroll body + Escape untuk tutup modal
  useEffect(() => {
    if (!isExpanded) return;

    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded, setExpanded]);

  // Selepas buka modal, pastikan mesej terbaharu kelihatan dan input sedia.
  useEffect(() => {
    if (!isExpanded) return;

    const timer = window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ block: 'end' });
      textareaRef.current?.focus();
    }, 80);

    return () => window.clearTimeout(timer);
  }, [isExpanded]);

  // Auto-resize textarea — 48px dalam panel, 60px dalam modal.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    const maxHeight = isExpanded ? 200 : 160;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [input, isExpanded]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    void sendMessage(text);
  };

  const suggestions = [t('chat.suggestion1'), t('chat.suggestion2'), t('chat.suggestion3')];

  const creditsBadge = (
    <span className="flex items-center gap-1 rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-1 font-mono text-[10px] text-accent-primary">
      <Zap size={10} strokeWidth={2} />
      {coreNode === null ? '—' : coreNode}
      <span className="font-sans text-text-tertiary">{t('treasury.unit.credit')}</span>
    </span>
  );

  const header = isExpanded ? (
    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <img
          src="/branding/logo-mark-160.webp"
          alt=""
          aria-hidden="true"
          className="h-9 w-9 shrink-0 rounded-xl object-contain ring-1 ring-accent-primary/30 drop-shadow-[0_0_10px_rgba(255,184,0,0.18)]"
        />
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-semibold tracking-wide text-text-primary md:text-lg">
            {t('chat.terminalTitle')}
          </h2>
          <p className="text-[10px] uppercase tracking-[0.18em] text-text-tertiary">
            BlackVant Intelligence
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {creditsBadge}
        <button
          type="button"
          onClick={() => setExpanded(false)}
          title={t('chat.close')}
          aria-label={t('chat.close')}
          className="rounded-xl p-2.5 text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
        >
          <X size={19} />
        </button>
      </div>
    </div>
  ) : (
    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 md:px-5 md:py-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          src="/branding/logo-mark-160.webp"
          alt=""
          aria-hidden="true"
          className="h-7 w-7 shrink-0 rounded-full object-contain ring-1 ring-accent-primary/25"
        />
        <div className="min-w-0">
          <span className="block truncate text-sm font-semibold md:text-base">
            {t('chat.title')}
          </span>
          <span className="block text-[10px] uppercase tracking-[0.16em] text-text-tertiary">
            AI Assistant
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="hidden sm:block">{creditsBadge}</div>
        <button
          type="button"
          onClick={clearMessages}
          title={t('chat.clear')}
          aria-label={t('chat.clear')}
          className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
        >
          <Trash2 size={16} />
        </button>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title={t('chat.expand')}
          aria-label={t('chat.expand')}
          className="rounded-lg p-2 text-accent-primary transition-colors hover:bg-accent-primary/10"
        >
          <Maximize2 size={17} />
        </button>
      </div>
    </div>
  );

  const body = (
    <div
      className={`flex-1 overflow-y-auto ${
        isExpanded ? 'px-3 py-6 sm:px-6 md:py-8' : 'px-4 py-4'
      }`}
    >
      <div
        className={`flex min-h-full w-full flex-col ${
          isExpanded ? 'mx-auto max-w-4xl' : ''
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-1 text-center">
            <div
              className={`mb-4 flex items-center justify-center rounded-2xl border border-accent-ai/25 bg-accent-ai/10 text-accent-ai ${
                isExpanded ? 'h-16 w-16' : 'h-14 w-14'
              }`}
            >
              <Bot size={isExpanded ? 32 : 28} strokeWidth={1.6} />
            </div>
            <div
              className={`mb-5 max-w-md leading-relaxed text-text-secondary ${
                isExpanded ? 'text-base' : 'text-sm'
              }`}
            >
              {t('chat.empty')}
            </div>
            <div className="flex w-full max-w-md flex-col gap-3">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => void sendMessage(s)}
                  disabled={isStreaming || noCredits}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-left text-sm leading-relaxed text-text-primary transition-colors hover:border-accent-primary/30 hover:bg-white/[0.055] disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={isExpanded ? 'space-y-6' : 'space-y-4'}>
            {messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                labelYou={t('chat.you')}
                labelAi={t('chat.assistant')}
                roomy={isExpanded}
              />
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );

  const inputArea = (
    <div
      className={
        isExpanded
          ? 'border-t border-white/10 bg-[#07070A]/70 px-4 py-4 md:px-6'
          : 'border-t border-border p-3 md:p-4'
      }
    >
      <div className={isExpanded ? 'mx-auto w-full max-w-4xl' : ''}>
        {creditError || noCredits ? (
          <div
            role="alert"
            className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-accent-down/40 bg-accent-down/10 p-3 text-xs text-accent-down"
          >
            <div>
              <p className="leading-relaxed">{t('chat.insufficientCredits')}</p>
              <a href="/treasury" className="mt-1 inline-block font-medium underline">
                {t('treasury.title')} →
              </a>
            </div>
            {creditError && (
              <button
                type="button"
                onClick={clearCreditError}
                aria-label={t('affiliate.close')}
                className="shrink-0 text-accent-down/70 hover:text-accent-down"
              >
                ✕
              </button>
            )}
          </div>
        ) : null}

        <div className="flex items-end gap-2.5">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={1}
            placeholder={t('chat.placeholder')}
            disabled={isStreaming || noCredits}
            className={`flex-1 resize-none overflow-y-auto rounded-xl border border-white/10 bg-[#0B0B0F] leading-relaxed text-text-primary outline-none transition-colors placeholder:text-text-tertiary focus:border-accent-primary/60 disabled:opacity-60 ${
              isExpanded
                ? 'min-h-[60px] max-h-[200px] px-5 py-4 text-base'
                : 'min-h-[48px] max-h-40 px-4 py-3 text-[15px]'
            }`}
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={stop}
              title={t('chat.stop')}
              aria-label={t('chat.stop')}
              className={`flex shrink-0 items-center justify-center rounded-xl bg-accent-down/20 text-accent-down transition-colors hover:bg-accent-down/30 ${
                isExpanded ? 'h-[60px] w-[60px]' : 'h-12 w-12'
              }`}
            >
              <Square size={isExpanded ? 18 : 16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || noCredits}
              title={t('chat.send')}
              aria-label={t('chat.send')}
              className={`flex shrink-0 items-center justify-center rounded-xl bg-accent-primary text-bg-base shadow-[0_10px_30px_-12px_rgba(255,184,0,0.7)] transition-all hover:bg-accent-hover disabled:opacity-40 ${
                isExpanded ? 'h-[60px] w-[60px]' : 'h-12 w-12'
              }`}
            >
              <Send size={isExpanded ? 19 : 16} />
            </button>
          )}
        </div>

        {isStreaming && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-ai animate-pulse-soft motion-reduce:animate-none" />
            {t('chat.thinking')}
          </div>
        )}
      </div>
    </div>
  );

  const content = (
    <>
      {header}
      {body}
      {inputArea}
    </>
  );

  if (!isExpanded) {
    return <div className="flex h-full flex-col bg-panel">{content}</div>;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('chat.terminalTitle')}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setExpanded(false);
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#07070A]/95 backdrop-blur-md md:p-8"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden border-0 bg-panel shadow-2xl md:h-[90vh] md:w-[90vw] md:max-w-6xl md:rounded-2xl md:border md:border-white/10">
        {content}
      </div>
    </div>
  );
};

export default ChatPanel;
