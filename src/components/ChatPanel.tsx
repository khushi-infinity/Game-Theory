import React, { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import type { ChatMessage } from '../shared/protocol';
import { MAX_CHAT_LENGTH, QUICK_PROMPTS } from '../game/rules';

interface ChatPanelProps {
  activeChannel: 'match' | 'global';
  onSelectChannel: (channel: 'match' | 'global') => void;
  hasMatch: boolean;
  isPractice: boolean;
  myId: string | null;
  matchMessages: ChatMessage[];
  globalMessages: ChatMessage[];
  unreadMatch: number;
  unreadGlobal: number;
  onSend: (channel: 'match' | 'global', text: string) => boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function formatMessageTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatPanel({
  activeChannel,
  onSelectChannel,
  hasMatch,
  isPractice,
  myId,
  matchMessages,
  globalMessages,
  unreadMatch,
  unreadGlobal,
  onSend,
  mobileOpen = false,
  onCloseMobile,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = activeChannel === 'match' ? matchMessages : globalMessages;
  const inputDisabled = activeChannel === 'match' && !hasMatch;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeChannel, mobileOpen]);

  const submitMessage = (text: string) => {
    const ok = onSend(activeChannel, text);
    if (ok) {
      setDraft('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || inputDisabled) return;
    submitMessage(draft);
  };

  const panelContent = (
    <aside
      aria-label="Game chat"
      className="flex flex-col h-full doodle-lined border-l-[2.5px] border-[#1F1E1B]"
    >
      {/* Tab Switcher */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-3 border-b-2 border-[#1F1E1B] bg-[#FFFDF7] shrink-0">
        <div
          role="tablist"
          aria-label="Chat channels"
          className="flex items-center gap-2 flex-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeChannel === 'match'}
            onClick={() => onSelectChannel('match')}
            className={`flex-1 h-9 px-3 text-sm font-display font-semibold transition-colors whitespace-nowrap cursor-pointer border-2 border-[#1F1E1B] rounded-lg ${
              activeChannel === 'match'
                ? 'bg-[#FFE066] text-[#1F1E1B] shadow-[2px_2px_0_#1F1E1B]'
                : 'bg-white text-[#5C5952] hover:text-[#1F1E1B]'
            }`}
          >
            Room Chat
            {unreadMatch > 0 && activeChannel !== 'match' && (
              <span className="ml-1 font-mono-num text-xs text-[#B92626]">({unreadMatch})</span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeChannel === 'global'}
            onClick={() => onSelectChannel('global')}
            className={`flex-1 h-9 px-3 text-sm font-display font-semibold transition-colors whitespace-nowrap cursor-pointer border-2 border-[#1F1E1B] rounded-lg ${
              activeChannel === 'global'
                ? 'bg-[#FFE066] text-[#1F1E1B] shadow-[2px_2px_0_#1F1E1B]'
                : 'bg-white text-[#5C5952] hover:text-[#1F1E1B]'
            }`}
          >
            Global Chat
            {unreadGlobal > 0 && activeChannel !== 'global' && (
              <span className="ml-1 font-mono-num text-xs text-[#B92626]">({unreadGlobal})</span>
            )}
          </button>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close chat drawer"
            className="lg:hidden h-9 w-9 sketch-btn-sm bg-white inline-flex items-center justify-center text-[#1F1E1B] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-4 space-y-3 min-h-0">
        {activeChannel === 'match' && !hasMatch && (
          <div className="py-10 text-center space-y-1.5">
            <p className="font-display font-semibold text-base text-[#1F1E1B]">Waiting for a stranger…</p>
            <p className="text-sm text-[#5C5952] max-w-[240px] mx-auto">
              Private chat opens once you are matched. Hang out in Global Chat meanwhile!
            </p>
          </div>
        )}

        {activeChannel === 'global' && messages.length === 0 && (
          <div className="py-10 text-center space-y-1.5">
            <p className="font-display font-semibold text-base text-[#1F1E1B]">Say hi to the room!</p>
            <p className="text-sm text-[#5C5952] max-w-[240px] mx-auto">
              Chat with strangers everywhere before your next round.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          if (msg.system) {
            return (
              <div
                key={msg.id}
                className="py-1 px-2 text-center text-xs text-[#5C5952] italic leading-relaxed"
              >
                — {msg.text} —
              </div>
            );
          }

          const isMine = myId !== null && msg.senderId === myId;
          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div className="flex items-center gap-1.5 text-xs text-[#5C5952] mb-1 px-0.5">
                <span className="font-display font-semibold text-[#1F1E1B]">
                  {isMine ? 'You' : msg.senderHandle}
                </span>
                {msg.senderTrustRate !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[11px]">{msg.senderTrustRate}% trust</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[11px]">{formatMessageTime(msg.timestamp)}</span>
              </div>

              <div
                className={`max-w-[88%] px-3.5 py-2 text-base leading-snug break-words border-2 border-[#1F1E1B] shadow-[2px_2px_0_#1F1E1B] ${
                  isMine
                    ? 'bg-[#D8F8EC] text-[#1F1E1B] rounded-2xl rounded-br-sm'
                    : 'bg-white text-[#1F1E1B] rounded-2xl rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts during live matches */}
      {activeChannel === 'match' && hasMatch && !isPractice && (
        <div className="px-3.5 pt-2.5 pb-1.5 flex flex-wrap gap-1.5 border-t-2 border-dashed border-[#1F1E1B]/20 bg-[#FFFDF7]/90 shrink-0">
          {QUICK_PROMPTS.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => submitMessage(phrase)}
              className="text-xs px-2.5 py-1 rounded-full bg-white hover:bg-[#FFE066] border-[1.5px] border-[#1F1E1B] text-[#1F1E1B] transition-colors cursor-pointer"
            >
              {phrase}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t-2 border-[#1F1E1B] bg-[#FFFDF7] shrink-0"
      >
        <div className="flex items-center gap-2">
          <label htmlFor={`chat-input-${activeChannel}`} className="sr-only">
            {activeChannel === 'match' ? 'Message your opponent' : 'Message the global lounge'}
          </label>
          <input
            id={`chat-input-${activeChannel}`}
            type="text"
            maxLength={MAX_CHAT_LENGTH}
            disabled={inputDisabled}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              inputDisabled
                ? 'Waiting for a match…'
                : activeChannel === 'match'
                  ? isPractice
                    ? 'Jot a note…'
                    : 'Talk strategy…'
                  : 'Say something to everyone…'
            }
            className="flex-1 h-10 px-3.5 rounded-lg bg-white border-2 border-[#1F1E1B] text-base text-[#1F1E1B] placeholder:text-[#8E8A80] disabled:opacity-50 focus:outline-none focus:bg-[#FFF9DB] transition-colors"
          />
          <button
            type="submit"
            disabled={inputDisabled || !draft.trim()}
            aria-label="Send message"
            className="h-10 w-10 shrink-0 sketch-btn-sm bg-[#FFE066] hover:bg-[#FFD43B] disabled:bg-[#E8E2D2] disabled:shadow-none inline-flex items-center justify-center text-[#1F1E1B] cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        {draft.length > MAX_CHAT_LENGTH - 40 && (
          <div className="mt-1 text-right text-[11px] font-mono-num text-[#5C5952]">
            {draft.length}/{MAX_CHAT_LENGTH}
          </div>
        )}
      </form>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block w-[360px] xl:w-[390px] shrink-0 h-full">
        {panelContent}
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex justify-end bg-[#1F1E1B]/45" onClick={onCloseMobile}>
          <div
            className="w-full max-w-sm h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {panelContent}
          </div>
        </div>
      )}
    </>
  );
}
