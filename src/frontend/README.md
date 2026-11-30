<p align="center">
  <img src="../../assets/branding/logo-oficial.png" alt="Logotipo de Recuerdos" width="80">
</p>

<h1 align="center">Interfaz web de Recuerdos</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.4.6-black?logo=nextdotjs&logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-5.9.3-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

La interfaz está desarrollada con Next.js, React y TypeScript. Se comunica con la API de Recuerdos para consultar y guardar perfiles, obras, colecciones y sus datos asociados.

## Requisitos

- Node.js 24 LTS.
- npm.
- La API de Recuerdos en ejecución para iniciar sesión, consultar las obras y guardar cambios.

## Instalación y desarrollo

Desde `src/frontend`, instala las dependencias e inicia el servidor de desarrollo:

```powershell
npm ci
npm run dev
```

La aplicación se abre en `http://localhost:3000`. Por defecto, se conecta con la API local en `http://localhost:5133`.

## Configuración de la API

La variable `RECUERDOS_API_URL` permite indicar otra dirección para la API. En PowerShell, se define antes de iniciar la aplicación:

```powershell
$env:RECUERDOS_API_URL = 'http://localhost:5133'
npm run dev
```

Next.js utiliza esta dirección para reenviar las peticiones de `/api/` al backend. Si se prepara una versión de producción, la variable debe estar definida antes de ejecutar `npm run build`.

## Organización del código

- `app/page.tsx`: Pantalla principal y navegación entre la galería, las colecciones, los perfiles y la cuenta.
- `app/layout.tsx`: Estructura general de la aplicación.
- `app/api.ts`: Tipos de datos y funciones compartidas para comunicarse con la API.
- Componentes de `app/`: Formularios, visor de obras, herramientas de edición, etiquetas, notas de voz y otras partes de la interfaz.
- `app/globals.css`: Estilos de la aplicación y adaptación a distintos tamaños de pantalla.
- `next.config.ts`: Configuración de Next.js y conexión con el backend.

## Comandos disponibles

| Comando | Función |
| --- | --- |
| `npm ci` | Instala las dependencias con las versiones del archivo de bloqueo. |
| `npm run dev` | Inicia el servidor de desarrollo. |
| `npm run typecheck` | Comprueba los tipos de TypeScript. |
| `npm run build` | Prepara la aplicación para producción. |
| `npm run start` | Inicia la versión compilada; requiere ejecutar antes `npm run build`. |
