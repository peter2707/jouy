/** The tests make hundreds of requests as the same few people, so they switch limits off. */
export const limitsAreOn = () => process.env.RATE_LIMITS !== 'off';
