import mongoose, { mongo } from "mongoose";

mongoose.connect("mongodb://localhost:27017/websocket_chat", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

