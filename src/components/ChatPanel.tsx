import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Maximize2, Minimize2, Send, Square, Trash2, Zap } from 'lucide-react';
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
const MessageBubble: React.FC<{ message: ChatMessage; labelYou: string; labelAi: string }> = ({
  message,
  labelYou,
  labelAi,
}) => {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <span className="mb-1 px-1 text-[10px] font-medium uppercase tracking-[0.14em] text-text-tertiary">
        {isUser ? labelYou : labelAi}
      </span>
      <div
        className={`max-w-[92%] break-words rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-sm sm:max-w-[85%] ${
          message.error
            ? 'border border-accent-down/30 bg-accent-down/15 text-[13px] text-accent-down'
            : isUser
              ? 'rounded-br-md bg-accent-ai text-bg-base'
              : 'rounded-bl-md border border-border/70 bg-bg-hover/80 text-text-primary'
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

  // Kunci scroll body + Escape untuk tutup mod skrin penuh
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

  // Selepas tukar mod, pastikan mesej terbaharu kelihatan dan input sedia.
  useEffect(() => {
    if (!isExpanded) return;

    const timer = window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ block: 'end' });
      textareaRef.current?.focus();
    }, 80);

    return () => window.clearTimeout(timer);
  }, [isExpanded]);

  // Auto-resize textarea (min 48px, max 160px)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, 160);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > 160 ? 'auto' : 'hidden';
  }, [input, isExpanded]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    void sendMessage(text);
  };

  const suggestions = [t('chat.suggestion1'), t('chat.suggestion2'), t('chat.suggestion3')];

  const panel = (
    <div
      className={
        isExpanded
          ? 'flex h-[100dvh] w-full flex-col overflow-hidden bg-panel md:h-[min(90vh,860px)] md:max-w-5xl md:rounded-2xl md:border md:border-border md:shadow-2xl'
          : 'h-full flex flex-col bg-panel'
      }
    >
      {/* Header */}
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
          <span className="hidden items-center gap-1 rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2 py-0.5 font-mono text-[10px] text-accent-primary sm:flex">
            <Zap size={10} strokeWidth={2} />
            {coreNode === null ? '—' : coreNode}
            <span className="font-sans text-text-tertiary">{t('treasury.unit.credit')}</span>
          </span>
          <button
            type="button"
            onClick={() => setExpanded(!isExpanded)}
            title={isExpanded ? t('chat.minimize') : t('chat.expand')}
            aria-label={isExpanded ? t('chat.minimize') : t('chat.expand')}
            className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            onClick={clearMessages}
            title={t('chat.clear')}
            aria-label={t('chat.clear')}
            className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Senarai mesej */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-1 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-ai/25 bg-accent-ai/10 text-accent-ai">
              <Bot size={28} strokeWidth={1.6} />
            </div>
            <div className="mb-5 max-w-sm text-sm leading-relaxed text-text-secondary">
              {t('chat.empty')}
            </div>
            <div className="flex w-full max-w-sm flex-col gap-2.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => void sendMessage(s)}
                  disabled={isStreaming || noCredits}
                  className="rounded-xl border border-border/70 bg-bg-hover/60 px-4 py-3 text-left text-[13px] leading-relaxed text-text-primary transition-colors hover:border-border hover:bg-bg-hover disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              labelYou={t('chat.you')}
              labelAi={t('chat.assistant')}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Kredit tidak mencukupi */}
      {(creditError || noCredits) && (
        <div
          role="alert"
          className="mx-4 mb-2 flex items-start justify-between gap-2 rounded-xl border border-accent-down/40 bg-accent-down/10 p-3 text-xs text-accent-down md:mx-6"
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
      )}

      {/* Input */}
      <div className="border-t border-border p-3 md:p-4">
        <div className="flex items-end gap-2">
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
            className="min-h-[48px] max-h-40 flex-1 resize-none overflow-y-auto rounded-xl border border-border bg-base px-4 py-3 text-[15px] leading-relaxed text-text-primary outline-none transition-colors placeholder:text-text-tertiary focus:border-accent-ai disabled:opacity-60"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={stop}
              title={t('chat.stop')}
              aria-label={t('chat.stop')}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-down/20 text-accent-down transition-colors hover:bg-accent-down/30"
            >
              <Square size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || noCredits}
              title={t('chat.send')}
              aria-label={t('chat.send')}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-ai text-bg-base transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Send size={16} />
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

  if (!isExpanded) return panel;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('chat.title')}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setExpanded(false);
      }}
      className="fixed inset-0 z-[80] flex bg-black/75 backdrop-blur-sm md:items-center md:justify-center md:p-6"
    >
      {panel}
    </div>
  );
};

export default ChatPanel;
