# Protótipo: mapa e planeador para autocaravanas

Página de teste, não indexada. Tudo corre no browser (HTML, CSS e JavaScript), sem servidor.

- `index.html`, `css/`, `js/app.js`: o site.
- `js/data.js`: gerado por `tools/build_data.py` a partir do OpenStreetMap (água, casas de banho, parques, restaurantes e cafés), dos tempos de estrada do OSRM, dos alojamentos e do mapa de dicas da Your Key e de `data/pois.json`.
- O percurso de cada dia no mapa vem na hora do servidor de demonstração do OSRM (router.project-osrm.org), que serve para testes. Num site a sério deve usar-se um servidor próprio ou outro serviço de rotas.
- `data/pois.json`: os sítios a visitar, o tempo recomendado em cada um e os avisos de estrada. Editável à mão.

Dados de mapa: © colaboradores do OpenStreetMap (ODbL).
