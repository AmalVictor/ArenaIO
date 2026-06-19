import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { CONFIG } from './config.js';
import { addToQueue, removePlayer, handleInput } from './matchManager.js';

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  // Client emits session:join immediately after connecting
  socket.on('session:join', ({ sessionId }) => {
    addToQueue(socket, sessionId, io);
  });

  socket.on('input:update', (data) => {
    handleInput(socket.id, data);
  });

  // Ping / pong — client sends timestamp, we echo it back so client can measure RTT
  socket.on('ping', (timestamp) => {
    socket.emit('pong', timestamp);
  });

  socket.on('disconnect', () => {
    removePlayer(socket.id, io);
  });
});

httpServer.listen(CONFIG.PORT, () => {
  console.log(`[SERVER] Running on port ${CONFIG.PORT}`);
});
