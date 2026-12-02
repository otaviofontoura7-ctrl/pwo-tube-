// Dependências e configuração da aplicação.
const express = require('express');
const mysql = require('mysql2/promise');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const path = require('node:path');
const scrypt = promisify(crypto.scrypt);
const app = express();
const pool = mysql.createPool({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME||'pwotube',connectionLimit:10});
app.disable('x-powered-by');
app.use(express.json({limit:'32kb'}));
app.use((req,res,next)=>{res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','strict-origin-when-cross-origin');next()});
// Utilitários: consultas parametrizadas, validação e autenticação.
const query = async (sql,params=[]) => (await pool.execute(sql,params))[0];
const fail = (status,message) => {throw Object.assign(new Error(message),{status})};
const str = (value,min,max) => {if(typeof value!=='string'||value.trim().length<min||value.trim().length>max) fail(400,`Informe um texto de ${min} a ${max} caracteres.`);return value.trim()};
const id = value => {const n=Number(value);if(!Number.isSafeInteger(n)||n<1||n>2147483647) fail(400,'ID inválido.');return n};
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const passwordHash = async password => {const salt=crypto.randomBytes(16).toString('hex');return `${salt}:${(await scrypt(password,salt,64)).toString('hex')}`};
const verify = async (password,saved) => {const [salt,key]=saved.split(':');return crypto.timingSafeEqual(Buffer.from(key,'hex'),await scrypt(password,salt,64))};
const auth = async (req,res,next) => {const token=req.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!token) fail(401,'Faça login.');const [user]=await query('SELECT u.id,u.name,u.email,u.bio FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>NOW()',[hash(token)]);if(!user) fail(401,'Sessão inválida ou expirada.');req.user=user;req.token=token;next()};
const exists = async (table, n) => {const rows=await query(`SELECT id FROM ${table} WHERE id=?`,[n]);if(!rows.length) fail(404,'Registro não encontrado.')};
const owned = async (table,n,user) => {const [row]=await query(`SELECT user_id FROM ${table} WHERE id=?`,[n]);if(!row) fail(404,'Registro não encontrado.');if(row.user_id!==user) fail(403,'Você não pode alterar este registro.')};
const videoFields = body => {const title=str(body.title,1,150), description=str(body.description??'',0,3000), category=str(body.category,1,40);const raw=str(body.youtube_id,1,200);let youtube_id=raw;try{const u=new URL(raw);if(['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)){youtube_id=u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed)\/([^/]+)$/)?.[1]||''}else if(u.hostname==='youtu.be'){youtube_id=u.pathname.slice(1).split('/')[0]}else fail(400,'Use um endereço do YouTube.')}catch(e){if(e.status)throw e;}if(!/^[A-Za-z0-9_-]{11}$/.test(youtube_id)) fail(400,'Informe um link ou ID válido do YouTube.');return [title,description,youtube_id,category]};
// Autenticação e gerenciamento de perfil.
app.get('/api/health',async(req,res)=>{await query('SELECT 1');res.json({ok:true})});
app.post('/api/register',async(req,res)=>{const name=str(req.body.name,2,80),email=str(req.body.email,5,254).toLowerCase(),password=str(req.body.password,8,128);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'E-mail inválido.');const r=await query('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)',[name,email,await passwordHash(password)]);res.status(201).json({id:r.insertId})});
const attempts=new Map();
app.post('/api/login',async(req,res)=>{const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);const key=req.ip;const a=attempts.get(key)||{count:0,until:now+900000};if(a.count>=20)fail(429,'Muitas tentativas. Tente mais tarde.');a.count++;attempts.set(key,a);const email=str(req.body.email,1,254).toLowerCase(),password=str(req.body.password,1,128);const [u]=await query('SELECT * FROM users WHERE email=?',[email]);if(!u||!(await verify(password,u.password_hash)))fail(401,'Credenciais inválidas.');attempts.delete(key);const token=crypto.randomBytes(32).toString('hex');await query('DELETE FROM sessions WHERE expires_at<=NOW()');await query('INSERT INTO sessions VALUES(?,?,DATE_ADD(NOW(),INTERVAL 7 DAY))',[hash(token),u.id]);res.json({token,user:{id:u.id,name:u.name,email:u.email,bio:u.bio}})});
app.post('/api/logout',auth,async(req,res)=>{await query('DELETE FROM sessions WHERE token_hash=?',[hash(req.token)]);res.json({ok:true})});
app.get('/api/me',auth,(req,res)=>res.json(req.user));
app.put('/api/me',auth,async(req,res)=>{const name=str(req.body.name,2,80),bio=str(req.body.bio??'',0,500);await query('UPDATE users SET name=?,bio=? WHERE id=?',[name,bio,req.user.id]);res.json({...req.user,name,bio})});
// Catálogo e CRUD de vídeos.
const catalogSQL='SELECT v.*,u.name AS channel,(SELECT COUNT(*) FROM likes l WHERE l.video_id=v.id) AS likes FROM videos v JOIN users u ON u.id=v.user_id';
app.get('/api/videos',async(req,res)=>{const q=typeof req.query.q==='string'?req.query.q.slice(0,150):'';const c=typeof req.query.category==='string'?req.query.category.slice(0,40):'';const params=[`%${q}%`];let where=' WHERE v.title LIKE ?';if(c){where+=' AND v.category=?';params.push(c)}if(req.query.channel){where+=' AND v.user_id=?';params.push(id(req.query.channel))}res.json(await query(catalogSQL+where+' ORDER BY v.id DESC LIMIT 100',params))});
app.get('/api/feed',auth,async(req,res)=>res.json(await query(catalogSQL+' JOIN subscriptions s ON s.channel_id=v.user_id WHERE s.user_id=? ORDER BY v.id DESC LIMIT 100',[req.user.id])));
app.get('/api/videos/:id',async(req,res)=>{const [v]=await query(catalogSQL+' WHERE v.id=?',[id(req.params.id)]);if(!v)fail(404,'Vídeo não encontrado.');res.json(v)});
app.post('/api/videos',auth,async(req,res)=>{const r=await query('INSERT INTO videos(title,description,youtube_id,category,user_id) VALUES(?,?,?,?,?)',[...videoFields(req.body),req.user.id]);res.status(201).json({id:r.insertId})});
app.put('/api/videos/:id',auth,async(req,res)=>{const n=id(req.params.id);await owned('videos',n,req.user.id);await query('UPDATE videos SET title=?,description=?,youtube_id=?,category=? WHERE id=? AND user_id=?',[...videoFields(req.body),n,req.user.id]);res.json({ok:true})});
app.delete('/api/videos/:id',auth,async(req,res)=>{const n=id(req.params.id);await owned('videos',n,req.user.id);await query('DELETE FROM videos WHERE id=? AND user_id=?',[n,req.user.id]);res.json({ok:true})});
// CRUD de comentários.
app.get('/api/videos/:id/comments',async(req,res)=>res.json(await query('SELECT c.*,u.name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.video_id=? ORDER BY c.id DESC LIMIT 100',[id(req.params.id)])));
app.post('/api/videos/:id/comments',auth,async(req,res)=>{const n=id(req.params.id);await exists('videos',n);const r=await query('INSERT INTO comments(video_id,user_id,body) VALUES(?,?,?)',[n,req.user.id,str(req.body.body,1,500)]);res.status(201).json({id:r.insertId})});
app.put('/api/comments/:id',auth,async(req,res)=>{const n=id(req.params.id);await owned('comments',n,req.user.id);await query('UPDATE comments SET body=? WHERE id=? AND user_id=?',[str(req.body.body,1,500),n,req.user.id]);res.json({ok:true})});
app.delete('/api/comments/:id',auth,async(req,res)=>{const n=id(req.params.id);await owned('comments',n,req.user.id);await query('DELETE FROM comments WHERE id=? AND user_id=?',[n,req.user.id]);res.json({ok:true})});
// Curtidas, inscrições e canais.
app.get('/api/videos/:id/interaction',auth,async(req,res)=>{const n=id(req.params.id);const [v]=await query('SELECT user_id FROM videos WHERE id=?',[n]);if(!v)fail(404,'Vídeo não encontrado.');const likes=await query('SELECT 1 FROM likes WHERE video_id=? AND user_id=?',[n,req.user.id]);const subs=await query('SELECT 1 FROM subscriptions WHERE channel_id=? AND user_id=?',[v.user_id,req.user.id]);res.json({liked:!!likes.length,subscribed:!!subs.length})});
app.put('/api/videos/:id/like',auth,async(req,res)=>{const n=id(req.params.id);await exists('videos',n);await query('INSERT INTO likes VALUES(?,?) ON DUPLICATE KEY UPDATE user_id=user_id',[n,req.user.id]);res.json({ok:true})});
app.delete('/api/videos/:id/like',auth,async(req,res)=>{await query('DELETE FROM likes WHERE video_id=? AND user_id=?',[id(req.params.id),req.user.id]);res.json({ok:true})});
app.put('/api/channels/:id/subscription',auth,async(req,res)=>{const n=id(req.params.id);if(n===req.user.id)fail(400,'Não é possível inscrever-se no próprio canal.');await exists('users',n);await query('INSERT INTO subscriptions VALUES(?,?) ON DUPLICATE KEY UPDATE user_id=user_id',[n,req.user.id]);res.json({ok:true})});
app.delete('/api/channels/:id/subscription',auth,async(req,res)=>{await query('DELETE FROM subscriptions WHERE channel_id=? AND user_id=?',[id(req.params.id),req.user.id]);res.json({ok:true})});
app.get('/api/channels/:id',async(req,res)=>{const [u]=await query('SELECT id,name,bio,(SELECT COUNT(*) FROM subscriptions s WHERE s.channel_id=users.id) AS subscribers FROM users WHERE id=?',[id(req.params.id)]);if(!u)fail(404,'Canal não encontrado.');res.json(u)});
// Arquivos estáticos, tratamento de erros e inicialização.
app.use('/api',(req,res)=>res.status(404).json({error:'Rota não encontrada.'}));
app.use(express.static(path.join(__dirname,'public')));
app.use((err,req,res,next)=>{if(err.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Registro já existente.'});const status=err.status||500;if(status===500)console.error(err);res.status(status).json({error:status===500?'Erro interno do servidor. Verifique o banco de dados.':err.message})});
app.listen(Number(process.env.PORT||3000),()=>console.log(`PwoTube: http://localhost:${process.env.PORT||3000}`));
