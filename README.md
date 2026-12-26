# app-de-entrenamiento-para-porteros

- **GK LAB** (raíz): cuaderno para entrenadores de porteros. Los datos de la RFFM se renuevan con `python3 actualizar.py`.
- **Infantil A** (`infantil/`): partidos, resultados y clasificación de Primera Infantil, Grupo 9.
  - `infantil/sync.py` descarga los datos de rffm.es y `.github/workflows/infantil-rffm.yml` lo ejecuta solo. GitHub solo respeta el horario en la rama principal.
  - `infantil/base.json` y `infantil/img/` tienen las ligas, equipos, escudos y equipaciones de partida.
  - Pruebas: `node infantil/pruebas/prueba.js`
