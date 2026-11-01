# API de Recuerdos

En desarrollo, la API usa la base de datos `ArteInfantil` de SQL Server LocalDB con autenticación de Windows. Ejecuta estos comandos desde `src/backend`.

```powershell
dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet ef database update --project ArteInfantil.Infrastructure --startup-project ArteInfantil.Api
dotnet run --project ArteInfantil.Api --launch-profile https
```

La conexión se puede cambiar con la variable `ConnectionStrings__FamilyDatabase`. Fuera del entorno de desarrollo, hay que configurarla antes de iniciar la API.

El registro y el inicio de sesión reciben un JSON con `email` y `password`. La contraseña debe tener al menos 12 caracteres e incluir mayúscula, minúscula, número y símbolo. Al iniciar sesión, la API devuelve una cookie. Las peticiones a las rutas de perfiles deben incluirla.

| Método | Ruta | Operación |
| --- | --- | --- |
| POST | `/api/account/register` | Registrar una cuenta familiar |
| POST | `/api/account/login` | Iniciar sesión |
| GET | `/api/account/session` | Consultar la sesión |
| POST | `/api/account/logout` | Cerrar sesión |
| GET | `/api/child-profiles` | Listar los perfiles de la cuenta |
| POST | `/api/child-profiles` | Crear un perfil |
| GET | `/api/child-profiles/{id}` | Consultar un perfil |
| PUT | `/api/child-profiles/{id}` | Editar un perfil |
| DELETE | `/api/child-profiles/{id}` | Eliminar un perfil |

Al crear o editar un perfil, envía `name` y `birthDate`. Escribe la fecha como `AAAA-MM-DD`, por ejemplo, `2020-05-14`.

En desarrollo, la descripción de la API está disponible en `https://localhost:7281/openapi/v1.json`.
