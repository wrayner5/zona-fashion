
import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join, resolve } from 'node:path'
import { spawn, type ChildProcess } from 'node:child_process'
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  copyFileSync,
  readFileSync
} from 'node:fs'
import type { WriteStream } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

app.setName('ZONA FASHION')

const userDataDirectory = join(app.getPath('appData'), 'ZonaFashion')
app.setPath('userData', userDataDirectory)

const API_URL = 'http://127.0.0.1:8000/api/v1'

let mainWindow: BrowserWindow | null = null
let backendProcess: ChildProcess | null = null
let backendLogStream: WriteStream | null = null
let backendStartupError: string | null = null

function getDevelopmentBackendDirectory(): string {
  return resolve(app.getAppPath(), '..', 'backend')
}

function ensureRuntimeConfig(): boolean {
  const configDirectory = app.getPath('userData')
  const envPath = join(configDirectory, '.env')

  mkdirSync(configDirectory, { recursive: true })

  if (!existsSync(envPath)) {
    if (!app.isPackaged) {
      const developmentEnv = join(getDevelopmentBackendDirectory(), '.env')

      if (existsSync(developmentEnv)) {
        copyFileSync(developmentEnv, envPath)
      }
    }

    if (!existsSync(envPath)) {
      const templatePath = app.isPackaged
        ? join(process.resourcesPath, 'backend', '.env.example')
        : join(getDevelopmentBackendDirectory(), '.env.example')

      if (existsSync(templatePath)) {
        copyFileSync(templatePath, envPath)
      }
    }
  }

  if (!existsSync(envPath)) {
    return false
  }

  const configuration = readFileSync(envPath, 'utf8')

  return !/(CAMBIAR_PASSWORD|REEMPLAZAR_POR|CHANGE_ME)/i.test(configuration)
}

function getBackendExecutable(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'backend', 'zona_api.exe')
  }

  return join(
    getDevelopmentBackendDirectory(),
    'build',
    'dist',
    'zona_api',
    'zona_api.exe'
  )
}

async function backendIsReady(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/health/ready`, {
      signal: AbortSignal.timeout(1500)
    })

    if (!response.ok) {
      return false
    }

    const result = (await response.json()) as { status?: string }

    return result.status === 'ready'
  } catch {
    return false
  }
}

async function waitForBackend(): Promise<void> {
  const timeout = Date.now() + 60_000
  let lastError = 'El backend todavía no responde.'

  while (Date.now() < timeout) {
    if (backendStartupError) {
      throw new Error(backendStartupError)
    }

    if (
      backendProcess &&
      (backendProcess.exitCode !== null || backendProcess.signalCode !== null)
    ) {
      throw new Error('El proceso de FastAPI se cerró durante el inicio.')
    }

    try {
      const response = await fetch(`${API_URL}/health/ready`, {
        signal: AbortSignal.timeout(2000)
      })

      if (response.ok) {
        const result = (await response.json()) as { status?: string }

        if (result.status === 'ready') {
          return
        }
      } else {
        lastError = `La API respondió con HTTP ${response.status}.`
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }

    await delay(500)
  }

  throw new Error(
    `No fue posible iniciar FastAPI y comprobar PostgreSQL. ${lastError}`
  )
}

async function startBackend(): Promise<void> {
  // Reutilizar una API compatible que ya esté funcionando.
  if (await backendIsReady()) {
    return
  }

  const executable = getBackendExecutable()

  if (!existsSync(executable)) {
    throw new Error(`No se encuentra el ejecutable del backend:\n${executable}`)
  }

  const configDirectory = app.getPath('userData')
  const logPath = join(configDirectory, 'backend.log')

  backendStartupError = null

  backendLogStream = createWriteStream(logPath, { flags: 'a' })
  backendLogStream.write(`\n\n===== INICIO ${new Date().toISOString()} =====\n`)

  backendProcess = spawn(executable, [], {
    cwd: configDirectory,
    windowsHide: true,
    env: {
      ...process.env,
      API_HOST: '127.0.0.1',
      API_PORT: '8000'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  backendProcess.stdout?.pipe(backendLogStream)
  backendProcess.stderr?.pipe(backendLogStream)

  backendProcess.once('error', (error) => {
    backendStartupError = error.message
    backendLogStream?.write(`ERROR: ${error.message}\n`)
  })

  backendProcess.once('exit', (code, signal) => {
    if (code !== 0) {
      backendStartupError =
        `FastAPI terminó inesperadamente. Código: ${code}; señal: ${signal}.`
    }

    backendLogStream?.write(
      `\n===== FIN DEL BACKEND: código=${code}, señal=${signal} =====\n`
    )
  })

  await waitForBackend()
}

function stopBackend(): void {
  if (backendProcess && backendProcess.exitCode === null) {
    backendProcess.kill()
  }

  backendProcess = null

  if (backendLogStream) {
    backendLogStream.end()
    backendLogStream = null
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#f5f2ee',
    ...(process.platform !== 'darwin' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url)
    }

    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.zonafashion.desktop')

  app.on('browser-window-created', (_event, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  ipcMain.handle('zona:get-app-version', () => app.getVersion())

  if (!ensureRuntimeConfig()) {
    const configPath = join(app.getPath('userData'), '.env')

    await dialog.showMessageBox({
      type: 'warning',
      title: 'Configuración inicial de ZONA FASHION',
      message: 'Se necesita configurar la conexión con PostgreSQL.',
      detail:
        `Abre este archivo:\n${configPath}\n\n` +
        'Configura DATABASE_URL y SECRET_KEY. Guarda los cambios y vuelve a abrir ZONA FASHION.'
    })

    app.quit()
    return
  }

  try {
    await startBackend()
    createWindow()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const logPath = join(app.getPath('userData'), 'backend.log')

    await dialog.showMessageBox({
      type: 'error',
      title: 'No se pudo iniciar ZONA FASHION',
      message: 'No fue posible iniciar el servicio local.',
      detail:
        `${message}\n\n` +
        'Comprueba que PostgreSQL esté iniciado y que la configuración sea correcta.\n\n' +
        `Registro de diagnóstico: ${logPath}`
    })

    app.quit()
    return
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  stopBackend()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
