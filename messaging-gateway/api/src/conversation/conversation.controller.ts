import { Controller, Get, Param } from '@nestjs/common';
import { ConversationService } from './conversation.service';

@Controller('inbox')
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Get(':channel/:participantId')
  async getInbox(
    @Param('channel') channel: string,
    @Param('participantId') participantId: string,
  ) {
    return await this.conversationService.getInbox(channel, participantId);
  }
}


