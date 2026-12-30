<img src="public/logo.svg" width="88" alt="Logo da Órbita">

# Órbita

Coleção pessoal de produtos Samsung Galaxy com vitrine em 3D e sistema de gestão (CRUD) em Node.js + Express.

## Como rodar

```bash
npm install
npm start
```

Abra http://localhost:3001

## Páginas

| Rota | O que tem |
| --- | --- |
| `/` | Hero com vídeo, órbita 3D dos produtos, vitrine guiada pelo scroll, coleção, números e atalhos de gestão |
| `/painel` | Adicionar, atualizar, excluir e buscar produtos (por nome e por quantidade) |
| `/produto?nome=...` | Visualizador 3D: girar, aproximar, trocar a cor e animar o produto |

As rotas antigas (`/adicionar-produto`, `/atualizar-produto`, `/excluir-produto`, `/buscar`, `/produtos`, `/buscar/produto-Nome`, `/buscar/produto-quantidade`) continuam funcionando e levam para as telas novas. Os `POST` antigos de formulário também funcionam.

## API

- `GET /api/produtos` (filtros opcionais `?q=` e `?quantidade=`)
- `GET /api/produtos/:nome`
- `POST /api/produtos`
- `PUT /api/produtos/:nome` (só altera os campos enviados; permite renomear)
- `DELETE /api/produtos/:nome`

Os dados ficam em `produtos.json`, no mesmo formato de antes (`nome`, `preço`, `quantidade`, `url_foto`).

## Modelos 3D

Cada produto ganha um modelo 3D feito em Three.js (`public/js/models.js`), escolhido pelo nome:

| Nome contém | Modelo |
| --- | --- |
| Book, notebook | Notebook com tampa que abre |
| Tab, tablet | Tablet com S Pen |
| Buds, fone | Estojo que abre com os fones |
| Fit, Watch, pulseira | Pulseira |
| TV, QLED | Smart TV (a tela passa um vídeo) |
| Lava, Seca | Lava e seca com tambor girando |
| Galaxy S / A / Z, celular | Smartphone com câmera tripla |
| Outro nome | Cartão de vidro com a foto do produto |

## Tecnologias

Express 5, Three.js, GSAP + ScrollTrigger, Lenis (scroll suave). As bibliotecas são servidas de `node_modules`, sem CDN. Os vídeos de fundo vêm da biblioteca gratuita do MotionSites. As fotos externas passam por um proxy com cache (`/img?url=`), salvo em `.cache/`.
