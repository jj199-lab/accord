// Exercise the app's signing code with disposable keys, without a browser extension.
import * as S from '@stellar/stellar-sdk'
import {signStep} from './wallet.mjs'
import {recover} from './recover.mjs'
import {sample,calc,today,iso} from './model.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const keys=[S.Keypair.random(),S.Keypair.random(),S.Keypair.random()]
const o={...sample(),stage:0,accounts:keys.map(k=>k.publicKey()),tiers:[120,180,65,85],award:30}
o.rows=[{sku:'Lot06',q:10,p:100,received:9,damage:1,dispute:1,expires:iso(today()+100)}]
const s=calc(o)
const logs=[]
for(const addr of o.accounts){
 const r=await fetch('https://friendbot.stellar.org/?addr='+addr)
 assert.ok(r.ok,'Friendbot '+r.status)
}
await new Promise(r=>setTimeout(r,5000))
const webFetch=globalThis.fetch
globalThis.fetch=(url,...rest)=>url==='/accord.wasm'?Promise.resolve(new Response(readFileSync('accord.wasm'))):webFetch(url,...rest)
globalThis.StellarSdk=S
globalThis.window=globalThis
for(const i of [0,1,0,1,2]){
 const k=keys[i]
 globalThis.freighterApi={
 isConnected:async()=>({isConnected:true}),requestAccess:async()=>({address:k.publicKey()}),
 getNetwork:async()=>({networkPassphrase:S.Networks.TESTNET}),
 signTransaction:async(x,{address,networkPassphrase})=>{
 assert.equal(address,k.publicKey());assert.equal(networkPassphrase,S.Networks.TESTNET)
 const tx=S.TransactionBuilder.fromXDR(x,networkPassphrase)
 tx.sign(k);return {signedTxXdr:tx.toXDR()}
 }}
 await signStep(o,s,l=>{console.log(l);logs.push(l)},()=>{})
 if(o.stage===1)console.log(o.contract)
}
const live=await recover(o.contract)
assert.deepEqual(live.accounts,o.accounts)
assert.deepEqual(live.balances,[550,450,0])
console.log('Final ledger verified',live.ledger,live.balances)
writeFileSync('signing-proof.json',JSON.stringify({adapter:'disposable in-process signer, real testnet RPC',contract:o.contract,ledger:live.ledger,accounts:o.accounts,logs,balances:live.balances,units:'hundredths of test XLM'},null,2))
