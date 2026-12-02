# PwoTube

Projeto acadêmico de replicação de aplicações web, inspirado no YouTube. Não é um produto oficial do YouTube.

**Aluno:** Otávio Fontoura. Demais integrantes, se houver, devem ser identificados antes da apresentação.

## Instalação no Windows (VS Code e MySQL Workbench)

Pré-requisitos: Node.js 22 ou superior, npm, MySQL Server 8 e MySQL Workbench. A instalação das dependências e a reprodução de vídeos incorporados precisam de internet.

1. Clone o repositório ou baixe o ZIP pelo GitHub. Abra a pasta que contém o package.json no VS Code.
2. No MySQL Workbench, conecte-se ao servidor local. Abra database/schema.sql (File > Open SQL Script) e execute todo o script com o botão de raio. Ele cria o banco pwotube e seis tabelas. O script não apaga dados existentes.
3. No terminal PowerShell do VS Code, execute:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

   No CMD, utilize `copy .env.example .env` em vez de Copy-Item.

4. Abra o arquivo .env criado. Em DB_PASSWORD, informe a senha do seu MySQL (não a senha do PwoTube). Se necessário, altere DB_USER, DB_HOST ou DB_PORT. Não compartilhe esse arquivo.
5. Execute `npm start`. Abra http://localhost:3000 no navegador. Se a porta estiver ocupada, altere PORT=3001 no .env, reinicie e abra http://localhost:3001.
6. Crie uma conta no site, faça login e clique em **Criar**. Informe título, link de um vídeo público do YouTube com incorporação autorizada, categoria e descrição. O vídeo passará a aparecer no catálogo.
7. Crie outra conta fictícia para demonstrar curtidas, comentários e inscrições. Use apenas dados de teste.

Não abra o HTML diretamente nem utilize Live Server: o Express serve a interface e a API na mesma porta. Para encerrar, pressione Ctrl+C no terminal. Para iniciar novamente, basta npm start.

### Problemas comuns
- node/npm não reconhecido: instale Node.js e reabra o VS Code.
- ENOENT package.json: abra a pasta correta no VS Code.
- Access denied / erro interno: confira usuário e senha no .env.
- Unknown database: execute database/schema.sql no Workbench.
- ECONNREFUSED: inicie o MySQL Server e confira a porta 3306.
- EADDRINUSE: altere a porta do PwoTube no .env.
- Para conferir a conexão com o banco, abra http://localhost:3000/api/health. O resultado esperado é {"ok":true}. Se houver erro interno, verifique a mensagem detalhada no terminal. Confirme que o arquivo editado é .env (não .env.example) e reinicie o servidor.
- Se um vídeo não reproduzir, use outro vídeo que permita incorporação. O link externo também fica disponível na tela de reprodução.

## Escopo e aplicação original

O YouTube é uma plataforma de catálogo e reprodução de vídeos, com canais, pesquisa e interações. O PwoTube reproduz esses fluxos em escala acadêmica: catálogo, filtros, cadastro, login, edição de perfil, canais, publicação/edição/exclusão de registros de vídeo, comentários, curtidas e inscrições. Não reproduz anúncios, recomendações algorítmicas, streaming ao vivo ou upload de arquivos. A reprodução utiliza o player incorporado do YouTube; o banco e as interações do PwoTube são independentes. Não é necessária uma chave da API do YouTube. O catálogo começa vazio.

## Tecnologias e arquitetura

HTML5, CSS3 responsivo, JavaScript, Node.js, Express 5, MySQL 8, JSON, Git e GitHub. A biblioteca mysql2 faz a conexão. O Node carrega variáveis de ambiente nativamente. O navegador usa fetch para enviar solicitações à API REST. O Express valida a entrada, verifica a sessão quando necessário, executa consultas parametrizadas e retorna JSON. O navegador renderiza os dados sem recarregar a página inteira.

```text
pwotube/
├── public/
│   ├── index.html       # estrutura da interface
│   ├── style.css        # tema escuro e responsividade
│   └── app.js           # navegação, formulários e chamadas à API
├── database/schema.sql  # modelo relacional
├── tests/smoke.js       # roteiro automatizado de integração
├── server.js            # servidor, rotas, autenticação e consultas
├── .env.example         # configuração de exemplo
├── .gitignore
├── package.json
├── PLANEJAMENTO.md
└── README.md
```

