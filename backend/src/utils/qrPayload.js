function buildSheepQrPayload(sheepId) {
  return `SHEEP:${sheepId}`;
}

function parseSheepQrPayload(text) {
  if (!text) return null;
  const match = String(text).match(/^SHEEP:(.+)$/);
  return match?.[1] || null;
}

module.exports = { buildSheepQrPayload, parseSheepQrPayload };

