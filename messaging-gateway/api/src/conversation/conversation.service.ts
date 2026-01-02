import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ConversationService {
  constructor(private readonly prisma: PrismaService) {}

  async getInbox(channel: string, participantId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: {
        channel_participantId: {
          channel,
          participantId,
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException(
        `Conversation not found for channel: ${channel}, participantId: ${participantId}`,
      );
    }

    const messages = await this.prisma.message.findMany({
      where: {
        conversationId: conversation.id,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return {
      conversation,
      messages,
    };
  }
}


