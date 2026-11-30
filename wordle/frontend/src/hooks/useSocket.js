import { useEffect, useState } from 'react';
import { socket } from '../services/socket';

/** Keeps the Socket.IO connection alive while a player session exists. */
export default function useSocket(player) {
  const [connected, setConnected] = useState(socket.connected);
  const playerId = player?.id;

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (playerId) {
      if (!socket.connected) socket.connect();
      else setConnected(true);
    } else {
      socket.disconnect();
    }
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [playerId]);

  return { connected };
}
