import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

interface WebhookPayload {
  eventId: string;
  channel: string;
  from: string;
  text: string;
  timestamp?: string;
}

@Injectable()
export class WebhookService {
  constructor(private readonly prisma: PrismaService) {}

  async processWebhook(payload: any) {
    const webhookData = this.parseWebhookPayload(payload);

    return await this.prisma.$transaction(async (tx) => {
      // Check idempotency - try to create webhook event
      let webhookEvent;
      try {
        webhookEvent = await tx.webhookEvent.create({
          data: {
            eventId: webhookData.eventId,
            provider: 'mock-meta',
            channel: webhookData.channel,
            from: webhookData.from,
            text: webhookData.text,
            timestamp: webhookData.timestamp ? new Date(webhookData.timestamp) : new Date(),
            processedAt: new Date(),
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            // Unique constraint violation - duplicate webhook
            const existingEvent = await tx.webhookEvent.findUnique({
              where: {
                provider_eventId: {
                  provider: 'mock-meta',
                  eventId: webhookData.eventId,
                },
              },
            });
            if (existingEvent) {
              // Already processed, return existing event
              return {
                webhookEvent: existingEvent,
                message: null,
                duplicate: true,
              };
            }
          }
        }
        throw error;
      }

      // Find or create conversation
      let conversation = await tx.conversation.findUnique({
        where: {
          channel_participantId: {
            channel: webhookData.channel,
            participantId: webhookData.from,
          },
        },
      });

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            channel: webhookData.channel,
            participantId: webhookData.from,
            status: 'open',
            unreadCount: 1,
          },
        });
      } else {
        // Increment unreadCount
        await tx.conversation.update({
          where: { id: conversation.id },
          data: {
            unreadCount: {
              increment: 1,
            },
            lastMessageAt: new Date(),
          },
        });
      }

      // Create inbound message
      const message = await tx.message.create({
        data: {
          conversationId: conversation.id,
          channel: webhookData.channel,
          direction: 'INBOUND',
          text: webhookData.text,
          status: 'RECEIVED',
        },
      });

      return {
        webhookEvent,
        message,
        duplicate: false,
      };
    });
  }

  private parseWebhookPayload(payload: any): WebhookPayload {
    // Parse provider payload - adjust based on actual structure
    return {
      eventId: payload.eventId || payload.id || `evt_${Date.now()}`,
      channel: payload.channel || 'whatsapp',
      from: payload.from || payload.participantId,
      text: payload.text || payload.content || payload.message || '',
      timestamp: payload.timestamp || payload.createdAt,
    };
  }
}

