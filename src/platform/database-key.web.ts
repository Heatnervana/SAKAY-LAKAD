// The browser preview has no SecureStore or SQLCipher, so its databases stay
// in the browser's own storage without encryption. Devices use database-key.ts.
export async function databaseKey(_fileName: string): Promise<string | null> {
  return null;
}
