declare module 'jpeg-js' {
  export function encode(
    image: { data: Buffer | Uint8Array; width: number; height: number },
    quality?: number,
  ): { data: Buffer }
}
