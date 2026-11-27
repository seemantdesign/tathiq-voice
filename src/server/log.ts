import "server-only";

// Only an error's type and code. Messages can quote what was being parsed, which could
// be someone's health details, and these logs sit outside the 30-day deletion.
export function logServerError(where: string, error: unknown) {
  const { name, code } = error as { name?: string; code?: string };
  console.error(`[${where}]`, name, code);
}
