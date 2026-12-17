declare module 'maidenhead' {
  interface MaidenheadStatic {
    toLatLon(locator: string): [number, number] | null;
    valid(locator: string): boolean;
  }
  const Maidenhead: MaidenheadStatic;
  export default Maidenhead;
}
