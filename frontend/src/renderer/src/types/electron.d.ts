export {}

declare global {
  interface Window {
    zonaFashion: {
      getAppVersion: () => Promise<string>
    }
  }
}