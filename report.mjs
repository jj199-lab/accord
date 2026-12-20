import { reconcile, calc, iso, unit } from "./model.mjs";
const fmt = (v) =>
  (v / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export async function download(order) {
  if (order.stage !== 5) throw Error("Only closed orders have a final report.");
  const s = calc(order, order.inspected);
  const [paid, refund] = reconcile(order, s);
  if (!window.PDFLib)
    await new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = "/pdf.js";
      el.onload = resolve;
      el.onerror = () => reject(Error("PDF library unavailable."));
      document.head.append(el);
    });
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.04, 0.14, 0.21),
    mint = rgb(0.52, 0.94, 0.79),
    green = rgb(0.02, 0.41, 0.32),
    grey = rgb(0.3, 0.4, 0.46),
    pale = rgb(0.93, 0.97, 0.96),
    white = rgb(1, 1, 1);
  const ref = order.ref.replace(/[^ -~]/g, "?");
  const stamp =
    new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const local = order.mode === "local";
  const count = Math.ceil(order.rows.length / 10);
  doc.setTitle("ACCORD | " + ref + " | Settlement");
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([595, 842]);
    function box(x, y, w, h, color) {
      page.drawRectangle({ x, y: 842 - y - h, width: w, height: h, color });
    }
    function text(
      v,
      x,
      y,
      size = 10,
      font = regular,
      color = navy,
      right = false,
      width = 510,
    ) {
      v = String(v);
      size = Math.min(size, width / font.widthOfTextAtSize(v, 1));
      page.drawText(v, {
        x: right ? x - font.widthOfTextAtSize(v, size) : x,
        y: 842 - y,
        size,
        font,
        color,
      });
    }
    box(0, 0, 595, 108, navy);
    text("A C C O R D", 36, 32, 12, bold, mint);
    text(
      local ? "LOCAL SIMULATION" : "STELLAR TESTNET  /  SNAPSHOT",
      559,
      32,
      10,
      bold,
      mint,
      true,
    );
    text("Settlement report", 36, 80, 26, bold, white);
    text(ref, 559, 78, 14, bold, white, true, 245);
    text(
      "Closed   /   " +
        (order.escalated ? "Full escalation" : "Lot settlement"),
      36,
      137,
      11,
      bold,
    );
    text(stamp, 559, 137, 9, regular, grey, true);
    box(36, 157, 523, 78, pale);
    ["Order total", "Supplier payment", "Buyer refund"].forEach((k, j) => {
      text(k + "  /  "+unit(order), 49 + j * 174, 181, 9, bold, green);
      text(
        fmt([s.total, paid, refund][j]),
        49 + j * 174,
        214,
        19,
        bold,
        navy,
        false,
        151,
      );
    });
    const held = order.escalated ? s.total : s.held;
    text("Payment reconciliation", 36, 268, 14, bold);
    const lines = [
      ["Supplier before resolution", paid - order.award],
      ["Buyer before resolution", refund - held + order.award],
      ["Of which shelf-life discount", order.escalated ? 0 : s.discount],
      ["Amount held for resolution", held],
      ["Hold awarded to supplier", order.award],
      ["Hold returned to buyer", held - order.award],
    ];
    lines.forEach(([k, v], j) => {
      text(
        k,
        36 + (j === 2 ? 12 : 0),
        292 + j * 18,
        10,
        regular,
        j === 2 ? green : grey,
      );
      text(fmt(v) + " "+unit(order), 559, 292 + j * 18, 10, bold, navy, true);
    });
    text("Inspection by lot", 36, 424, 14, bold);
    text(
      order.inspected
        ? "Inspection date  " + iso(order.inspected)
        : "No inspection recorded",
      559,
      424,
      9,
      regular,
      grey,
      true,
    );
    if (!order.inspected && order.escalated)
      text("The entire order was escalated before inspection.", 36, 467);
    else {
      const cols = [45, 244, 311, 373, 435, 489, 550];
      box(36, 441, 523, 23, navy);
      [
        "Lot ID",
        "Ordered",
        "Accepted",
        "Rejected",
        "Missing",
        "Dispute",
        "Rate",
      ].forEach((k, j) => text(k, cols[j], 456, 8, bold, white, j > 0));
      order.rows.slice(i * 10, i * 10 + 10).forEach((r, j) => {
        const idx = i * 10 + j,
          [a, rejected, d] = s.report[idx];
        if (j % 2 === 0) box(36, 464 + 20 * j, 523, 20, pale);
        [
          r.sku,
          r.q,
          a,
          rejected,
          r.q - r.received,
          d,
          s.rates[idx] + "%",
        ].forEach((v, k) =>
          text(v, cols[k], 478 + j * 20, 9, regular, navy, k > 0, k ? 50 : 150),
        );
      });
      text(
        "Disputed units are included in rejected units. Rates apply to accepted units only.",
        36,
        682,
        9,
        regular,
        grey,
      );
    }
    text("Record source", 36, 714, 11, bold);
    text(
      local
        ? "Local review only. No payment is evidenced by this report."
        : "Testnet ledger " + order.ledger + "  /  " + order.contract,
      36,
      735,
      9,
      regular,
      green,
    );
    text(
      "Synthetic procurement example. Test "+unit(order)+" has no monetary value.",
      36,
      761,
      9,
      regular,
      grey,
    );
    box(36, 787, 523, 1, pale);
    text("ACCORD   /   1.1.0", 36, 807, 9, bold, navy);
    text(i + 1 + " / " + count, 559, 807, 9, bold, navy, true);
  }
  if(order.roots?.inspect || order.roots?.confirm){
    const page=doc.addPage([595,842]);
    const line=(value,y,size=10,font=regular)=>page.drawText(value,{x:36,y,size,font,color:navy});
    line("Inspection evidence",780,21,bold);
    line(local?"Local simulation":order.contract,745);
    for(const [step,label,y] of [["inspect","Buyer inspection",680],["confirm","Supplier response",520]]){
      line(label,y,14,bold);
      line("SHA-256",y-24);
      line(order.roots[step] || "No saved fingerprint",y-42);
      line("Stellar transaction",y-68);
      line(order.receipts?.[step] || "No saved receipt",y-86);
    }
    line("Verify the original files against the signed transaction in ACCORD.",345);
    line("A matching fingerprint cannot establish the condition of the goods.",325);
    line("Evidence is separate from the settlement. It does not change the award.",305);
  }
  const url = URL.createObjectURL(
    new Blob([await doc.save()], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.download = "ACCORD-" + ref.replace(/[^a-z0-9_-]/gi, "_") + ".pdf";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
