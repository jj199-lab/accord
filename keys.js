function keyChip(value){
 const chip=document.createElement("span"), short=document.createElement("code"),
 full=document.createElement("code"), copy=document.createElement("button");
 chip.className="keyChip";
 short.textContent=value.slice(0,4)+"…"+value.slice(-4);
 full.textContent=value;
 full.className="fullKey";
 copy.type="button";
 copy.textContent="Copy";
 copy.setAttribute("aria-label","Copy full address "+short.textContent);
 copy.onclick=async()=>{
   try{
     await navigator.clipboard.writeText(value);
     copy.textContent="Copied";
     setTimeout(()=>copy.textContent="Copy",1800);
   }catch{
     full.style.display="inline";
     copy.textContent="Select";
     const selection=getSelection(),range=document.createRange();
     range.selectNodeContents(full);selection.removeAllRanges();selection.addRange(range);
   }
 };
 chip.append(short,copy,full);
 return chip;
}
for(const root of document.querySelectorAll("#receipt, [data-key-display]")){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const texts=[];
 while(walker.nextNode())texts.push(walker.currentNode);
 for(const node of texts){
   const parts=node.data.split(/\b([GC][A-Z2-7]{55})\b/);
   if(parts.length>1)node.replaceWith(...parts.map((v,i)=>i%2?keyChip(v):v));
 }
}
