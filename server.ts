import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type {
  ActiveMatchState,
  ChatMessage,
  Choice,
  ClientMessage,
  GlobalStats,
  PlayerSummary,
  ResolvedChoice,
  ServerMessage,
} from './src/shared/protocol';
import {
  DEFAULT_POT,
  MAX_GLOBAL_CHAT,
  MAX_MATCH_CHAT,
  ROUND_DURATION_MS,
  calculateTrustRate,
  checkRateLimit,
  createEmptyGlobalStats,
  generateDefaultHandle,
  getRelativeOutcome,
  popMatchPair,
  recordGlobalRound,
  resolveRound,
  sanitizeChatText,
  sanitizeHandle,
} from './src/game/rules';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATS_FILE = path.resolve(DATA_DIR, 'global-stats.json');
const MAX_WS_PAYLOAD_BYTES = 4096;

interface ClientSession {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
  handle: string;
  splits: number;
  steals: number;
  points: number;
  queueJoinedAt: number | null;
  roomId: string | null;
  chatRateHistory: number[];
}

interface RoomState {
  id: string;
  playerAId: string;
  playerBId: string;
  handleA: string;
  handleB: string;
  pointsA: number;
  pointsB: number;
  roundNumber: number;
  pot: number;
  phase: 'negotiating' | 'reveal';
  deadlineAt: number;
  durationMs: number;
  choiceA: Choice | null;
  choiceB: Choice | null;
  wantsRematchA: boolean;
  wantsRematchB: boolean;
  resolvedA: ResolvedChoice | null;
  resolvedB: ResolvedChoice | null;
  payoffA: number;
  payoffB: number;
  globalTrustAfter: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  chat: ChatMessage[];
}

