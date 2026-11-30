import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { socket, request } from '../services/socket';
import useSocket from '../hooks/useSocket';
import { usePlayer } from './PlayerContext';

const GameContext = createContext(null);
export const useGameContext = () => useContext(GameContext);

export function GameProvider({ children }) {
  const { player } = usePlayer();
  const { connected } = useSocket(player);
  const { pathname } = useLocation();

  const [roomState, setRoomState] = useState(null);
  const [chat, setChat] = useState([]);
  const [notice, setNotice] = useState('');
  const activeRoom = useRef(null);
  const stateRef = useRef(null);
  const noticeTimer = useRef();

  useEffect(() => {
    stateRef.current = roomState;
  }, [roomState]);

  const showNotice = useCallback((text) => {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 3000);
  }, []);

  const exitRoom = useCallback(() => {
    const code = activeRoom.current;
    if (!code) return;
    activeRoom.current = null;
    setRoomState(null);
    setChat([]);
    socket.emit('room:leave', { roomCode: code });
  }, []);

  const enterRoom = useCallback(async (code) => {
    if (activeRoom.current && activeRoom.current !== code) {
      socket.emit('room:leave', { roomCode: activeRoom.current });
    }
    activeRoom.current = code;
    const res = await request('room:join', { roomCode: code });
    setChat(res.chat || []);
  }, []);

  // Leave the socket channel when the player navigates out of the /room/* pages.
  useEffect(() => {
    if (!pathname.startsWith('/room/')) exitRoom();
  }, [pathname, exitRoom]);

  useEffect(() => {
    const nameOf = (id) => stateRef.current?.members.find((m) => m.playerId === id)?.username ?? 'A player';

    const onState = (state) => {
      if (state.room.roomCode === activeRoom.current) setRoomState(state);
    };
    const onChat = (msg) => setChat((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-200)));
    const onTurn = (e) => {
      if (e.currentTurnPlayerId === player?.id) showNotice('Your turn!');
    };
    const onFinished = (e) => showNotice(e.winnerId ? `${e.winnerName} solved it!` : 'Nobody solved it');
    const onDisconnected = (e) => showNotice(`${nameOf(e.playerId)} disconnected`);
    const onReconnected = (e) => showNotice(`${nameOf(e.playerId)} is back`);
    const onJoined = (e) => showNotice(`${e.username} joined`);
    const onReconnect = () => {
      if (activeRoom.current) enterRoom(activeRoom.current).catch(() => {});
    };

    socket.on('room:state', onState);
    socket.on('chat:newMessage', onChat);
    socket.on('game:turnChanged', onTurn);
    socket.on('game:finished', onFinished);
    socket.on('player:disconnected', onDisconnected);
    socket.on('player:reconnected', onReconnected);
    socket.on('room:playerJoined', onJoined);
    socket.io.on('reconnect', onReconnect); // re-enter the room after a dropped connection
    return () => {
      socket.off('room:state', onState);
      socket.off('chat:newMessage', onChat);
      socket.off('game:turnChanged', onTurn);
      socket.off('game:finished', onFinished);
      socket.off('player:disconnected', onDisconnected);
      socket.off('player:reconnected', onReconnected);
      socket.off('room:playerJoined', onJoined);
      socket.io.off('reconnect', onReconnect);
    };
  }, [player?.id, enterRoom, showNotice]);

  const value = {
    connected,
    roomState,
    chat,
    notice,
    enterRoom,
    exitRoom,
    startMatch: (roomCode) => request('room:start', { roomCode }),
    submitGuess: (gameId, guess) => request('game:submitGuess', { gameId, guess }),
    skipTurn: (gameId) => request('game:skipTurn', { gameId }),
    sendChat: (roomCode, message) => request('chat:send', { roomCode, message }),
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

/** Joins the socket channel for a room and returns that room's live state. */
export function useRoom(roomCode, enabled = true) {
  const { connected, roomState, enterRoom } = useGameContext();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled || !connected) return;
    setError('');
    enterRoom(roomCode).catch((e) => setError(e.message));
  }, [roomCode, enabled, connected, enterRoom]);

  const state = roomState?.room.roomCode === roomCode ? roomState : null;
  return { state, error };
}
