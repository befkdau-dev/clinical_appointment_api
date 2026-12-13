/** Limits per client IP per minute. Functions, so they can be changed through the environment. */
export const globalLimit = () => Number(process.env.RATE_LIMIT ?? 100);

/** Stricter limit for routes that accept passwords or reset tokens. */
export const authLimit = {
  default: {
    ttl: 60_000,
    limit: () => Number(process.env.AUTH_RATE_LIMIT ?? 20),
  },
};
