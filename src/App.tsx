import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { useGameClient } from './hooks/useGameClient';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { GameTable } from './components/GameTable';
import { ChatPanel } from './components/ChatPanel';
import { RulesModal } from './components/RulesModal';
import { GlobalStatsModal } from './components/GlobalStatsModal';

export default function App() {
  const client = useGameClient();
  const [screen, setScreen] = useState<'title' | 'arena'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1' ? 'arena' : 'title';
    }
    return 'title';
  });
  const [chatChannel, setChatChannel] = useState<'match' | 'global'>('global');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  const [unreadMatch, setUnreadMatch] = useState(0);
  const [unreadGlobal, setUnreadGlobal] = useState(0);
  const prevMatchLenRef = useRef(0);
  const prevGlobalLenRef = useRef(0);
  const autostartedRef = useRef(false);

  useEffect(() => {
    document.body.dataset.state = screen === 'title' ? 'title' : 'playing';
  }, [screen]);

  useEffect(() => {
    if (
      screen === 'arena' &&
      !autostartedRef.current &&
      client.connection === 'connected' &&
      !client.match &&
      !client.queued
    ) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        autostartedRef.current = true;
        client.joinQueue();
      }
    }
  }, [screen, client]);

  useEffect(() => {
    if (client.match) {
      setChatChannel('match');
      setUnreadMatch(0);
    }
  }, [client.match?.roomId]);

  useEffect(() => {
    if (client.matchChat.length > prevMatchLenRef.current) {
      const diff = client.matchChat.length - prevMatchLenRef.current;
      if (chatChannel !== 'match') {
        setUnreadMatch((n) => n + diff);
      }
    }
    prevMatchLenRef.current = client.matchChat.length;
  }, [client.matchChat.length, chatChannel]);

  useEffect(() => {
    if (client.globalChat.length > prevGlobalLenRef.current) {
      const diff = client.globalChat.length - prevGlobalLenRef.current;
      if (chatChannel !== 'global') {
        setUnreadGlobal((n) => n + diff);
      }
    }
    prevGlobalLenRef.current = client.globalChat.length;
  }, [client.globalChat.length, chatChannel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'm' || e.key === 'M') {
        client.toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [client]);

  const handlePlayFromTitle = useCallback(() => {
    setScreen('arena');
    client.joinQueue();
  }, [client]);

  const handleReturnTitle = useCallback(() => {
    if (client.queued) client.leaveQueue();
    if (client.match) client.leaveMatch();
    setMobileChatOpen(false);
    setScreen('title');
  }, [client]);

  const handleSelectChannel = useCallback((channel: 'match' | 'global') => {
    setChatChannel(channel);
    if (channel === 'match') setUnreadMatch(0);
    if (channel === 'global') setUnreadGlobal(0);
  }, []);

  const totalUnread = unreadMatch + unreadGlobal;

  return (
    <div className="h-full w-full bg-[#FAF6EC] text-[#1F1E1B]">
      {screen === 'title' ? (
        <TitleScreen
          stats={client.stats}
          onPlay={handlePlayFromTitle}
          onOpenRules={() => setRulesOpen(true)}
          onOpenStats={() => setStatsOpen(true)}
        />
      ) : (
        <div className="h-screen w-full flex flex-col overflow-hidden">
          <TopBar
            player={client.player}
            stats={client.stats}
            connection={client.connection}
            muted={client.muted}
            onToggleMute={client.toggleMute}
            onOpenRules={() => setRulesOpen(true)}
            onOpenStats={() => setStatsOpen(true)}
            onReturnTitle={handleReturnTitle}
          />

          {client.notice && (
            <div
              role="status"
              className="shrink-0 px-4 sm:px-6 py-2 bg-[#FFE066] border-b-2 border-[#1F1E1B] flex items-center justify-between gap-3 text-sm font-medium text-[#1F1E1B]"
            >
              <span>{client.notice}</span>
              <button
                type="button"
                onClick={client.dismissNotice}
                aria-label="Dismiss notice"
                className="p-0.5 hover:opacity-70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <main className="flex-1 min-h-0 flex relative overflow-hidden">
            <GameTable
              player={client.player}
              stats={client.stats}
              queued={client.queued}
              queueJoinedAt={client.queueJoinedAt}
              match={client.match}
              onJoinQueue={client.joinQueue}
              onLeaveQueue={client.leaveQueue}
              onSubmitMove={client.submitMove}
              onRequestRematch={client.requestRematch}
              onLeaveMatch={client.leaveMatch}
              onStartPractice={client.startPractice}
            />

            <ChatPanel
              activeChannel={chatChannel}
              onSelectChannel={handleSelectChannel}
              hasMatch={client.match !== null}
              isPractice={Boolean(client.match?.isPractice)}
              myId={client.player?.id ?? null}
              matchMessages={client.matchChat}
              globalMessages={client.globalChat}
              unreadMatch={unreadMatch}
              unreadGlobal={unreadGlobal}
              onSend={client.sendChat}
              mobileOpen={mobileChatOpen}
              onCloseMobile={() => setMobileChatOpen(false)}
            />

            {!mobileChatOpen && (
              <button
                type="button"
                onClick={() => {
                  setMobileChatOpen(true);
                  if (chatChannel === 'match') setUnreadMatch(0);
                  if (chatChannel === 'global') setUnreadGlobal(0);
                }}
                aria-label="Open chat panel"
                className="lg:hidden fixed bottom-5 right-5 z-30 h-12 px-5 sketch-btn bg-[#FFE066] hover:bg-[#FFD43B] text-[#1F1E1B] font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Chat
                {totalUnread > 0 && (
                  <span className="font-mono-num text-xs bg-[#1F1E1B] text-[#FFE066] rounded-full px-1.5 py-0.5 leading-none">
                    {totalUnread}
                  </span>
                )}
              </button>
            )}
          </main>
        </div>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <GlobalStatsModal open={statsOpen} stats={client.stats} onClose={() => setStatsOpen(false)} />
    </div>
  );
}
