import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveMatchState,
  ChatMessage,
  Choice,
  ClientMessage,
  GlobalStats,
  PlayerSummary,
  PracticeBotStrategy,
  ServerMessage,
} from '../shared/protocol';
import {
  DEFAULT_POT,
  ROUND_DURATION_MS,
  choosePracticeBotMove,
  createEmptyGlobalStats,
  getRelativeOutcome,
  resolveRound,
  sanitizeChatText,
  sanitizeHandle,
} from '../game/rules';
import { soundEngine } from '../utils/audio';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting';

function appendUniqueMessage(list: ChatMessage[], msg: ChatMessage, maxLen: number): ChatMessage[] {
  if (list.some((existing) => existing.id === msg.id)) {
    return list;
  }
  return [...list, msg].slice(-maxLen);
}

const PRACTICE_BOT_NAMES: Record<PracticeBotStrategy, string> = {
  tit_for_tat: 'Practice Bot (Tit-for-Tat)',
  always_split: 'Practice Bot (Always Split)',
  grim_trigger: 'Practice Bot (Grim Trigger)',
  random: 'Practice Bot (55/45 Mix)',
};

export function useGameClient() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingHandleRef = useRef<string | null>(null);
  const practiceHistoryRef = useRef<Choice[]>([]);
  const practiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const practiceLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [player, setPlayer] = useState<PlayerSummary | null>(null);
  const [stats, setStats] = useState<GlobalStats>(() => createEmptyGlobalStats());
  const [queued, setQueued] = useState(false);
  const [queueJoinedAt, setQueueJoinedAt] = useState<number | null>(null);
  const [match, setMatch] = useState<ActiveMatchState | null>(null);
  const [matchChat, setMatchChat] = useState<ChatMessage[]>([]);
  const [globalChat, setGlobalChat] = useState<ChatMessage[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());

  const showNotice = useCallback((message: string) => {
    setNotice(message);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  const sendWs = useCallback((payload: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const clearPracticeTimers = useCallback(() => {
    if (practiceTimerRef.current) {
      clearTimeout(practiceTimerRef.current);
      practiceTimerRef.current = null;
    }
    if (practiceLockTimerRef.current) {
      clearTimeout(practiceLockTimerRef.current);
      practiceLockTimerRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnection('connected');
      if (pendingHandleRef.current) {
        ws.send(JSON.stringify({ type: 'set_handle', handle: pendingHandleRef.current } satisfies ClientMessage));
      }
    };

    ws.onmessage = (event) => {
      let data: ServerMessage;
      try {
        data = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }

      switch (data.type) {
        case 'welcome':
          setPlayer(data.player);
          setStats(data.stats);
          setGlobalChat(data.globalChat);
          setQueued(data.queueJoinedAt !== null);
          setQueueJoinedAt(data.queueJoinedAt);
          if (pendingHandleRef.current && data.player.handle !== pendingHandleRef.current) {
            ws.send(JSON.stringify({ type: 'set_handle', handle: pendingHandleRef.current } satisfies ClientMessage));
          }
          break;

        case 'player_updated':
          setPlayer(data.player);
          break;

        case 'stats_updated':
          setStats(data.stats);
          break;

        case 'queue_status':
          setQueued(data.queued);
          setQueueJoinedAt(data.queueJoinedAt);
          setStats((prev) => ({ ...prev, queueCount: data.queueCount }));
          break;

        case 'match_started':
          clearPracticeTimers();
          setMatch(data.match);
          setMatchChat(data.matchChat);
          setQueued(false);
          setQueueJoinedAt(null);
          soundEngine.playMatchFound();
          break;

        case 'match_updated':
          setMatch((prev) => {
            if (prev && prev.phase === 'negotiating' && data.match.phase === 'reveal' && data.match.reveal) {
              soundEngine.playRevealOutcome(data.match.reveal.outcome);
            }
            return data.match;
          });
          break;

        case 'match_closed':
          setMatch(null);
          setMatchChat([]);
          showNotice(data.reason);
          break;

        case 'chat_message':
          if (data.message.channel === 'global') {
            setGlobalChat((prev) => appendUniqueMessage(prev, data.message, 60));
          } else {
            setMatchChat((prev) => appendUniqueMessage(prev, data.message, 100));
            if (!data.message.system) {
              soundEngine.playChatPing();
            }
          }
          break;

        case 'error':
          showNotice(data.message);
          break;

        case 'pong':
          break;
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      setConnection('reconnecting');
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        connect();
      }, 1500);
    };

    ws.onerror = () => {
      // Closed event triggers reconnect
    };
  }, [clearPracticeTimers, showNotice]);

  useEffect(() => {
    connect();
    return () => {
      clearPracticeTimers();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [clearPracticeTimers, connect]);

  // Also fetch initial stats quickly via HTTP so Title Screen shows real stats immediately
  useEffect(() => {
    let active = true;
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GlobalStats | null) => {
        if (active && data) {
          setStats((prev) => (prev.totalRounds === 0 && prev.onlineCount === 0 ? data : prev));
        }
      })
      .catch(() => {
        // WS will supply stats
      });
    return () => {
      active = false;
    };
  }, []);

  const updateHandle = useCallback(
    (rawHandle: string) => {
      const cleaned = sanitizeHandle(rawHandle, player?.handle ?? 'Player');
      pendingHandleRef.current = cleaned;
      try {
        window.localStorage.setItem('split_steal_handle', cleaned);
      } catch {
        // ignore
      }
      sendWs({ type: 'set_handle', handle: cleaned });
      setPlayer((prev) => (prev ? { ...prev, handle: cleaned } : prev));
    },
    [player?.handle, sendWs],
  );

  const joinQueue = useCallback(() => {
    clearPracticeTimers();
    setMatch(null);
    setMatchChat([]);
    setQueued(true);
    setQueueJoinedAt(Date.now());
    sendWs({ type: 'join_queue' });
  }, [clearPracticeTimers, sendWs]);

  const leaveQueue = useCallback(() => {
    setQueued(false);
    setQueueJoinedAt(null);
    sendWs({ type: 'leave_queue' });
  }, [sendWs]);

  const submitMove = useCallback(
    (choice: Choice) => {
      if (!match || match.phase !== 'negotiating' || match.myChoice !== null) return;
      soundEngine.playLockMove();

      if (match.isPractice) {
        const strategy = match.practiceStrategy ?? 'tit_for_tat';
        const botChoice = choosePracticeBotMove(strategy, practiceHistoryRef.current);
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                myChoice: choice,
              }
            : prev,
        );

        practiceTimerRef.current = setTimeout(() => {
          const result = resolveRound(choice, botChoice, match.pot);
          practiceHistoryRef.current = [...practiceHistoryRef.current, choice];
          const outcome = getRelativeOutcome(choice, botChoice);
          soundEngine.playRevealOutcome(outcome);

          setMatch((prev) => {
            if (!prev || !prev.isPractice) return prev;
            return {
              ...prev,
              phase: 'reveal',
              opponent: { ...prev.opponent, hasLocked: true },
              myPoints: prev.myPoints + result.payoffA,
              opponentPoints: prev.opponentPoints + result.payoffB,
              reveal: {
                roundNumber: prev.roundNumber,
                pot: prev.pot,
                myChoice: choice,
                opponentChoice: botChoice,
                myPayoff: result.payoffA,
                opponentPayoff: result.payoffB,
                outcome,
                globalTrustAfter: stats.trustRate,
                isPractice: true,
              },
            };
          });

          setMatchChat((prev) =>
            appendUniqueMessage(
              prev,
              {
                id: `practice-${Date.now()}`,
                channel: 'match',
                senderId: 'system',
                senderHandle: 'Practice',
                senderTrustRate: null,
                text: `Practice round settled: You played ${choice.toUpperCase()} (+${result.payoffA}), bot played ${botChoice.toUpperCase()} (+${result.payoffB}). Global Trust is unchanged.`,
                timestamp: Date.now(),
                system: true,
              },
              100,
            ),
          );
        }, 650);
        return;
      }

      // Optimistically mark locked until server confirms
      setMatch((prev) => (prev ? { ...prev, myChoice: choice } : prev));
      sendWs({
        type: 'submit_move',
        roomId: match.roomId,
        roundNumber: match.roundNumber,
        choice,
      });
    },
    [match, sendWs, stats.trustRate],
  );

  const startPractice = useCallback(
    (strategy: PracticeBotStrategy = 'tit_for_tat') => {
      if (queued) {
        sendWs({ type: 'leave_queue' });
        setQueued(false);
        setQueueJoinedAt(null);
      }
      if (match && !match.isPractice) {
        sendWs({ type: 'leave_match', roomId: match.roomId });
      }
      clearPracticeTimers();
      practiceHistoryRef.current = [];
      const now = Date.now();
      const practiceMatch: ActiveMatchState = {
        roomId: 'practice',
        roundNumber: 1,
        pot: DEFAULT_POT,
        phase: 'negotiating',
        deadlineAt: now + ROUND_DURATION_MS,
        durationMs: ROUND_DURATION_MS,
        opponent: {
          id: 'practice-bot',
          handle: PRACTICE_BOT_NAMES[strategy],
          trustRate: strategy === 'always_split' ? 100 : null,
          hasLocked: false,
          wantsRematch: false,
          connected: true,
        },
        myChoice: null,
        myPoints: 0,
        opponentPoints: 0,
        wantsRematch: false,
        reveal: null,
        isPractice: true,
        practiceStrategy: strategy,
      };
      setMatch(practiceMatch);
      setMatchChat([
        {
          id: `practice-intro-${now}`,
          channel: 'match',
          senderId: 'system',
          senderHandle: 'Practice',
          senderTrustRate: null,
          text: `Unranked solo practice against ${PRACTICE_BOT_NAMES[strategy]}. This does not affect Global Trust scores.`,
          timestamp: now,
          system: true,
        },
      ]);
      soundEngine.playMatchFound();

      practiceLockTimerRef.current = setTimeout(() => {
        setMatch((prev) =>
          prev && prev.isPractice && prev.phase === 'negotiating'
            ? { ...prev, opponent: { ...prev.opponent, hasLocked: true } }
            : prev,
        );
      }, 2400);
    },
    [clearPracticeTimers, match, queued, sendWs],
  );

  const requestRematch = useCallback(() => {
    if (!match) return;
    if (match.isPractice) {
      clearPracticeTimers();
      const now = Date.now();
      const strategy = match.practiceStrategy ?? 'tit_for_tat';
      setMatch((prev) =>
        prev
          ? {
              ...prev,
              roundNumber: prev.roundNumber + 1,
              phase: 'negotiating',
              deadlineAt: now + ROUND_DURATION_MS,
              durationMs: ROUND_DURATION_MS,
              myChoice: null,
              wantsRematch: false,
              opponent: { ...prev.opponent, hasLocked: false, wantsRematch: false },
              reveal: null,
            }
          : prev,
      );
      practiceLockTimerRef.current = setTimeout(() => {
        setMatch((prev) =>
          prev && prev.isPractice && prev.phase === 'negotiating'
            ? { ...prev, opponent: { ...prev.opponent, hasLocked: true } }
            : prev,
        );
      }, 1800);
      setMatchChat((prev) =>
        appendUniqueMessage(
          prev,
          {
            id: `practice-r-${now}`,
            channel: 'match',
            senderId: 'system',
            senderHandle: 'Practice',
            senderTrustRate: null,
            text: `Next practice round against ${PRACTICE_BOT_NAMES[strategy]}.`,
            timestamp: now,
            system: true,
          },
          100,
        ),
      );
      return;
    }

    setMatch((prev) => (prev ? { ...prev, wantsRematch: true } : prev));
    sendWs({ type: 'request_rematch', roomId: match.roomId });
  }, [clearPracticeTimers, match, sendWs]);

  const leaveMatch = useCallback(() => {
    clearPracticeTimers();
    if (match && !match.isPractice) {
      sendWs({ type: 'leave_match', roomId: match.roomId });
    }
    setMatch(null);
    setMatchChat([]);
  }, [clearPracticeTimers, match, sendWs]);

  const sendChat = useCallback(
    (channel: 'match' | 'global', rawText: string) => {
      const text = sanitizeChatText(rawText);
      if (!text) return false;

      if (channel === 'match' && match?.isPractice) {
        const now = Date.now();
        setMatchChat((prev) =>
          appendUniqueMessage(
            prev,
            {
              id: `local-${now}`,
              channel: 'match',
              senderId: player?.id ?? 'me',
              senderHandle: player?.handle ?? 'You',
              senderTrustRate: player?.trustRate ?? null,
              text,
              timestamp: now,
            },
            100,
          ),
        );
        return true;
      }

      if (channel === 'match' && !match) {
        return false;
      }

      sendWs({
        type: 'chat_send',
        channel,
        roomId: channel === 'match' ? match?.roomId : undefined,
        text,
      });
      return true;
    },
    [match, player?.handle, player?.id, player?.trustRate, sendWs],
  );

  const toggleMute = useCallback(() => {
    setMuted(soundEngine.toggleMute());
  }, []);

  return {
    connection,
    player,
    stats,
    queued,
    queueJoinedAt,
    match,
    matchChat,
    globalChat,
    notice,
    muted,
    updateHandle,
    joinQueue,
    leaveQueue,
    submitMove,
    startPractice,
    requestRematch,
    leaveMatch,
    sendChat,
    toggleMute,
    dismissNotice: () => setNotice(null),
  };
}
