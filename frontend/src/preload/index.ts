import { contextBridge, ipcRenderer } from 'electron'

const zonaFashionApi = Object.freeze({
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('zona:get-app-version') as Promise<string>
})

contextBridge.exposeInMainWorld('zonaFashion', zonaFashionApi)
