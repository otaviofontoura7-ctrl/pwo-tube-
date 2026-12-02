const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:3000';
async function call(route, method='GET', body, token, status=200) {
  const response = await fetch(base+'/api'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data = await response.json();
  assert.equal(response.status,status,`${method} ${route}: ${JSON.stringify(data)}`);
  return data;
}
async function run(){
  await call('/health');
  const suffix=Date.now();
  async function account(label){const credentials={email:`teste-${label}-${suffix}@example.com`,password:'Teste123456'};await call('/register','POST',{name:'Canal '+label,...credentials},undefined,201);return call('/login','POST',credentials)}
  const a=await account('A'),b=await account('B');
  await call('/me','PUT',{name:'Canal A editado',bio:'Perfil de teste'},a.token);
  const video={title:'Vídeo de teste '+suffix,description:'Teste',youtube_id:'jNQXAC9IVRw',category:'Educação'};
  await call('/videos','POST',video,undefined,401);
  const {id}=await call('/videos','POST',video,a.token,201);
  try {
    await call('/videos/'+id,'PUT',{...video,title:'Editado '+suffix},a.token);
    await call('/videos/'+id,'PUT',video,b.token,403);
    const list=await call('/videos?q='+suffix);assert.ok(list.some(v=>v.id===id));
    await call('/videos/'+id+'/like','PUT',undefined,b.token);
    await call('/videos/'+id+'/like','PUT',undefined,b.token);
    assert.equal(Number((await call('/videos/'+id)).likes),1);
    await call('/channels/'+a.user.id+'/subscription','PUT',undefined,b.token);
    assert.ok((await call('/feed','GET',undefined,b.token)).some(v=>v.id===id));
    const c=await call('/videos/'+id+'/comments','POST',{body:'Olá!'},b.token,201);
    await call('/comments/'+c.id,'PUT',{body:'Editado'},b.token);
    await call('/comments/'+c.id,'DELETE',undefined,a.token,403);
    await call('/comments/'+c.id,'DELETE',undefined,b.token);
    await call('/videos/'+id+'/like','DELETE',undefined,b.token);
    await call('/channels/'+a.user.id+'/subscription','DELETE',undefined,b.token);
  } finally { await call('/videos/'+id,'DELETE',undefined,a.token); }
  await call('/videos/'+id,'GET',undefined,undefined,404);
  await call('/logout','POST',undefined,a.token);
  await call('/me','GET',undefined,a.token,401);
  await call('/logout','POST',undefined,b.token);
  console.log('Teste de integração concluído com sucesso.');
}
run().catch(err=>{console.error(err);process.exitCode=1});
