export function toJSON(_document, result) {
  const { _id, __v, passwordHash, ...fields } = result;
  return { ...fields, id: _id.toString() };
}
