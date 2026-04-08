# Publish Release Action

Acción de GitHub para publicar releases y artefactos en BCI Seguros.

## Descripción

Esta acción automatiza la publicación de releases en GitHub, permitiendo adjuntar artefactos, actualizar notas de release y gestionar versiones de manera estandarizada.

## Características

- 🚀 Publica releases en GitHub con nombre, tag y notas personalizadas
- 📦 Adjunta artefactos generados por la build
- 📝 Permite actualizar notas de release existentes
- 🔒 Soporte para releases draft y pre-releases
- 🏷️ Versionado automático o manual

## Parámetros de entrada

- **tag-name**: Nombre del tag para el release (ej: `v1.2.3`). **Obligatorio**.
- **release-name**: Nombre descriptivo del release. **Obligatorio**.
- **release-notes**: Notas o changelog del release (opcional).
- **artifacts**: Ruta(s) a los artefactos a adjuntar (opcional).
- **draft**: Si el release debe crearse como borrador (`true` o `false`, por defecto: `false`).
- **prerelease**: Si el release es pre-release (`true` o `false`, por defecto: `false`).
- **update-notes**: Si debe actualizar las notas de un release existente (`true` o `false`, por defecto: `false`).

## Ejemplo de uso

```yaml
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Publicar Release
        uses: ./publish-release
        with:
          tag-name: 'v1.2.3'
          release-name: 'Release de Producción 1.2.3'
          release-notes: 'Cambios importantes en esta versión...'
          artifacts: './dist/app.zip'
          draft: false
          prerelease: false
          update-notes: true
```

## Notas

- El action utiliza el token de GitHub Actions (`GITHUB_TOKEN`) para publicar el release.
- Los artefactos deben existir antes de ejecutar la acción.
- Puedes personalizar la lógica de publicación modificando los scripts del action.

---
Equipo DevOps BCI Seguros


## Post-Notas

Para realizar cambios en el repositorio, deberas generar la versión de distribución de este Nodejs.
- Para esto necesitaras instalar Nodeja par Windows o Linux en tu equipo.
- Clonar este repositorio, realizar los cambios requeridos.
- Elimianr el directoerio **dist/** para regenerar una nueva Distribución.
- Una vez realizados los cambios proceder a ejecutar los siguientes comandos:

    npm install --save-dev @vercel/ncc
    npm run build

- Se debera validar que se haya creado nuevamente el directorio **dist/**.
- Relizar el Commit y el Push al Repositorio para reflajar los cambios.
- Una vez en el GitHub, ReCrear o crear un nuevo el Release para que los cambios sean considerados.


