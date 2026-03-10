const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
    cors: {
        origin: '*', // Allow connections from our Vite dev server
        methods: ['GET', 'POST']
    }
});

const PORT = 3000;

// Store users per room { socketId: roomId }
const users = {};
// Store rooms and their participants { roomId: [socketId1, socketId2...] }
const socketToRoom = {};

io.on('connection', socket => {
    console.log('New connection:', socket.id);

    socket.on('join room', roomId => {
        console.log(`Socket ${socket.id} joining room ${roomId}`);
        if (users[roomId]) {
            const length = users[roomId].length;
            if (length === 6) {
                socket.emit('room full');
                return;
            }
            users[roomId].push(socket.id);
        } else {
            users[roomId] = [socket.id];
        }
        socketToRoom[socket.id] = roomId;

        // Tell all other users in room about the new user
        const usersInThisRoom = users[roomId].filter(id => id !== socket.id);
        socket.emit('all users', usersInThisRoom);
    });

    socket.on('sending signal', payload => {
        io.to(payload.userToSignal).emit('user joined', { signal: payload.signal, callerID: payload.callerID });
    });

    socket.on('returning signal', payload => {
        io.to(payload.callerID).emit('receiving returned signal', { signal: payload.signal, id: socket.id });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        const roomId = socketToRoom[socket.id];
        let room = users[roomId];
        if (room) {
            room = room.filter(id => id !== socket.id);
            users[roomId] = room;
            if (room.length === 0) {
                delete users[roomId];
            }
        }
        socket.broadcast.emit('user left', socket.id);
    });
});

http.listen(PORT, () => {
    console.log(`Signaling server running on http://localhost:${PORT}`);
});
