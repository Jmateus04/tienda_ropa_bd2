// Prueba de permisos por rol: monta las rutas reales con una base simulada y verifica
// quién recibe 401 (sin sesión), 403 (sin permiso) o pasa. Uso: npm run test:permisos (desde app/)
const path=require('path');const APP=path.join(__dirname,'..','app');
const dbPath=path.join(APP,'src','db.js');
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{
  consultar:async()=>[{total:0,n:0,categoria:'x',marca:'y'}],llamar:async()=>({p_codigo:0}),llamarAdmin:async()=>({p_codigo:0}),
  mongo:async()=>[],bucket:null}};
const express=require(path.join(APP,'node_modules','express'));
const app=express();app.use(express.json());
app.use((req,res,next)=>{const r=req.headers['x-rol'];req.session=r?{usuario:{rol:r,id:1,id_sucursal:1,username:'t'}}:{};next();});
for(const r of['catalogo','clientes','pedidos','inventario','admin','reportes'])app.use('/api',require(path.join(APP,'src','routes',r)));
app.use('/api',(req,res)=>res.status(404).end());app.use((e,req,res,n)=>res.status(500).end());
const casos=[['/api/reportes/top-productos',{ADMIN:1,ANALISTA:1,VENDEDOR:0}],['/api/clientes',{ADMIN:1,ANALISTA:0,VENDEDOR:1}],
 ['/api/pedidos',{ADMIN:1,ANALISTA:0,VENDEDOR:1}],['/api/admin/promociones',{ADMIN:1,ANALISTA:0,VENDEDOR:0}],
 ['/api/inventario/bajo',{ADMIN:1,ANALISTA:1,VENDEDOR:1}],['/api/catalogo',{ADMIN:1,ANALISTA:1,VENDEDOR:1}]];
const srv=app.listen(4568,async()=>{let fallos=0;
 for(const[u,exp]of casos){for(const rol of['ADMIN','ANALISTA','VENDEDOR',null]){
  const s=(await fetch('http://127.0.0.1:4568'+u,{headers:rol?{'x-rol':rol}:{}})).status;
  const ok=rol===null? s===401 : (exp[rol]? (s!==401&&s!==403) : s===403);
  if(!ok)fallos++;console.log((ok?'OK  ':'FALLA'),(rol||'sin sesion').padEnd(10),u.padEnd(30),s);}}
 console.log('fallos:',fallos);srv.close();process.exitCode=fallos?1:0;});
