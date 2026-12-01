import { Config } from '../../shared/config';

/** Delivery is replaceable (ADR-008): an SMS provider or Knight21 Flow implements this. */
export interface OtpSender {
  send(mobile: string, code: string): Promise<void>;
}

export const OTP_SENDER = Symbol('OTP_SENDER');

/** Development only: prints the code to the server console. */
class ConsoleOtpSender implements OtpSender {
  async send(mobile: string, code: string) {
    console.log(`[dev OTP] number ending ${mobile.slice(-4)}: ${code}`);
  }
}

/** No real provider is connected yet, so the server refuses to start outside development. */
export function otpSenderFromEnv(config: Config, env: NodeJS.ProcessEnv = process.env): OtpSender {
  if (env.OTP_SENDER !== 'console') throw new Error('OTP_SENDER is not set: no SMS provider is implemented yet');
  if (config.nodeEnv !== 'development') throw new Error('The console OTP sender is allowed only in development');
  return new ConsoleOtpSender();
}
