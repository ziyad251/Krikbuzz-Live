import { prisma } from "../config/prisma";

export interface CreateChatMessageInput {
  matchId: string;
  userId: string;
  text: string;
}

export const chatRepository = {
  createMessage(input: CreateChatMessageInput) {
    return prisma.chatMessage.create({
      data: input,
      include: {
        user: {
          select: { id: true, name: true }
        }
      }
    });
  },

  getHistory(matchId: string, limit = 50) {
    return prisma.chatMessage.findMany({
      where: { matchId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { id: true, name: true }
        }
      }
    });
  }
};
