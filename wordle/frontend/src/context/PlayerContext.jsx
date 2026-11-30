import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const PlayerContext = createContext(null);
export const usePlayer = () => useContext(PlayerContext);

export function PlayerProvider({ children }) {
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .me()
      .then((r) => setPlayer(r.player))
      .catch(() => setPlayer(null))
      .finally(() => setLoading(false));
  }, []);

  const register = async (username) => setPlayer((await api.guest(username)).player);
  const rename = async (username) => setPlayer((await api.rename(username)).player);

  return <PlayerContext.Provider value={{ player, loading, register, rename }}>{children}</PlayerContext.Provider>;
}
