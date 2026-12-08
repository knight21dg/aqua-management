import 'reflect-metadata';
import { createApp } from './app';
import { alertSenderFromEnv } from './modules/alerts/alert.delivery';
import { otpSenderFromEnv } from './modules/identity/otp.sender';
import { loadConfig } from './shared/config';

async function main() {
  const config = loadConfig();
  const app = await createApp({
    config,
    otpSender: otpSenderFromEnv(config),
    alertSender: alertSenderFromEnv(config),
  });
  await app.listen(Number(process.env.PORT ?? 3100));
}

main().catch((error: Error) => {
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
});
