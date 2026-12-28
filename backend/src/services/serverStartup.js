export async function startListeningAfterRedisReady({ checkRedis, listen, onRedisError }) {
  try {
    await checkRedis();
  } catch (error) {
    onRedisError(error);
    return null;
  }
  return listen();
}
