import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Square, Trash2 } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useChat } from '../hooks/useChat';
import type { ChatMessage } from '../types/chat';

/** Gelembung satu mesej */
const MessageBubble: React.FC<{ message: ChatMessage; labelYou: string; labelAi: string }> = ({
  message,
  labelYou,
  labelAi,
}) => {
  const isUser = message.role === 'user';

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <span className="text-[10px] uppercase text-text-tertiary mb-0.5 px-1">
        {isUser ? labelYou : labelAi}
      </span>
      <div
        className={`max-w-[90%] rounded-md px-3 py-3 text-sm whitespace-pre-wrap break-words ${
          message.error
            ? 'bg-accent-down/15 text-accent-down border border-accent-down/30'
            : isUser
              ? 'bg-accent-ai text-bg-base'
              : 'bg-bg-hover text-text-primary'
        }`}
      >
        {message.content || (message.streaming ? '…' : '')}
        {message.streaming && message.content && (
          <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-current align-middle animate-pulse-soft motion-reduce:animate-none" />
        )}
      </div>
    </div>
  );
};

export const ChatPanel: React.FC = () => {
  const { t } = useLangStore();
  const { messages, isStreaming, sendMessage, stop, clearMessages } = useChat();
  const [input, setInput] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll ke bawah bila ada mesej/token baharu
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    void sendMessage(text);
  };

  const suggestions = [t('chat.suggestion1'), t('chat.suggestion2'), t('chat.suggestion3')];

  return (
    <div className="h-full flex flex-col bg-panel">
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Bot size={16} className="text-accent-ai" />
          <span className="font-semibold text-sm">{t('chat.title')}</span>
        </div>
        <button
          onClick={clearMessages}
          title={t('chat.clear')}
          className="p-1.5 rounded hover:bg-bg-hover transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Senarai mesej */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <Bot size={40} className="text-text-tertiary mb-3" />
            <div className="text-sm text-text-secondary mb-4">{t('chat.empty')}</div>
            <div className="flex flex-col gap-3 w-full">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => void sendMessage(s)}
                  disabled={isStreaming}
                  className="text-left text-xs px-3 py-3 rounded-md bg-border/30 hover:bg-border/60 text-text-primary transition-colors disabled:opacity-50"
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

      {/* Input */}
      <div className="p-4 border-t border-border">
        <div className="flex items-end space-x-2">
          <textarea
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
            disabled={isStreaming}
            className="flex-1 resize-none bg-base border border-border rounded-md px-3 py-3 text-sm outline-none focus:border-accent-ai disabled:opacity-60"
          />

          {isStreaming ? (
            <button
              onClick={stop}
              title={t('chat.stop')}
              className="p-3 rounded-md bg-accent-down/20 text-accent-down hover:bg-accent-down/30 transition-colors"
            >
              <Square size={16} />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              title={t('chat.send')}
              className="p-3 rounded-md bg-accent-ai text-bg-base hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              <Send size={16} />
            </button>
          )}
        </div>
        {isStreaming && (
          <div className="text-xs text-text-secondary mt-2">{t('chat.thinking')}</div>
        )}
      </div>
    </div>
  );
};
