import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import mongoose from "mongoose";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connect
mongoose
  .connect("mongodb://localhost:27017/websocket_chat")
  .then(() => console.log("MongoDB connected"))
  .catch((error) => console.log("MongoDB connection error:", error));

// Schema
const MessageSchema = new mongoose.Schema({
  from: String,
  to: String, // null = group chat
  text: String,
  time: { type: Date, default: Date.now },
});

const Message = mongoose.model("Message", MessageSchema);

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Store active clients: username -> WebSocket
const clients = new Map();

const broadcast = (data, except = null) => {
  for (const [username, client] of clients.entries()) {
    if (client.readyState === client.OPEN && username !== except) {
      client.send(JSON.stringify(data));
    }
  }
};

wss.on("connection", (ws) => {
  console.log("New client connected");

  // Send message history on connection
  Message.find()
    .sort({ time: -1 })
    .limit(50)
    .then((messages) => {
      ws.send(
        JSON.stringify({
          type: "history",
          data: messages.reverse(),
        })
      );
    });

  ws.on("message", async (data) => {
    const msg = JSON.parse(data);

    switch (msg.type) {
      // User joins
      case "join":
        ws.username = msg.username;
        clients.set(msg.username, ws);
        console.log(`User joined: ${msg.username}`);
        broadcast({
          type: "userList",
          users: Array.from(clients.keys()),
        });
        broadcast({
          type: "notification",
          text: `${msg.username} joined the chat`,
        });
        break;

      // Typing indicator
      case "typing":
        broadcast(
          {
            type: "typing",
            from: msg.from,
            to: msg.to,
          },
          msg.from // Don't send to the user who is typing
        );
        break;

      // Send private or group message
      case "message":
        const newMsg = await Message.create({
          from: msg.from,
          to: msg.to || null,
          text: msg.text,
        });

        if (msg.to) {
          // One-to-one
          const receiver = clients.get(msg.to);
          if (receiver && receiver.readyState === ws.OPEN) {
            receiver.send(JSON.stringify({ type: "message", data: newMsg }));
          }
          ws.send(JSON.stringify({ type: "message", data: newMsg })); // echo back
        } else {
          // Group chat broadcast
          broadcast({ type: "message", data: newMsg });
        }
        break;
    }
  });

  ws.on("close", () => {
    if (ws.username) {
      clients.delete(ws.username);
      broadcast({
        type: "notification",
        text: `${ws.username} left the chat`,
      });
      broadcast({
        type: "userList",
        users: Array.from(clients.keys()),
      });
      console.log("Client disconnected");
    }
  });
});

app.get("/", (req, res) => res.send("WebSocket Chat Server is running..."));

server.listen(8080, () => {
  console.log("Server started on http://localhost:8080");
});
