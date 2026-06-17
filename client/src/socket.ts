import { io, Socket } from 'socket.io-client';
import { useEffect, useState, useCallback, useRef } from 'react';

let socket: Socket | null = null;
const listeners = new Map<string, Set<Function>>();

export function initSocket() {
  if (!socket) {
    socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('WebSocket connected');
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
    });

    socket.onAny((event, ...args) => {
      const eventListeners = listeners.get(event);
      if (eventListeners) {
        eventListeners.forEach(fn => fn(...args));
      }
    });
  }
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function useSocketEvent<T = any>(event: string, callback: (data: T) => void) {
  useEffect(() => {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event)!.add(callback);

    return () => {
      listeners.get(event)?.delete(callback);
    };
  }, [event, callback]);
}

export function emitSocket(event: string, data?: any) {
  if (socket) {
    socket.emit(event, data);
  }
}

export function loginSocket(playerId: string) {
  if (socket) {
    socket.emit('player:login', playerId);
  }
}