function loadGlobalStats(): GlobalStats {
  try {
    if (!fs.existsSync(STATS_FILE)) {
      return createEmptyGlobalStats();
    }
    const raw = fs.readFileSync(STATS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<GlobalStats>;
    const base = createEmptyGlobalStats();
    return {
      totalRounds: Number(parsed.totalRounds) || 0,
      totalDecisions: Number(parsed.totalDecisions) || 0,
      totalSplits: Number(parsed.totalSplits) || 0,
      totalSteals: Number(parsed.totalSteals) || 0,
      mutualSplits: Number(parsed.mutualSplits) || 0,
      mutualSteals: Number(parsed.mutualSteals) || 0,
      oneStole: Number(parsed.oneStole) || 0,
      timeouts: Number(parsed.timeouts) || 0,
      trustRate:
        typeof parsed.trustRate === 'number'
          ? parsed.trustRate
          : calculateTrustRate(Number(parsed.totalSplits) || 0, Number(parsed.totalSteals) || 0),
      recentOutcomes: Array.isArray(parsed.recentOutcomes) ? parsed.recentOutcomes.slice(0, 24) : base.recentOutcomes,
      trustTrend: Array.isArray(parsed.trustTrend) ? parsed.trustTrend.slice(-20) : base.trustTrend,
      onlineCount: 0,
      queueCount: 0,
      activeMatchCount: 0,
    };
  } catch {
    return createEmptyGlobalStats();
  }
}

function saveGlobalStats(stats: GlobalStats): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const persisted = {
      ...stats,
      onlineCount: 0,
      queueCount: 0,
      activeMatchCount: 0,
    };
    const tmpPath = `${STATS_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(persisted, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STATS_FILE);
  } catch (err) {
    console.error('Failed to persist global stats:', err);
  }
}

const clients = new Map<string, ClientSession>();
const rooms = new Map<string, RoomState>();
let queue: string[] = [];
let globalChat: ChatMessage[] = [];
let globalStats: GlobalStats = loadGlobalStats();

function toPlayerSummary(client: ClientSession): PlayerSummary {
  return {
    id: client.id,
    handle: client.handle,
    splits: client.splits,
    steals: client.steals,
    points: client.points,
    trustRate: calculateTrustRate(client.splits, client.steals),
  };
}

function getLiveStats(): GlobalStats {
  return {
    ...globalStats,
    onlineCount: clients.size,
    queueCount: queue.length,
    activeMatchCount: rooms.size,
  };
}

function send(ws: WebSocket, payload: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(payload: ServerMessage): void {
  const encoded = JSON.stringify(payload);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

function broadcastStats(): void {
  broadcast({ type: 'stats_updated', stats: getLiveStats() });
}

function buildMatchStateFor(room: RoomState, viewerId: string): ActiveMatchState {
  const isA = viewerId === room.playerAId;
  const oppId = isA ? room.playerBId : room.playerAId;
  const oppClient = clients.get(oppId);
  const myChoice = isA ? room.choiceA : room.choiceB;
  const oppChoice = isA ? room.choiceB : room.choiceA;

  const reveal =
    room.phase === 'reveal' && room.resolvedA && room.resolvedB
      ? {
          roundNumber: room.roundNumber,
          pot: room.pot,
          myChoice: isA ? room.resolvedA : room.resolvedB,
          opponentChoice: isA ? room.resolvedB : room.resolvedA,
          myPayoff: isA ? room.payoffA : room.payoffB,
          opponentPayoff: isA ? room.payoffB : room.payoffA,
          outcome: getRelativeOutcome(
            isA ? room.resolvedA : room.resolvedB,
            isA ? room.resolvedB : room.resolvedA,
          ),
          globalTrustAfter: room.globalTrustAfter,
          isPractice: false,
        }
      : null;

  return {
    roomId: room.id,
    roundNumber: room.roundNumber,
    pot: room.pot,
    phase: room.phase,
    deadlineAt: room.deadlineAt,
    durationMs: room.durationMs,
    opponent: {
      id: oppId,
      handle: oppClient ? oppClient.handle : isA ? room.handleB : room.handleA,
      trustRate: oppClient ? calculateTrustRate(oppClient.splits, oppClient.steals) : null,
      // Strict secrecy: never expose opponent choice before reveal phase
      hasLocked: oppChoice !== null,
      wantsRematch: isA ? room.wantsRematchB : room.wantsRematchA,
      connected: Boolean(oppClient && oppClient.roomId === room.id),
    },
    myChoice,
    myPoints: isA ? room.pointsA : room.pointsB,
    opponentPoints: isA ? room.pointsB : room.pointsA,
    wantsRematch: isA ? room.wantsRematchA : room.wantsRematchB,
    reveal,
    isPractice: false,
  };
}

function sendMatchUpdate(room: RoomState): void {
  const clientA = clients.get(room.playerAId);
  const clientB = clients.get(room.playerBId);
  if (clientA && clientA.roomId === room.id) {
    send(clientA.ws, { type: 'match_updated', match: buildMatchStateFor(room, clientA.id) });
  }
  if (clientB && clientB.roomId === room.id) {
    send(clientB.ws, { type: 'match_updated', match: buildMatchStateFor(room, clientB.id) });
  }
}

function clearRoomTimer(room: RoomState): void {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

function appendSystemMatchMessage(room: RoomState, text: string): void {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    channel: 'match',
    senderId: 'system',
    senderHandle: 'Table',
    senderTrustRate: null,
    text,
    timestamp: Date.now(),
    system: true,
  };
  room.chat = [...room.chat, msg].slice(-MAX_MATCH_CHAT);
  const clientA = clients.get(room.playerAId);
  const clientB = clients.get(room.playerBId);
  if (clientA && clientA.roomId === room.id) send(clientA.ws, { type: 'chat_message', message: msg });
  if (clientB && clientB.roomId === room.id) send(clientB.ws, { type: 'chat_message', message: msg });
}

function scheduleRoomTimer(room: RoomState): void {
  clearRoomTimer(room);
  const delay = Math.max(250, room.deadlineAt - Date.now());
  room.timer = setTimeout(() => {
    resolveRoomRound(room.id);
  }, delay);
}

function resolveRoomRound(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room || room.phase !== 'negotiating') return;

  clearRoomTimer(room);

  const resolvedA: ResolvedChoice = room.choiceA ?? 'timeout';
  const resolvedB: ResolvedChoice = room.choiceB ?? 'timeout';
  const result = resolveRound(resolvedA, resolvedB, room.pot);

  room.phase = 'reveal';
  room.resolvedA = resolvedA;
  room.resolvedB = resolvedB;
  room.payoffA = result.payoffA;
  room.payoffB = result.payoffB;
  room.pointsA += result.payoffA;
  room.pointsB += result.payoffB;

  const clientA = clients.get(room.playerAId);
  const clientB = clients.get(room.playerBId);
  if (clientA) {
    if (resolvedA === 'split') clientA.splits += 1;
    if (resolvedA === 'steal') clientA.steals += 1;
    clientA.points += result.payoffA;
    room.handleA = clientA.handle;
    send(clientA.ws, { type: 'player_updated', player: toPlayerSummary(clientA) });
  }
  if (clientB) {
    if (resolvedB === 'split') clientB.splits += 1;
    if (resolvedB === 'steal') clientB.steals += 1;
    clientB.points += result.payoffB;
    room.handleB = clientB.handle;
    send(clientB.ws, { type: 'player_updated', player: toPlayerSummary(clientB) });
  }

  globalStats = recordGlobalRound(globalStats, {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    playerAHandle: room.handleA,
    playerBHandle: room.handleB,
    choiceA: resolvedA,
    choiceB: resolvedB,
    payoffA: result.payoffA,
    payoffB: result.payoffB,
    outcome: result.outcome,
  });
  room.globalTrustAfter = globalStats.trustRate;
  saveGlobalStats(globalStats);

  sendMatchUpdate(room);
  broadcastStats();

  const summary =
    result.outcome === 'mutual_split'
      ? `Both split the pot (+${result.payoffA} each).`
      : result.outcome === 'a_stole'
        ? `${room.handleA} stole the pot (+${result.payoffA} / 0).`
        : result.outcome === 'b_stole'
          ? `${room.handleB} stole the pot (0 / +${result.payoffB}).`
          : result.outcome === 'mutual_steal'
            ? 'Both chose Steal (0 each).'
            : 'Round ended on timer.';
  appendSystemMatchMessage(room, summary);
}

function tryMatchPlayers(): void {
  // Shuffle lightly when >2 are queued so matchmaking feels random worldwide
  if (queue.length > 2) {
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
  }

  while (true) {
    const { pair, remaining } = popMatchPair(queue, (id) => {
      const c = clients.get(id);
      return Boolean(c && c.ws.readyState === WebSocket.OPEN && c.roomId === null);
    });
    queue = remaining;
    if (!pair) break;

    const [idA, idB] = pair;
    const clientA = clients.get(idA);
    const clientB = clients.get(idB);
    if (!clientA || !clientB) continue;

    clientA.queueJoinedAt = null;
    clientB.queueJoinedAt = null;

    const roomId = crypto.randomUUID();
    const now = Date.now();
    const introMsg: ChatMessage = {
      id: crypto.randomUUID(),
      channel: 'match',
      senderId: 'system',
      senderHandle: 'Table',
      senderTrustRate: null,
      text: `Round 1 begins — ${clientA.handle} vs ${clientB.handle}. Negotiate before locking your move.`,
      timestamp: now,
      system: true,
    };

    const room: RoomState = {
      id: roomId,
      playerAId: clientA.id,
      playerBId: clientB.id,
      handleA: clientA.handle,
      handleB: clientB.handle,
      pointsA: 0,
      pointsB: 0,
      roundNumber: 1,
      pot: DEFAULT_POT,
      phase: 'negotiating',
      deadlineAt: now + ROUND_DURATION_MS,
      durationMs: ROUND_DURATION_MS,
      choiceA: null,
      choiceB: null,
      wantsRematchA: false,
      wantsRematchB: false,
      resolvedA: null,
      resolvedB: null,
      payoffA: 0,
      payoffB: 0,
      globalTrustAfter: globalStats.trustRate,
      timer: null,
      chat: [introMsg],
    };

    rooms.set(roomId, room);
    clientA.roomId = roomId;
    clientB.roomId = roomId;

    scheduleRoomTimer(room);

    send(clientA.ws, {
      type: 'queue_status',
      queued: false,
      queueJoinedAt: null,
      queueCount: queue.length,
    });
    send(clientB.ws, {
      type: 'queue_status',
      queued: false,
      queueJoinedAt: null,
      queueCount: queue.length,
    });

    send(clientA.ws, {
      type: 'match_started',
      match: buildMatchStateFor(room, clientA.id),
      matchChat: room.chat,
    });
    send(clientB.ws, {
      type: 'match_started',
      match: buildMatchStateFor(room, clientB.id),
      matchChat: room.chat,
    });
  }

  broadcastStats();
}

function removeFromQueue(client: ClientSession): void {
  queue = queue.filter((id) => id !== client.id);
  client.queueJoinedAt = null;
}

function closeRoom(room: RoomState, leaverId: string | null, reason: string): void {
  clearRoomTimer(room);
  rooms.delete(room.id);

  const clientA = clients.get(room.playerAId);
  const clientB = clients.get(room.playerBId);

  if (clientA && clientA.roomId === room.id) {
    clientA.roomId = null;
    if (clientA.id !== leaverId) {
      send(clientA.ws, { type: 'match_closed', reason });
    }
  }
  if (clientB && clientB.roomId === room.id) {
    clientB.roomId = null;
    if (clientB.id !== leaverId) {
      send(clientB.ws, { type: 'match_closed', reason });
    }
  }

  broadcastStats();
}

function handleClientMessage(client: ClientSession, raw: string): void {
  if (Buffer.byteLength(raw, 'utf-8') > MAX_WS_PAYLOAD_BYTES) {
    send(client.ws, { type: 'error', message: 'Message too large.' });
    return;
  }

  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    send(client.ws, { type: 'error', message: 'Invalid message format.' });
    return;
  }

  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
    return;
  }

  switch (msg.type) {
    case 'ping': {
      send(client.ws, { type: 'pong' });
      break;
    }

    case 'sync_state': {
      send(client.ws, {
        type: 'welcome',
        player: toPlayerSummary(client),
        stats: getLiveStats(),
        globalChat,
        queueJoinedAt: client.queueJoinedAt,
      });
      if (client.roomId) {
        const room = rooms.get(client.roomId);
        if (room) {
          send(client.ws, {
            type: 'match_started',
            match: buildMatchStateFor(room, client.id),
            matchChat: room.chat,
          });
        }
      }
      break;
    }

    case 'set_handle': {
      const next = sanitizeHandle(msg.handle, client.handle);
      client.handle = next;
      send(client.ws, { type: 'player_updated', player: toPlayerSummary(client) });
      if (client.roomId) {
        const room = rooms.get(client.roomId);
        if (room) {
          if (room.playerAId === client.id) room.handleA = next;
          if (room.playerBId === client.id) room.handleB = next;
          sendMatchUpdate(room);
        }
      }
      break;
    }

    case 'join_queue': {
      if (client.roomId) {
        const existing = rooms.get(client.roomId);
        if (existing) {
          closeRoom(existing, client.id, `${client.handle} left the table.`);
        }
      }
      if (!queue.includes(client.id)) {
        queue.push(client.id);
        client.queueJoinedAt = Date.now();
      }
      send(client.ws, {
        type: 'queue_status',
        queued: true,
        queueJoinedAt: client.queueJoinedAt,
        queueCount: queue.length,
      });
      tryMatchPlayers();
      break;
    }

    case 'leave_queue': {
      removeFromQueue(client);
      send(client.ws, {
        type: 'queue_status',
        queued: false,
        queueJoinedAt: null,
        queueCount: queue.length,
      });
      broadcastStats();
      break;
    }

    case 'submit_move': {
      if (msg.choice !== 'split' && msg.choice !== 'steal') return;
      const room = rooms.get(msg.roomId);
      if (!room || client.roomId !== room.id) return;
      if (room.phase !== 'negotiating' || room.roundNumber !== msg.roundNumber) return;

      if (room.playerAId === client.id) {
        if (room.choiceA !== null) return; // Final once locked
        room.choiceA = msg.choice;
      } else if (room.playerBId === client.id) {
        if (room.choiceB !== null) return;
        room.choiceB = msg.choice;
      } else {
        return;
      }

      if (room.choiceA !== null && room.choiceB !== null) {
        resolveRoomRound(room.id);
      } else {
        sendMatchUpdate(room);
      }
      break;
    }

    case 'request_rematch': {
      const room = rooms.get(msg.roomId);
      if (!room || client.roomId !== room.id || room.phase !== 'reveal') return;

      const oppId = room.playerAId === client.id ? room.playerBId : room.playerAId;
      const opp = clients.get(oppId);
      if (!opp || opp.roomId !== room.id) {
        send(client.ws, { type: 'error', message: 'Opponent has already left the table.' });
        return;
      }

      if (room.playerAId === client.id) room.wantsRematchA = true;
      if (room.playerBId === client.id) room.wantsRematchB = true;

      if (room.wantsRematchA && room.wantsRematchB) {
        room.roundNumber += 1;
        room.phase = 'negotiating';
        room.choiceA = null;
        room.choiceB = null;
        room.resolvedA = null;
        room.resolvedB = null;
        room.payoffA = 0;
        room.payoffB = 0;
        room.wantsRematchA = false;
        room.wantsRematchB = false;
        room.deadlineAt = Date.now() + ROUND_DURATION_MS;
        scheduleRoomTimer(room);
        appendSystemMatchMessage(room, `Round ${room.roundNumber} begins. Stakes reset to ${room.pot}.`);
        sendMatchUpdate(room);
      } else {
        sendMatchUpdate(room);
      }
      break;
    }

    case 'leave_match': {
      const room = rooms.get(msg.roomId);
      if (room && client.roomId === room.id) {
        closeRoom(room, client.id, `${client.handle} left the match.`);
      }
      break;
    }

    case 'chat_send': {
      const text = sanitizeChatText(msg.text);
      if (!text) return;

      const updatedRate = checkRateLimit(client.chatRateHistory, Date.now(), 5, 3000);
      if (!updatedRate) {
        send(client.ws, { type: 'error', message: 'Slow down — too many messages sent.' });
        return;
      }
      client.chatRateHistory = updatedRate;

      const chatMsg: ChatMessage = {
        id: crypto.randomUUID(),
        channel: msg.channel === 'match' ? 'match' : 'global',
        senderId: client.id,
        senderHandle: client.handle,
        senderTrustRate: calculateTrustRate(client.splits, client.steals),
        text,
        timestamp: Date.now(),
      };

      if (msg.channel === 'global') {
        globalChat = [...globalChat, chatMsg].slice(-MAX_GLOBAL_CHAT);
        broadcast({ type: 'chat_message', message: chatMsg });
      } else if (msg.channel === 'match' && msg.roomId) {
        const room = rooms.get(msg.roomId);
        if (!room || client.roomId !== room.id) return;
        room.chat = [...room.chat, chatMsg].slice(-MAX_MATCH_CHAT);
        const clientA = clients.get(room.playerAId);
        const clientB = clients.get(room.playerBId);
        if (clientA && clientA.roomId === room.id) send(clientA.ws, { type: 'chat_message', message: chatMsg });
        if (clientB && clientB.roomId === room.id) send(clientB.ws, { type: 'chat_message', message: chatMsg });
      }
      break;
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/stats', (_req, res) => {
    res.json(getLiveStats());
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_WS_PAYLOAD_BYTES });

  wss.on('connection', (ws: WebSocket) => {
    const id = crypto.randomUUID();
    const client: ClientSession = {
      id,
      ws,
      isAlive: true,
      handle: generateDefaultHandle(),
      splits: 0,
      steals: 0,
      points: 0,
      queueJoinedAt: null,
      roomId: null,
      chatRateHistory: [],
    };
    clients.set(id, client);

    send(ws, {
      type: 'welcome',
      player: toPlayerSummary(client),
      stats: getLiveStats(),
      globalChat,
      queueJoinedAt: null,
    });
    broadcastStats();

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf-8');
      handleClientMessage(client, text);
    });

    ws.on('close', () => {
      removeFromQueue(client);
      if (client.roomId) {
        const room = rooms.get(client.roomId);
        if (room) {
          closeRoom(room, client.id, `${client.handle} disconnected.`);
        }
      }
      clients.delete(id);
      broadcastStats();
    });

    ws.on('error', () => {
      // Handled gracefully by close event
    });
  });

  // Periodic heartbeat to evict dead sockets
  const heartbeatInterval = setInterval(() => {
    for (const client of clients.values()) {
      if (!client.isAlive) {
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, 25_000);

  server.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Split or Steal server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
