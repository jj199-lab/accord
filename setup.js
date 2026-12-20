import {connect} from "./wallet.js";
const S=window.StellarSdk, networkPassphrase=S.Networks.TESTNET;
const issuer="GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const check=document.querySelector("#check"), sign=document.querySelector("#sign"), status=document.querySelector("#status");
let selected;
const show=text=>{
  status.textContent=text;
  if(typeof keyChip==="function" && status.replaceChildren)
    status.replaceChildren(...text.split(/\b(G[A-Z2-7]{55})\b/).map((v,i)=>i%2?keyChip(v):v));
};
async function account(k){
  const res=await fetch("https://horizon-testnet.stellar.org/accounts/"+k,{cache:"no-store",signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error("Could not read the account. Check its test XLM funding and retry.");
  const a=await res.json();
  if(a.account_id!==k)throw Error("Account mismatch. Reconnect.");
  return a;
}
function exists(a){
  const line=a.balances.find(b=>b.asset_code==="USDC" && b.asset_issuer===issuer);
  if(!line)return false;
  show(a.account_id+" · "+(line.is_authorized?"Test USDC enabled. Balance "+line.balance+" USDC.":"Existing trustline lacks issuer authorization.")+" No change needed here.");
  return true;
}
async function run(approve){
  sign.hidden=true;
  check.disabled=true;
  show("Checking Varial and Stellar Testnet…");
  try{
    const k=await connect();
    if(!S.StrKey.isValidEd25519PublicKey(k))throw Error("Invalid public address.");
    if(approve && k!==selected)throw Error("Account changed. Check the new account before signing.");
    const a=await account(k);
    if(exists(a))return;
    if(!approve){
      selected=k;
      show("No USDC trustline on "+k+". Confirm this is the buyer or supplier before signing.");
      sign.hidden=false;
      return;
    }
    const tx=new S.TransactionBuilder(new S.Account(k,a.sequence),{fee:"100",networkPassphrase})
      .addOperation(S.Operation.changeTrust({asset:new S.Asset("USDC",issuer),limit:"100"}))
      .setTimeout(180).build();
    show("Review the single Change Trust operation in Varial for "+k);
    const {signedTxXdr}=await window.freighterApi.signTransaction(tx.toXDR(),{networkPassphrase,address:k});
    if(!signedTxXdr)throw Error("Signing cancelled. Check the account to retry.");
    const signed=S.TransactionBuilder.fromXDR(signedTxXdr,networkPassphrase);
    const digest=signed.hash();
    if(!signed.signatures.length || !tx.hash().every((v,i)=>v===digest[i]))throw Error("Unexpected wallet response. Nothing submitted.");
    show("Submitting to Stellar Testnet…");
    const res=await fetch("https://horizon-testnet.stellar.org/transactions",{method:"POST",body:new URLSearchParams({tx:signedTxXdr}),signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error("Submission unconfirmed. Check the account before retrying.");
    const result=await res.json();
    if(result.successful!==true)throw Error("Check the account again to verify the result.");
    show("Test USDC trustline created for "+k+" · Transaction "+result.hash+". Switch accounts in Varial and check again.");
  }catch(e){show(e.message+" Check your account before retrying.");}
  finally{check.disabled=false;}
}
check.onclick=()=>run(false);
sign.onclick=()=>run(true);
