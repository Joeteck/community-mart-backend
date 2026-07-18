import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';

interface PushJobData {
  tokens: string[];
  title: string;
  body: string;
  data: Record<string, unknown>;
}

// Consumes queued push notification jobs and delivers them via Expo's push service.
// Kept as a separate worker so a slow/failed push provider never blocks the API request path.
@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);
  private expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN || undefined });

  async process(job: Job<PushJobData>): Promise<void> {
    const { tokens, title, body, data } = job.data;

    const messages: ExpoPushMessage[] = tokens
      .filter((token) => Expo.isExpoPushToken(token))
      .map((token) => ({ to: token, sound: 'default', title, body, data }));

    if (messages.length === 0) return;

    const chunks = this.expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      try {
        await this.expo.sendPushNotificationsAsync(chunk);
      } catch (error) {
        this.logger.error('Failed to send push notification chunk', error as Error);
      }
    }
  }
}