## Banco de dados

| Tabela | Finalidade | Chaves |
|---|---|---|
| users | Conta, nome do canal, descrição, senha protegida | PK id; email único |
| sessions | Sessões autenticadas, com expiração | PK token_hash; FK user_id |
| videos | Metadados, categoria e ID externo do vídeo | PK id; FK user_id |
| comments | Comentários | PK id; FK video_id e user_id |
| likes | Curtidas | PK composta video_id + user_id |
| subscriptions | Inscrições em canais | PK composta channel_id + user_id |

Relacionamentos: um usuário possui muitos vídeos, sessões e comentários; um vídeo possui muitos comentários. Curtidas e inscrições são relações muitos-para-muitos. Inscrições relacionam dois usuários. As chaves estrangeiras mantêm a integridade; excluir um vídeo exclui suas curtidas e comentários associados.

## Regras de negócio e segurança

- Cadastro exige e-mail único e senha de pelo menos 8 caracteres. Senhas são armazenadas com salt e scrypt.
- Login gera token aleatório; somente seu hash fica no banco. A sessão expira em sete dias e pode ser revogada ao sair. O navegador guarda o token em sessionStorage e envia o cabeçalho Authorization: Bearer.
- Visitantes podem pesquisar e visualizar. Publicar, editar o perfil e interagir exige autenticação. Apenas o autor edita ou exclui seus vídeos e comentários.
- Não há curtidas ou inscrições duplicadas; não é permitido inscrever-se no próprio canal.
- Consultas usam parâmetros; a interface escapa texto fornecido pelos usuários; erros são retornados em JSON; login tem limite de tentativas por IP em memória.
- Projeto destinado a ambiente local. Para uso público, seria necessário HTTPS, auditoria de segurança e medidas adicionais de proteção de dados.

## API REST

Base: /api. Rotas protegidas requerem Authorization: Bearer <token>.

| Método | Rota | Login | Corpo/consulta |
|---|---|---|---|
| GET | /health | Não | Verifica MySQL |
| POST | /register | Não | name, email, password |
| POST | /login | Não | email, password |
| POST | /logout | Sim | — |
| GET | /me | Sim | — |
| PUT | /me | Sim | name, bio |
| GET | /videos | Não | q, category, channel (opcionais) |
| GET | /videos/:id | Não | — |
| POST | /videos | Sim | title, description, youtube_id, category |
| PUT | /videos/:id | Sim | mesmos campos; apenas autor |
| DELETE | /videos/:id | Sim | apenas autor |
| GET | /videos/:id/comments | Não | — |
| POST | /videos/:id/comments | Sim | body |
| PUT | /comments/:id | Sim | body; apenas autor |
| DELETE | /comments/:id | Sim | apenas autor |
| GET | /videos/:id/interaction | Sim | estado de curtida e inscrição |
| PUT / DELETE | /videos/:id/like | Sim | curtir / descurtir |
| GET | /channels/:id | Não | perfil público do canal |
| PUT / DELETE | /channels/:id/subscription | Sim | inscrever / cancelar |
| GET | /feed | Sim | catálogo dos canais inscritos |

Respostas: 200 sucesso, 201 criação, 400 dados inválidos, 401 não autenticado, 403 sem autorização, 404 inexistente, 409 duplicidade, 429 limite de tentativas, 500 erro interno.

## Testes

`npm run check` verifica a sintaxe JavaScript. Com servidor e banco funcionando, abra outro terminal e execute `npm test` (porta padrão 3000; para outra porta use `$env:BASE_URL="http://localhost:3001"`). O teste cria duas contas fictícias e um vídeo, verifica acesso, comentários, curtidas, inscrições e exclusão do vídeo. As contas de teste permanecem no banco. O teste não verifica a disponibilidade externa de reprodução.

**Estado da validação:** interface e servidor foram iniciados localmente; a integração com o MySQL na máquina do aluno ainda precisa ser validada. Não há confirmação de aprovação do teste completo.

## GitHub

Repositório: https://github.com/otaviofontoura7-ctrl/pwo-tube-

Não publique .env nem node_modules. Cada integrante deve contribuir com alterações e commits próprios, compreender a implementação e registrar as contribuições reais.
