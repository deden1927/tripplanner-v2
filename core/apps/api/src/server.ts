import { createApp } from './app.js';
import { parseEnvironment } from './environment.js';

const env = parseEnvironment(process.env);
const app = await createApp();
await app.listen({ port: env.PORT, host: env.HOST });
const close = async () => {
  await app.close();
};
process.once('SIGINT', () => {
  void close();
});
process.once('SIGTERM', () => {
  void close();
});
