# T3 · Primera nit amb la Iaia

Guió que recorre una persona que entra per primera vegada des d’un mòbil:

1. Al menú, **«Com es juga»** mostra els set passos abans de començar: cavar, Cau, Forn, Mà, caramels i Por, «Crida un Butoni» i defensa de la Perola.
2. **«Tria un poble»** obri el mapa. Morella és el primer punt disponible; Peníscola, Castelló i Vila-real es veuen, però no tapen Morella ni es poden obrir encara.
3. Triar **Morella · el Sexenni** porta al nivell real. Després de la intro, la Iaia mostra **Objectiu 1/7: Cava una casella de roca** i el rellotge queda congelat fins que la persona faça el pas.
4. Els passos següents presenten Cau, Forn, Mà, caramels/Por, l’encanteri i la defensa. En acabar, el rellotge es posa en marxa.
5. Les explicacions de **Valentia**, **BU** i **onades** apareixen només en el primer fet corresponent; expliquen que ningú pren mal i que BU no lleva vida.

## Captures de la ruta mòbil

| Moment | Fitxer |
| --- | --- |
| Guia inicial amb els set passos | `captures/t3/01-guia-mobil.jpg` |
| Mapa amb els quatre pobles en punts independents | `captures/t3/02-mapa-mobil.jpg` |
| Primer objectiu de la Iaia | `captures/t3/03-primer-objectiu-mobil.jpg` |

## Reproducció

Des de `joc/`:

```sh
python3 -m http.server 8123 --bind 0.0.0.0
AWS_LAMBDA_JS_RUNTIME=nodejs22.x \
  node proves/t3_flux_tutorial_browser.mjs http://127.0.0.1:8123 captures/t3
```

El recorregut de navegador comprova la navegació real, el panell del tutorial i les dianes tàctils de 44 px. Les proves `tutorial.prova.mjs` i `t3_tutorial_iaia.prova.mjs` comproven respectivament els set passos complets i les explicacions d’una sola volta.
