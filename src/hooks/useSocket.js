// src/hooks/useSocket.js
import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export default function useSocket(onFlowUpdate) {
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io('http://localhost:3001');

    socketRef.current.on('flow-update', (data) => {
      onFlowUpdate(data);
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, [onFlowUpdate]);

  return socketRef;
}
