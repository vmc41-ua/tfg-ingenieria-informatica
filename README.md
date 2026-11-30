<p align="center">
  <img src="assets/branding/logo-oficial.png" alt="Logotipo de Recuerdos" width="110">
</p>

<h1 align="center">Recuerdos</h1>

<p align="center">
  Una aplicación web para almacenar y organizar las creaciones infantiles.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.4.6-black?logo=nextdotjs&logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-5.9.3-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" alt=".NET 10">
  <img src="https://img.shields.io/badge/SQL_Server-CC2927?logo=microsoftsqlserver&logoColor=white" alt="SQL Server">
</p>

<p align="center">
  <img src="assets/screenshots/recuerdos-acceso.png" alt="Pantalla de acceso de Recuerdos" width="900">
</p>

<p align="center">
  <img src="assets/screenshots/recuerdos-galeria.jpg" alt="Galería de Recuerdos con filtros de búsqueda y dibujos infantiles" width="900">
</p>

Recuerdos se ha desarrollado como Trabajo de Fin de Grado de Ingeniería Informática en la Universidad de Alicante. Permite al usuario conservar los dibujos preciados de sus seres queridos mediante un software dedicado a ello. Se suben las fotografías, se editan y se especifican sus detalles. De esta manera, se almacenan en una galería organizada y pueden agruparse en colecciones.

## Funciones principales

- Crear perfiles infantiles y guardar obras con sus fotografías y datos.
- Añadir notas de voz, etiquetas sobre el dibujo y relaciones entre obras.
- Buscar y filtrar obras desde la galería.
- Organizar dibujos en colecciones y descargar álbumes en PDF o copias en ZIP.
- Compartir el acceso a un perfil mediante una invitación.

## Tecnologías

- Interfaz: Next.js, React y TypeScript.
- Servidor: ASP.NET Core con C# y .NET 10.
- Persistencia: SQL Server y Entity Framework Core.

## Organización del repositorio

- `src/frontend/`: Interfaz web.
- `src/backend/`: API y acceso a los datos.
- `assets/branding/`: Logotipo y recursos de marca.
- `assets/screenshots/`: Capturas de la aplicación.

## Requisitos para el desarrollo local

- .NET 10 SDK.
- SQL Server Express LocalDB.
- Node.js 24 LTS y npm.
- FFmpeg en el PATH para procesar notas de voz.

## Puesta en marcha

Los siguientes pasos están preparados para Windows y PowerShell. Ejecuta los comandos desde la carpeta principal del repositorio.

En una terminal, inicia la API y prepara la base de datos:

```powershell
cd src/backend
dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet ef database update --project ArteInfantil.Infrastructure --startup-project ArteInfantil.Api
dotnet run --project ArteInfantil.Api --launch-profile http
```

En otra terminal, inicia la aplicación web:

```powershell
cd src/frontend
npm ci
npm run dev
```

Abre `http://localhost:3000`. La API local utiliza `http://localhost:5133`.

Al acceder por primera vez, crea una cuenta y añade un perfil infantil. Después podrás subir dibujos, completar sus datos y consultarlos desde la galería.

