export async function checksumRows(rows) {
  const input = new TextEncoder().encode(JSON.stringify(rows));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  return [
    `${rows.length} 条记录 · ${input.byteLength} B`,
    Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join(''),
  ];
}
