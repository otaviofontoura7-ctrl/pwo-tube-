# Planejamento e apresentação — PwoTube

## Objetivo
Reproduzir os principais fluxos de uso do YouTube em uma aplicação web acadêmica, com integração real entre interface, servidor e banco de dados.

## Requisitos funcionais
RF01 cadastro e login; RF02 gerenciamento de perfil; RF03 catálogo e pesquisa por título/categoria; RF04 CRUD de vídeos; RF05 reprodução incorporada; RF06 CRUD de comentários; RF07 curtir/descurtir; RF08 inscrever-se/cancelar inscrição; RF09 feed de inscrições; RF10 visualização de canais.

## Requisitos não funcionais
RNF01 interface responsiva; RNF02 banco relacional MySQL; RNF03 API REST JSON; RNF04 validação e tratamento de erros; RNF05 autenticação e autorização; RNF06 código versionado e documentação de instalação; RNF07 armazenamento protegido de senhas e uso de dados fictícios.

## Organização sugerida (preencher responsáveis reais)
- Front-end: interface, responsividade, navegação e formulários.
- Back-end: rotas REST, autenticação, validação e permissões.
- Banco de dados: modelagem, SQL, relacionamentos e integridade.
- Testes e documentação: cenários, README, GitHub e apresentação.

Cada integrante deve revisar todo o fluxo. Ajustar a divisão ao número de integrantes, registrar responsáveis e realizar commits próprios.

## Demonstração
1. Mostrar o YouTube como referência e explicar o escopo.
2. Criar conta A, entrar, editar perfil, cadastrar um vídeo e editar seu título.
3. Sair, criar conta B, pesquisar o vídeo, reproduzir, curtir, comentar, editar comentário e inscrever-se.
4. Mostrar o feed de inscrições e explicar por que B não pode editar o vídeo de A.
5. Retornar à conta A, excluir o vídeo e mostrar a remoção do catálogo.
6. Mostrar tabelas no Workbench, explicar as chaves e a API REST.
7. Apresentar o GitHub, dificuldades efetivamente encontradas e contribuições reais.

## Como explicar o código
- index.html: estrutura da página e navegação; style.css: layout responsivo; app.js: manipulação do DOM, fetch, escape de texto e rotas visuais.
- server.js: rotas HTTP, middleware de autenticação, funções de validação, consultas parametrizadas e tratamento central de erros.
- schema.sql: tabelas, relacionamentos, unicidade e exclusão em cascata.
- Um cadastro vira POST /api/register: validação, hash da senha, INSERT e resposta 201.
- Uma edição de vídeo vira PUT /api/videos/:id: sessão válida, verificação de autoria, UPDATE e resposta JSON.

## Registro de evolução (a completar durante o trabalho)
Registre data, integrante, tarefa, commit, resultado do teste e dificuldade encontrada. Não apresente este planejamento como histórico de contribuições já realizadas.
