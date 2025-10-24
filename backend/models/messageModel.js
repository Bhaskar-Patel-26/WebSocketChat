const MessageSchema = new mongoose.Schema({
  from: String,
  to: String, // null = group chat
  text: String,
  time: { type: Date, default: Date.now },
});

export const Message = mongoose.model("Message", MessageSchema);
