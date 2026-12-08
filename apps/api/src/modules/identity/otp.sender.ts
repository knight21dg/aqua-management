import { Config } from '../../shared/config';

/** Delivery is replaceable (ADR-008): an SMS provider or Knight21 Flow implements this. */
export interface OtpSender {
  /** Set only by the test sender: the code to expect instead of a random one. */
  readonly fixedCode?: string;
  send(mobile: string, code: string): Promise<void>;
}

export const OTP_SENDER = Symbol('OTP_SENDER');

/** Development only: prints the code to the server console. */
class ConsoleOtpSender implements OtpSender {
  async send(mobile: string, code: string) {
    console.log(`[dev OTP] number ending ${mobile.slice(-4)}: ${code}`);
  }
}

/** Development only: sends nothing, and the code is always 123456 for any number. */
class TestOtpSender implements OtpSender {
  readonly fixedCode = '123456';
  async send() {}
}

/** No real provider is connected yet, so the server refuses to start outside development. */
export function otpSenderFromEnv(config: Config, env: NodeJS.ProcessEnv = process.env): OtpSender {
  const kind = env.OTP_SENDER;
  if (kind !== 'console' && kind !== 'test') {
    throw new Error('OTP_SENDER is not set: no SMS provider is implemented yet');
  }
  if (config.nodeEnv !== 'development') throw new Error(`The ${kind} OTP sender is allowed only in development`);
  return kind === 'test' ? new TestOtpSender() : new ConsoleOtpSender();
}
