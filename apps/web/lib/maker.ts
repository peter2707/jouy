/** Server only. Who made Jouy, from settings, so personal details are never in the public code. */
export function getMaker() {
  const { MAKER_NAME, MAKER_EMAIL, CONTACT_EMAIL, MAKER_LINKEDIN, MAKER_GITHUB } = process.env;
  if (!MAKER_NAME) {
    return null;
  }
  return {
    name: MAKER_NAME,
    email: MAKER_EMAIL || CONTACT_EMAIL,
    links: [
      { label: 'LinkedIn', url: MAKER_LINKEDIN },
      { label: 'GitHub', url: MAKER_GITHUB },
    ].filter((link): link is { label: string; url: string } =>
      Boolean(link.url?.startsWith('https://')),
    ),
  };
}
