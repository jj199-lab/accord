const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
const digest = async bytes => hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)));

export async function fingerprint(files) {
  if (!files.length || files.length>8) throw Error("Choose 1–8 photos or PDFs.");
  const hashes=[];
  for(const file of files) {
    if(!file.size || file.size>10*1024*1024) throw Error("Each file must be nonempty and at most 10 MiB.");
    hashes.push(await digest(await file.arrayBuffer()));
  }
  if(new Set(hashes).size!==hashes.length) throw Error("Remove duplicate files.");
  return hashes.length===1 ? hashes[0] :
    digest(new TextEncoder().encode("ACCORD/1\n"+hashes.sort().join("\n")));
}

export async function verifyEvidence(S,order,step,id,root) {
  if(!/^[a-f0-9]{64}$/.test(id)) throw Error("Paste the full transaction hash.");
  const r=await fetch("https://horizon-testnet.stellar.org/transactions/"+id,{signal:AbortSignal.timeout(15000)});
  if(!r.ok) throw Error("Transaction unavailable on Stellar Testnet.");
  const record=await r.json();
  const tx=S.TransactionBuilder.fromXDR(record.envelope_xdr,S.Networks.TESTNET);
  const op=tx.operations[0];
  if(!record.successful || hex(tx.hash())!==id || tx.operations.length!==1 ||
     op?.type!=="manageData" || op.source || tx.source!==order.accounts[step==="inspect"?0:1] ||
     op.name!=="AC:"+order.contract || !op.value)
    throw Error("Wrong order, signer or action.");
  if(hex(op.value)!==root) throw Error("Files differ from the signed evidence.");
}
