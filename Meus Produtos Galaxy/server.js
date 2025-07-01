const fs = require('fs');
const path = require('path');
const express = require('express');

const app = express();
const port = 3001;

const produtoPath = path.join(__dirname, 'produtos.json');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Gera HTML estilizado para mensagens
function mensagemHtml(titulo, mensagem, tipo = 'success', voltarPara = '/') {
    // Mapeia tipos para cores e ícones correspondentes
    const tipos = {
        success: {
            cor: 'success',
            icone: 'check-circle-fill',
            btn: 'primary'
        },
        danger: {
            cor: 'danger',
            icone: 'exclamation-triangle-fill',
            btn: 'danger'
        },
        info: {
            cor: 'info',
            icone: 'info-fill',
            btn: 'info'
        },
        warning: {
            cor: 'warning',
            icone: 'exclamation-triangle-fill',
            btn: 'warning'
        }
    };

    const config = tipos[tipo] || tipos.success;

    return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${titulo}</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.0/font/bootstrap-icons.css">
        <style>
            body {
                background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .mensagem-container {
                transition: all 0.3s ease;
                border: none;
                border-radius: 15px;
                overflow: hidden;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
                max-width: 500px;
                width: 90%;
            }
            .mensagem-container:hover {
                transform: translateY(-5px);
                box-shadow: 0 15px 35px rgba(0, 0, 0, 0.15);
            }
            .btn-voltar {
                transition: all 0.3s ease;
                border-radius: 50px;
                padding: 8px 25px;
                font-weight: 500;
                letter-spacing: 0.5px;
            }
            .btn-voltar:hover {
                transform: translateY(-2px);
                box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
            }
            .icone-alerta {
                font-size: 2.5rem;
                margin-bottom: 1rem;
            }
        </style>
    </head>
    <body class="d-flex justify-content-center align-items-center min-vh-100 p-3">
        <div class="mensagem-container alert alert-${config.cor} text-center p-4" role="alert">
            <div class="icone-alerta text-${config.cor}">
                <i class="bi bi-${config.icone}"></i>
            </div>
            <h3 class="alert-heading fw-bold mb-3">${titulo}</h3>
            <p class="mb-4">${mensagem}</p>
            <div class="d-flex justify-content-center">
                <a href="${voltarPara}" class="btn btn-${config.btn} btn-voltar">
                    <i class="bi bi-arrow-left me-2"></i>Voltar
                </a>
            </div>
        </div>
        
        <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    </body>
    </html>
    `;
}
// Lê os produtos do arquivo JSON
function lerProdutos() {
    const data = fs.readFileSync(produtoPath, 'utf-8');
    return JSON.parse(data);
}

// Salva os produtos no arquivo JSON
function salvarDados(produtos) {
    fs.writeFileSync(produtoPath, JSON.stringify(produtos, null, 2));
}

// Rota principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Exibir todos os produtos em cards
function criarCard(produto) {
    const imagem = produto.url_foto && produto.url_foto.startsWith('http')
        ? produto.url_foto
        : 'https://via.placeholder.com/300x200?text=Sem+Imagem';

    return `
        <div class="col-md-4 mb-4">
            <div class="card h-100 shadow-sm">
                <img src="${imagem}" class="card-img-top" alt="${produto.nome}" style="object-fit: cover; height: 200px;">
                <div class="card-body">
                    <h5 class="card-title">${produto.nome}</h5>
                    <p class="card-text">Quantidade: ${produto.quantidade}</p>
                    <p class="card-text text-success">Preço: R$ ${produto.preço}</p>
                </div>
            </div>
        </div>
    `;
}

app.get('/produtos', (req, res) => {
    const produtos = lerProdutos();
    const cardsHtml = produtos.map(prod => criarCard(prod)).join('');
    const templatePath = path.join(__dirname, 'listarprodutos.html');
    let pageHtml = fs.readFileSync(templatePath, 'utf-8');
    pageHtml = pageHtml.replace('{{cardsHtml}}', cardsHtml);
    res.send(pageHtml);
});

// Adição de produto
app.get('/adicionar-produto', (req, res) => {
    res.sendFile(path.join(__dirname, 'adicionarproduto.html'));
});

app.post('/adicionar-produto', (req, res) => {
    const novoProduto = req.body;
    let produtos = lerProdutos();

    if (produtos.find(prod => prod.nome.toLowerCase() === novoProduto.nome.toLowerCase())) {
        return res.send(mensagemHtml('Erro!', 'Produto já existe.', 'danger', '/adicionar-produto'));
    }

    produtos.push(novoProduto);
    salvarDados(produtos);

    res.send(mensagemHtml('Sucesso!', 'Produto adicionado com sucesso!'));
});

// Atualização de produto
app.get('/atualizar-produto', (req, res) => {
    res.sendFile(path.join(__dirname, 'atualizarproduto.html'));
});

app.post('/atualizar-produto', (req, res) => {
    const { nome, novoPreço, novaQuantidade, novaUrl_foto } = req.body;
    let produtos = lerProdutos();

    const index = produtos.findIndex(prod => prod.nome.toLowerCase() === nome.toLowerCase());

    if (index === -1) {
        return res.send(mensagemHtml('Erro!', 'Produto não encontrado.', 'danger', '/atualizar-produto'));
    }

    produtos[index].preço = novoPreço;
    produtos[index].quantidade = novaQuantidade;
    produtos[index].url_foto = novaUrl_foto;

    salvarDados(produtos);
    res.send(mensagemHtml('Sucesso!', 'Dados do produto atualizados com sucesso!'));
});

// Exclusão de produto
app.get('/excluir-produto', (req, res) => {
    res.sendFile(path.join(__dirname, 'excluirproduto.html'));
});

app.post('/excluir-produto', (req, res) => {
    const { nome } = req.body;

    if (!nome) {
        return res.send(mensagemHtml('Erro!', 'Nome do produto não fornecido.', 'danger', '/excluir-produto'));
    }

    const produtos = lerProdutos();
    const index = produtos.findIndex(prod => prod.nome.toLowerCase() === nome.toLowerCase());

    if (index === -1) {
        return res.send(mensagemHtml('Erro!', 'Produto não encontrado.', 'danger', '/excluir-produto'));
    }

    res.send(`
        <script>
            if (confirm('Tem certeza de que deseja excluir o produto "${nome}"?')) {
                window.location.href = '/excluir-produto-confirmado?nome=${encodeURIComponent(nome)}';
            } else {
                window.location.href = '/excluir-produto';
            }
        </script>
    `);
});

app.get('/excluir-produto-confirmado', (req, res) => {
    const { nome } = req.query;

    if (!nome) {
        return res.send(mensagemHtml('Erro!', 'Nome do produto não fornecido.', 'danger', '/excluir-produto'));
    }

    let produtos = lerProdutos();
    const index = produtos.findIndex(prod => prod.nome.toLowerCase() === nome.toLowerCase());

    if (index === -1) {
        return res.send(mensagemHtml('Erro!', 'Produto não encontrado.', 'danger', '/excluir-produto'));
    }

    produtos.splice(index, 1);
    salvarDados(produtos);

    res.send(mensagemHtml('Sucesso!', `O produto "${nome}" foi excluído com sucesso!`));
});

// Buscar produto por nome
app.get('/buscar', (req, res) => {
    res.sendFile(path.join(__dirname, 'buscarproduto.html'));
});

app.get('/buscar/produto-Nome', (req, res) => {
    const nome = req.query.nome;

    const produtos = lerProdutos();
    const produtoEncontrado = produtos.find(produto =>
        produto.nome.toLowerCase() === nome.toLowerCase()
    );

    if (produtoEncontrado) {
        const templatePath = path.join(__dirname, 'dadosproduto.html');
        const templateData = fs.readFileSync(templatePath, 'utf-8');

        const html = templateData
            .replace('{{nome}}', produtoEncontrado.nome)
            .replace('{{quantidade}}', produtoEncontrado.quantidade)
            .replace('{{preco}}', produtoEncontrado.preço || 'Sem preço')
            .replace('{{url_foto}}', produtoEncontrado.url_foto);

        res.send(html);
    } else {
        res.send(mensagemHtml('Erro!', 'Produto não encontrado.', 'danger', '/buscar'));
    }
});

app.get('/buscar/produto-quantidade', (req, res) => {
    const quantidade = parseInt(req.query.quantidade);
    if (isNaN(quantidade)) {
        return res.send(mensagemHtml('Erro!', 'Quantidade inválida.', 'danger', '/buscar'));
    }

    const produtos = lerProdutos();
    const encontrados = produtos.filter(prod => parseInt(prod.quantidade) === quantidade);

    if (encontrados.length > 0) {
        const cardsHtml = encontrados.map(prod => criarCard(prod)).join('');
        const templatePath = path.join(__dirname, 'listarprodutos.html');
        let pageHtml = fs.readFileSync(templatePath, 'utf-8');
        pageHtml = pageHtml.replace('{{cardsHtml}}', cardsHtml);
        res.send(pageHtml);
    } else {
        res.send(mensagemHtml('Aviso', `Nenhum produto encontrado com quantidade ${quantidade}.`, 'warning', '/buscar'));
    }
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});
