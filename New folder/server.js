// P2P Chat Server - Fixed Version
// Install: npm install express cors
const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' })); // للصور الكبيرة
app.use(express.static('public')); // لو عايز تحط الـ HTML في مجلد public

// Memory storage for rooms (في الإنتاج استخدم Redis)
const rooms = new Map();

// Room structure:
// {
//   roomId: string,
//   offer: RTCSessionDescription,
//   answer: RTCSessionDescription,
//   createdAt: Date,
//   participants: number
// }

// Create new room
app.post('/room', (req, res) => {
    const { roomId } = req.body;
    
    if (!roomId) {
        return res.status(400).json({ error: 'Room ID is required' });
    }
    
    if (rooms.has(roomId)) {
        return res.status(409).json({ error: 'Room already exists' });
    }
    
    rooms.set(roomId, {
        roomId,
        offer: null,
        answer: null,
        createdAt: new Date(),
        participants: 0
    });
    
    console.log(`Room created: ${roomId}`);
    res.json({ success: true, roomId });
});

// Store offer in room
app.post('/room/:roomId/offer', (req, res) => {
    const { roomId } = req.params;
    const { offer } = req.body;
    
    if (!rooms.has(roomId)) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    const room = rooms.get(roomId);
    room.offer = offer;
    room.participants = 1;
    rooms.set(roomId, room);
    
    console.log(`Offer stored for room: ${roomId}`);
    res.json({ success: true });
});

// Get offer from room
app.get('/room/:roomId', (req, res) => {
    const { roomId } = req.params;
    
    if (!rooms.has(roomId)) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    const room = rooms.get(roomId);
    
    if (!room.offer) {
        return res.status(404).json({ error: 'No offer available' });
    }
    
    console.log(`Offer retrieved for room: ${roomId}`);
    res.json({ offer: room.offer });
});

// Store answer in room
app.post('/room/:roomId/answer', (req, res) => {
    const { roomId } = req.params;
    const { answer } = req.body;
    
    if (!rooms.has(roomId)) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    const room = rooms.get(roomId);
    room.answer = answer;
    room.participants = 2;
    rooms.set(roomId, room);
    
    console.log(`Answer stored for room: ${roomId}`);
    res.json({ success: true });
});

// Get answer from room
app.get('/room/:roomId/answer', (req, res) => {
    const { roomId } = req.params;
    
    if (!rooms.has(roomId)) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    const room = rooms.get(roomId);
    
    if (!room.answer) {
        return res.status(404).json({ error: 'No answer available yet' });
    }
    
    console.log(`Answer retrieved for room: ${roomId}`);
    res.json({ answer: room.answer });
});

// Get room status
app.get('/room/:roomId/status', (req, res) => {
    const { roomId } = req.params;
    
    if (!rooms.has(roomId)) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    const room = rooms.get(roomId);
    res.json({
        roomId: room.roomId,
        hasOffer: !!room.offer,
        hasAnswer: !!room.answer,
        participants: room.participants,
        createdAt: room.createdAt
    });
});

// Cleanup old rooms (runs every 10 minutes)
setInterval(() => {
    const now = new Date();
    const expiredRooms = [];
    
    rooms.forEach((room, roomId) => {
        const age = now - room.createdAt;
        // Remove rooms older than 1 hour
        if (age > 60 * 60 * 1000) {
            expiredRooms.push(roomId);
        }
    });
    
    expiredRooms.forEach(roomId => {
        rooms.delete(roomId);
        console.log(`Expired room removed: ${roomId}`);
    });
    
    if (expiredRooms.length > 0) {
        console.log(`Cleaned up ${expiredRooms.length} expired rooms`);
    }
}, 10 * 60 * 1000);

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        activeRooms: rooms.size,
        timestamp: new Date().toISOString()
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'P2P Chat Signaling Server',
        endpoints: {
            'POST /room': 'Create new room',
            'POST /room/:id/offer': 'Store WebRTC offer',
            'GET /room/:id': 'Get WebRTC offer',
            'POST /room/:id/answer': 'Store WebRTC answer',
            'GET /room/:id/answer': 'Get WebRTC answer',
            'GET /room/:id/status': 'Get room status',
            'GET /health': 'Health check'
        }
    });
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`🚀 P2P Chat Signaling Server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`🔗 Start ngrok: ngrok http ${PORT}`);
    console.log('📝 Active rooms will be cleaned up after 1 hour');
});

module.exports = app;