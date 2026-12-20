import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dir='dist/'
mkdirSync(dir,{recursive:true})
const vendor={
 "qr.js":"qrcode-generator/dist/qrcode.js",
 'sdk.js':'@stellar/stellar-sdk/dist/stellar-sdk.min.js',
 'pdf.js':'pdf-lib/dist/pdf-lib.min.js',
 'varial.js':'@stellar/varial-sdk/build/index.min.js'
}
for(const [name,path] of Object.entries(vendor))copyFileSync('node_modules/'+path,dir+name)
for(const name of ['accord.wasm','setup.html','setup.js','keys.js','style.css','studio.css','preview.png','evidence.json','rounding-evidence.json'])copyFileSync(name,dir+name)
const read=name=>readFileSync(name,'utf8')
const emit=(name,str)=>writeFileSync(dir+name.replace('.mjs','.js'),str.replaceAll('.mjs','.js'))
for(const name of ['index.html','model.mjs','evidence.mjs','report.mjs','wallet.mjs','app.mjs'])emit(name,read(name).replace('/wallet.js','/varial.js').replace('<html lang="en">','<html lang="en" data-hosted="true">'))
const hash=createHash('sha256').update(readFileSync('accord.wasm')).digest('hex')
const recovery=read('recover.mjs')
const pure=recovery.slice(recovery.indexOf('function cents')).replace('Buffer.from(inst.executable.wasmHash.value).toString("hex")','Array.from(inst.executable.wasmHash.value,b=>b.toString(16).padStart(2,"0")).join("")')
if(pure.includes('Buffer.from')||!pure.includes('export async function recover'))throw Error('Check browser ledger adapter.')
emit('recover.mjs',`import {today,iso,calc,identify} from './model.mjs'
const {rpc,Asset,Networks,Contract,scValToNative}=globalThis.StellarSdk
const server=new rpc.Server('https://soroban-testnet.stellar.org')
const digest='${hash}'
${pure}`)
