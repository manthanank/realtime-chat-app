import { NextResponse } from "next/server";
import { Message } from "@/lib/types";
import { INITIAL_MESSAGES } from "@/lib/mock-data";
import { ChatMessageModel, connectMongo, isMongoConfigured } from "@/lib/mongodb";

let serverMessages: Record<string, Message[]> = { ...INITIAL_MESSAGES };

function toPlainMessage(doc: Message): Message {
  return {
    id: doc.id,
    channelId: doc.channelId,
    senderId: doc.senderId,
    senderName: doc.senderName,
    senderAvatar: doc.senderAvatar,
    senderRole: doc.senderRole,
    content: doc.content,
    timestamp: doc.timestamp,
    reactions: doc.reactions || [],
    attachments: doc.attachments || [],
    isPinned: doc.isPinned,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const channelId = searchParams.get("channelId");

  let messagesMap: Record<string, Message[]> = { ...serverMessages };

  if (isMongoConfigured()) {
    try {
      await connectMongo();
      const query = channelId ? { channelId } : {};
      const dbDocs = await ChatMessageModel.find(query).sort({ createdAt: 1 }).lean();
      if (dbDocs && dbDocs.length > 0) {
        if (channelId) {
          messagesMap = { [channelId]: dbDocs.map(toPlainMessage) };
        } else {
          const grouped: Record<string, Message[]> = {};
          for (const doc of dbDocs) {
            const ch = doc.channelId || "chn-general";
            if (!grouped[ch]) grouped[ch] = [];
            grouped[ch].push(toPlainMessage(doc));
          }
          messagesMap = grouped;
        }
      }
    } catch (dbErr) {
      console.warn("[Messages API] MongoDB query error, using in-memory:", (dbErr as Error).message);
    }
  }

  if (channelId) {
    const list = messagesMap[channelId] || [];
    return NextResponse.json({
      success: true,
      channelId,
      count: list.length,
      messages: list,
      syncedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    success: true,
    channelsCount: Object.keys(messagesMap).length,
    messages: messagesMap,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.content || !body.channelId) {
      return NextResponse.json({ error: "Content and channelId are required" }, { status: 400 });
    }

    const newMsg: Message = {
      id: `msg-${Date.now()}`,
      channelId: body.channelId,
      senderId: body.senderId || "usr-me",
      senderName: body.senderName || "Manthan Ank",
      senderAvatar: body.senderAvatar || "MA",
      senderRole: body.senderRole || "member",
      content: body.content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      reactions: [],
      attachments: body.attachments || [],
    };

    if (!serverMessages[body.channelId]) {
      serverMessages[body.channelId] = [];
    }
    serverMessages[body.channelId].push(newMsg);

    if (isMongoConfigured()) {
      try {
        await connectMongo();
        await ChatMessageModel.create(newMsg);
      } catch (dbErr) {
        console.warn("[Messages API] MongoDB insert error, stored in memory:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Message dispatched to channel",
      data: newMsg,
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to dispatch message" }, { status: 500 });
  }
}
