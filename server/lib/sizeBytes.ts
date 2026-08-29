export function sizeBytesToNumber(value: bigint | number): number {
  return typeof value === 'bigint' ? Number(value) : value
}
