# Herramientas

Scripts de desarrollo (no se publican con el juego). Solo usan la
biblioteca estándar de Python 3.

## `fetch_osm.py`: rutas reales

Genera `tropel/data/routes.js` con datos de OpenStreetMap: la forma de
cada ruta, las alturas de los edificios a lado y lado y los lugares
conocidos. Lo descargado queda en `cache/` (ignorado por git).

```bash
python3 tools/fetch_osm.py            # usa la caché
python3 tools/fetch_osm.py --refresh  # vuelve a descargar
```

## `headless.py` + `bot_scenario.py`: probar y calibrar

Abren el juego en un Firefox sin ventana y el piloto automático juega
una marcha. Sirve para comprobar que cada nivel se puede pasar y para
medir el tiempo par de las estrellas (`par` en `LevelManager.ROUTES`).

```bash
cd tropel && python3 -m http.server 8037 &   # el juego en localhost
cd .. && LEVEL=0 python3 tools/headless.py tools/bot_scenario.py
```

Cada corrida usa un puerto y un perfil nuevos. Si se interrumpe, puede
quedar un Firefox sin ventana abierto; se cierra con
`pkill -f "remote-debugging-port=9"` (o al reiniciar).
