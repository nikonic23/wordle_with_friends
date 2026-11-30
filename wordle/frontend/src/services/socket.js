import { io } from 'socket.io-client';

// Empty/undefined URL = same origin (development, through the Vite proxy).
export const socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
  withCredentials: true, // send the session cookie
  autoConnect: false,
});

/** emit + wait for the server's acknowledgement. Rejects with the server's error message. */
export const request = (event, payload) =>
  new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (timeoutErr, res) => {
      if (timeoutErr) return reject(new Error('The server took too long to respond'));
      if (!res?.ok) return reject(new Error(res?.error || 'Request failed'));
      resolve(res);
    });
  });
