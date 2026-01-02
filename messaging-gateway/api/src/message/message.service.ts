import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class MessageService {
  constructor(private readonly prisma: PrismaService) {}

  async sendMessage(dto: SendMessageDto) {
    return await this.prisma.$transaction(async (tx) => {
      // Find or create conversation
      let conversation = await tx.conversation.findUnique({
        where: {
          channel_participantId: {
            channel: dto.channel,
            participantId: dto.participantId,
          },
        },
      });

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            channel: dto.channel,
            participantId: dto.participantId,
            status: 'open',
            unreadCount: 0,
          },
        });
      }

      // Check idempotency if clientMessageId is provided
      if (dto.clientMessageId) {
        const existingMessage = await tx.message.findUnique({
          where: {
            channel_clientMessageId: {
              channel: dto.channel,
              clientMessageId: dto.clientMessageId,
            },
          },
        });

        if (existingMessage) {
          return existingMessage;
        }
      }

      // Create message
      try {
        const message = await tx.message.create({
          data: {
            conversationId: conversation.id,
            channel: dto.channel,
            direction: 'OUTBOUND',
            text: dto.content,
            status: 'PENDING',
            clientMessageId: dto.clientMessageId || null,
          },
        });

        // Update conversation lastMessageAt
        await tx.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: new Date() },
        });

        return message;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            // Unique constraint violation - idempotency case
            const existingMessage = await tx.message.findUnique({
              where: {
                channel_clientMessageId: {
                  channel: dto.channel,
                  clientMessageId: dto.clientMessageId!,
                },
              },
            });
            if (existingMessage) {
              return existingMessage;
            }
          }
        }
        throw error;
      }
    });
  }
}

