import { useEffect, useRef, useState } from "react";

export default function App() {
  const [ws, setWs] = useState(null);
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [users, setUsers] = useState([]);
  const [targetUser, setTargetUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typingUser, setTypingUser] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080");
    setWs(socket);

    // return () => socket.close();
  }, []);

  useEffect(() => {
    if (!ws) return;

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case "history":
          setMessages(msg.data);
          break;
        case "userList":
          setUsers(msg.users);
          break;
        case "notification":
          setMessages((prev) => [...prev, { ...msg, isNotification: true }]);
          break;
        case "message":
          setMessages((prev) => [...prev, msg.data]);
          setTypingUser("");
          break;
        case "typing":
          if (msg.to === targetUser || !msg.to) {
            setTypingUser(msg.from);
            setTimeout(() => setTypingUser(""), 2000);
          }
          break;
        default:
          break;
      }
    };
  }, [ws, targetUser]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleJoin = () => {
    if (!username || !ws) return;

    const joinAction = () => {
      ws.send(JSON.stringify({ type: "join", username }));
      setJoined(true);
    };

    if (ws.readyState === WebSocket.OPEN) {
      joinAction();
    } else {
      ws.onopen = joinAction;
    }
  };

  const sendMessage = () => {
    if (!text) return;
    ws.send(
      JSON.stringify({
        type: "message",
        from: username,
        to: targetUser,
        text,
      })
    );
    setText("");
  };

  const handleTyping = () => {
    ws.send(
      JSON.stringify({
        type: "typing",
        from: username,
        to: targetUser,
      })
    );
  };

  if (!joined)
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <h1 className="text-2xl mb-4">Enter your name to join chat</h1>
        <input
          className="border p-2"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <button
          className="bg-blue-600 text-white px-4 py-2 mt-3 rounded"
          onClick={handleJoin}
        >
          Join
        </button>
      </div>
    );

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="w-1/4 border-r p-4">
        <h2 className="font-bold mb-2">Online Users</h2>
        <div
          onClick={() => setTargetUser(null)}
          className={`p-2 cursor-pointer rounded ${
            !targetUser ? "bg-blue-100" : "hover:bg-gray-100"
          }`}
        >
          Group Chat
        </div>
        {users
          .filter((u) => u !== username)
          .map((u) => (
            <div
              key={u}
              onClick={() => setTargetUser(u)}
              className={`p-2 cursor-pointer rounded ${
                targetUser === u ? "bg-blue-100" : "hover:bg-gray-100"
              }`}
            >
              {u}
            </div>
          ))}
      </div>

      {/* Chat Area */}
      <div className="flex flex-col flex-1 p-4">
        <h2 className="text-xl font-semibold mb-2">
          {targetUser ? `Chat with ${targetUser}` : "Group Chat"}
        </h2>

        <div className="flex-1 overflow-y-auto border p-2 bg-gray-50">
          {messages
            .filter((m) => {
              if (m.isNotification) return !targetUser; // Show notifications only in group chat
              return (
                (!targetUser && !m.to) ||
                (m.from === username && m.to === targetUser) ||
                (m.from === targetUser && m.to === username)
              );
            })
            .map((m, i) =>
              m.isNotification ? (
                <div key={i} className="text-center text-gray-500 text-sm my-2">
                  {m.text}
                </div>
              ) : (
                <div
                  key={i}
                  className={`mb-2 ${
                    m.from === username ? "text-right" : "text-left"
                  }`}
                >
                  <strong className="text-sm">{m.from}: </strong>
                  <span className="text-md">{m.text}</span>
                </div>
              )
            )}
          <div ref={chatEndRef}></div>
        </div>

        {typingUser && (
          <div className="text-sm text-gray-500 italic mt-1">
            {typingUser} is typing...
          </div>
        )}

        <div className="flex mt-3 gap-2">
          <input
            className="border p-2 flex-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleTyping}
            placeholder="Type a message..."
          />
          <button
            className="bg-blue-600 text-white px-4 py-2 rounded"
            onClick={sendMessage}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
