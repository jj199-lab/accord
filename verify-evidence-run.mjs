import * as S from "@stellar/stellar-sdk";
import {verifyEvidence} from "./evidence.mjs";
import order from "./evidence-run.json" with {type:"json"};
for(const [step,byte] of [["inspect","ab"],["confirm","cd"]]){
  const id=order.logs.find(l=>l.startsWith("evidence-"+step+" ")).split(" ")[1];
  await verifyEvidence(S,order,step,id,byte.repeat(32));
  console.log("Verified",step,id);
}
