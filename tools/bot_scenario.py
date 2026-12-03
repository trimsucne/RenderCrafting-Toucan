# Escenario para tools/headless.py: el piloto automático (?bot) juega la
# marcha LEVEL (0 a 4) y muestra el avance; al final, BOT WIN (con el
# tiempo, que sirve de "par" para las estrellas) o BOT LOSE.
import time
LEVEL = int(__import__('os').environ.get('LEVEL', '0'))
def run(b):
    b.go("http://localhost:8037/?bot")
    b.wait(2)
    b.js(f"Progress.unlock({LEVEL}); startPlaying('PLAY', {LEVEL}); 0")
    t0 = time.time()
    last = None
    while time.time() - t0 < 330:
        b.wait(8)
        r = b.js("[state.current.name, (100*game.player.place.s/game.world.route.length)|0, game.player.emotion|0, game.crowd.active().length, game.crowd.joined, game.weather.describe(), game.tarp.on, frameRate()|0, game.megaphone.charge|0, game.crowd.marchers.filter(m=>m.leaving).length]")
        print(int(time.time()-t0), r, flush=True)
        if r[0] != 'playing':
            break
    b.shot(f"bot_level{LEVEL}")
