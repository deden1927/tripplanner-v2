import { qaServer } from './qa-server.js';
export default async function teardown() {
  await qaServer('stop');
}
