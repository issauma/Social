import express from "express";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("social.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    avatar TEXT
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER,
    content TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(userId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS friends (
    userId INTEGER,
    friendId INTEGER,
    PRIMARY KEY(userId, friendId),
    FOREIGN KEY(userId) REFERENCES users(id),
    FOREIGN KEY(friendId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fromId INTEGER,
    toId INTEGER,
    content TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(fromId) REFERENCES users(id),
    FOREIGN KEY(toId) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  app.use(express.json());
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });

  const PORT = 3000;

  // --- API Routes ---

  // Auth / User Creation
  app.post("/api/login", (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: "Username required" });

    let user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any;
    if (!user) {
      const avatar = `https://picsum.photos/seed/${username}/100`;
      const info = db.prepare("INSERT INTO users (username, avatar) VALUES (?, ?)").run(username, avatar);
      user = { id: info.lastInsertRowid, username, avatar };
    }
    res.json(user);
  });

  app.get("/api/users", (req, res) => {
    const users = db.prepare("SELECT * FROM users").all();
    res.json(users);
  });

  // Posts
  app.get("/api/posts", (req, res) => {
    const posts = db.prepare(`
      SELECT posts.*, users.username, users.avatar 
      FROM posts 
      JOIN users ON posts.userId = users.id 
      ORDER BY timestamp DESC
    `).all();
    res.json(posts);
  });

  app.post("/api/posts", (req, res) => {
    const { userId, content } = req.body;
    db.prepare("INSERT INTO posts (userId, content) VALUES (?, ?)").run(userId, content);
    res.json({ success: true });
  });

  // Friends
  app.get("/api/friends/:userId", (req, res) => {
    const { userId } = req.params;
    const friends = db.prepare(`
      SELECT users.* FROM users
      JOIN friends ON users.id = friends.friendId
      WHERE friends.userId = ?
    `).all(userId);
    res.json(friends);
  });

  app.post("/api/friends", (req, res) => {
    const { userId, friendId } = req.body;
    try {
      db.prepare("INSERT INTO friends (userId, friendId) VALUES (?, ?)").run(userId, friendId);
      db.prepare("INSERT INTO friends (userId, friendId) VALUES (?, ?)").run(friendId, userId); // Mutual
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Already friends or error" });
    }
  });

  // Messages
  app.get("/api/messages/:userId/:otherId", (req, res) => {
    const { userId, otherId } = req.params;
    const messages = db.prepare(`
      SELECT * FROM messages 
      WHERE (fromId = ? AND toId = ?) OR (fromId = ? AND toId = ?)
      ORDER BY timestamp ASC
    `).all(userId, otherId, otherId, userId);
    res.json(messages);
  });

  // --- WebSocket Logic ---
  const clients = new Map<number, WebSocket>();

  wss.on("connection", (ws) => {
    let currentUserId: number | null = null;

    ws.on("message", (data) => {
      const message = JSON.parse(data.toString());

      if (message.type === "identify") {
        currentUserId = message.userId;
        if (currentUserId) clients.set(currentUserId, ws);
      }

      if (message.type === "chat") {
        const { fromId, toId, content } = message;
        db.prepare("INSERT INTO messages (fromId, toId, content) VALUES (?, ?, ?)").run(fromId, toId, content);
        
        const recipientWs = clients.get(toId);
        if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
          recipientWs.send(JSON.stringify({ type: "chat", fromId, toId, content, timestamp: new Date().toISOString() }));
        }
        // Also send back to sender for confirmation if needed, but client usually adds it optimistically
      }
    });

    ws.on("close", () => {
      if (currentUserId) clients.delete(currentUserId);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
