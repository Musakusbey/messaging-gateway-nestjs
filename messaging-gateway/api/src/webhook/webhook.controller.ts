import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { WebhookService } from './webhook.service';

@Controller('webhooks')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Post('meta')
  @HttpCode(HttpStatus.OK)
  async processWebhook(@Body() payload: any) {
    return await this.webhookService.processWebhook(payload);
  }
}


