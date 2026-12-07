import mongoose, { Schema, Model } from "mongoose";
import { Message } from "./types";

const globalForMongo = globalThis as unknown as {
  mongoosePromise: Promise<typeof mongoose> | undefined;
};

export const isMongoConfigured = (): boolean => {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
};

export async function connectMongo(): Promise<typeof mongoose | null> {
  if (!isMongoConfigured()) return null;
  if (mongoose.connection.readyState === 1) return mongoose;

  if (!globalForMongo.mongoosePromise) {
    globalForMongo.mongoosePromise = mongoose
      .connect(process.env.MONGODB_URI as string, {
        serverSelectionTimeoutMS: 3000,
      })
      .catch((err) => {
        globalForMongo.mongoosePromise = undefined;
        throw err;
      });
  }

  return globalForMongo.mongoosePromise;
}

const ChatMessageSchema = new Schema<Message & { createdAt?: Date }>(
  {
    id: { type: String, required: true, unique: true },
    channelId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderAvatar: { type: String, required: true },
    senderRole: { type: String, enum: ["admin", "moderator", "member"], default: "member" },
    content: { type: String, required: true },
    timestamp: { type: String, required: true },
    reactions: { type: Schema.Types.Mixed, default: [] },
    attachments: { type: Schema.Types.Mixed, default: [] },
    isPinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ channelId: 1, createdAt: 1 });

export const ChatMessageModel: Model<Message & { createdAt?: Date }> =
  (mongoose.models.ChatMessage as Model<Message & { createdAt?: Date }>) ||
  mongoose.model<Message & { createdAt?: Date }>("ChatMessage", ChatMessageSchema);
