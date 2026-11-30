<p align="center">
  <img src="../../assets/branding/logo-oficial.png" alt="Logotipo de Recuerdos" width="80">
</p>

<h1 align="center">Backend y API de Recuerdos</h1>

<p align="center">
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" alt=".NET 10">
  <img src="https://img.shields.io/badge/ASP.NET_Core-10-512BD4?logo=dotnet&logoColor=white" alt="ASP.NET Core">
  <img src="https://img.shields.io/badge/SQL_Server-CC2927?logo=microsoftsqlserver&logoColor=white" alt="SQL Server">
</p>

El backend está desarrollado con ASP.NET Core y .NET 10. Expone la API que utiliza la interfaz web y organiza el acceso a la base de datos y a los archivos de las obras.

## Requisitos

- .NET 10 SDK.
- SQL Server Express LocalDB para el desarrollo local en Windows.
- FFmpeg en el PATH para procesar notas de voz.

Los comandos siguientes se ejecutan en PowerShell desde `src/backend`.

## Preparación de la base de datos

Restaura las herramientas de .NET y crea o actualiza la base de datos local:

```powershell
dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet ef database update --project ArteInfantil.Infrastructure --startup-project ArteInfantil.Api
```

La configuración de desarrollo utiliza la instancia `(localdb)\MSSQLLocalDB` y una base de datos llamada `ArteInfantil`.

## Inicio de la API

```powershell
dotnet run --project ArteInfantil.Api --launch-profile http
```

La API se inicia en `http://localhost:5133`. Este perfil activa el entorno `Development`.

## Consulta de los endpoints

Con la API en ejecución en el entorno de desarrollo, se puede abrir `http://localhost:5133/openapi/v1.json`.

Esta dirección devuelve un documento JSON con la descripción de las rutas, los parámetros y las respuestas de la API. Puede consultarse directamente o importarse en una herramienta compatible con OpenAPI, como Postman. Las operaciones que requieren autenticación mantienen sus controles de acceso.

## Organización del código

| Proyecto | Contenido |
| --- | --- |
| `ArteInfantil.Domain` | Entidades y reglas que deben cumplir sus datos. |
| `ArteInfantil.Application` | Interfaces que definen las operaciones de acceso a los datos, almacenamiento y procesamiento. |
| `ArteInfantil.Infrastructure` | Implementación del acceso a SQL Server con Entity Framework Core, almacenamiento de fotografías y procesamiento de audio. |
| `ArteInfantil.Api` | Controladores que reciben las peticiones, autenticación, permisos y configuración de la aplicación. |

## Configuración

Los valores pueden definirse mediante variables de entorno antes de iniciar la API. El doble guion bajo separa los niveles de configuración de ASP.NET Core.

| Variable | Función | Valor por defecto en desarrollo |
| --- | --- | --- |
| `ConnectionStrings__FamilyDatabase` | Conexión con SQL Server. | Instancia `(localdb)\MSSQLLocalDB`, base de datos `ArteInfantil` y autenticación de Windows. |
| `ArtworkPhotos__Directory` | Carpeta donde se almacenan las fotografías fuera del directorio público. | `%LOCALAPPDATA%\ArteInfantil\ArtworkPhotos`. |
| `AudioProcessing__FfmpegPath` | Ruta al ejecutable de FFmpeg. | `ffmpeg`, disponible en el PATH. |

Por ejemplo, si FFmpeg no está en el PATH:

```powershell
$env:AudioProcessing__FfmpegPath = 'C:\ffmpeg\bin\ffmpeg.exe'
dotnet run --project ArteInfantil.Api --launch-profile http
```

## Copias de seguridad

La copia de seguridad debe incluir la base de datos y la carpeta de fotografías configurada. Guardar únicamente la base de datos no conserva los archivos de imagen.
