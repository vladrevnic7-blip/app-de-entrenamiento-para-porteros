#!/bin/bash
# Ejecuta todas las pruebas de la app en tandas de cuatro. Necesita Node con Playwright y Python 3
cd "$(dirname "$0")"; mkdir -p capturas; O=$(mktemp -d); port=8140
t() { n=$1; shift; port=$((port+1)); ( env PORT=$port "$@" > "$O/$n" 2>&1; echo $? > "$O/$n.fin" ) & }
t liga N=l W=1280 node liga.js; t liga-movil N=lm W=390 node liga.js; t escudos node escudos.js; t contraste node contraste.js; wait
t recorrido node recorrido.js; t recorrido-movil MOVIL=1 node recorrido.js; t otros node otros.js; t paleta node paleta.js; wait
t detalles node detalles.js; t web node web.js; t basico node base.js; t resultados python3 resultados.py; t ejemplos node ejemplos.js; wait
mal=0; for f in "$O"/*.fin; do n=$(basename "$f" .fin); if [ "$(cat "$f")" = 0 ] && grep -qE "^ERR ninguno|^sin errores|fallos: ninguno|cuadran con" "$O/$n"; then echo "bien  $n"; else echo "MAL   $n"; tail -n 8 "$O/$n"; mal=1; fi; done; rm -r "$O"; exit $mal
