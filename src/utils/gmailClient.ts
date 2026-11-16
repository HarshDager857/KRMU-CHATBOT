/**
 * Pure presentation helper for masking email addresses in the UI.
 * Roll number generation and email dispatch are handled exclusively on the server.
 */
export function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0 || atIndex === clean.length - 1) {
    return 'your Google email';
  }
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}
