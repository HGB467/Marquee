const ID_REGEX = /^[A-Za-z0-9_-]+$/;

export function isValidId(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    ID_REGEX.test(value)
  );
}

export function isValidRoomId(value) {
  return isValidId(value);
}

export function isValidUploadId(value) {
  return isValidId(value);
}

export function sanitizeText(value, maxLength = 1000) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}
