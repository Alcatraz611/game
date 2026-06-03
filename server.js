const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Create HTTP server
const server = http.createServer((req, res) => {
    if (req.url === '/') {
        fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
            if (err) {
                res.writeHead(500);
                res.end('Error loading index.html');
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(data);
        });
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Store connected players
const players = new Map();

wss.on('connection', (ws) => {
    console.log('New player connected');
    
    // Generate unique ID
    const playerId = Date.now().toString();
    
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'join') {
                // Player joining
                const player = {
                    id: playerId,
                    name: data.name || 'Player',
                    position: { x: 0, y: 2, z: 0 },
                    rotation: { x: 0, y: 0, z: 0 },
                    speed: 0,
                    color: getRandomColor()
                };
                players.set(playerId, player);
                
                // Send player ID back
                ws.send(JSON.stringify({ type: 'init', id: playerId, player: player }));
                
                // Send existing players to new player
                players.forEach((p, id) => {
                    if (id !== playerId) {
                        ws.send(JSON.stringify({ type: 'playerJoined', player: p }));
                    }
                });
                
                // Broadcast new player to all others
                broadcast({ type: 'playerJoined', player: player }, ws);
                
            } else if (data.type === 'update') {
                // Player position update
                const player = players.get(playerId);
                if (player) {
                    player.position = data.position;
                    player.rotation = data.rotation;
                    player.speed = data.speed;
                    
                    // Broadcast to all other players
                    broadcast({ 
                        type: 'playerUpdate', 
                        id: playerId, 
                        position: data.position,
                        rotation: data.rotation,
                        speed: data.speed
                    }, ws);
                }
            }
        } catch (e) {
            console.error('Error handling message:', e);
        }
    });
    
    ws.on('close', () => {
        console.log('Player disconnected');
        const player = players.get(playerId);
        if (player) {
            players.delete(playerId);
            broadcast({ type: 'playerLeft', id: playerId });
        }
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

function broadcast(data, excludeWs = null) {
    const message = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

function getRandomColor() {
    const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff, 0xff8800, 0x8800ff];
    return colors[Math.floor(Math.random() * colors.length)];
}

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('WebSocket server ready for multiplayer');
});
