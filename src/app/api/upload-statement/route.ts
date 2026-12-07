import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseCsv } from "@/lib/server/csv-parser";
import { GenericAdapter } from "@/lib/server/generic-adapter";
import { NormalizedTransaction } from "@/lib/server/csv-types";
import { AnalysisEngine } from "@/lib/server/analysis-engine";
import { parsePdfText } from "@/lib/server/pdf-parser";
import { rateLimit, rateLimitResponse } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function fingerprint(tx: NormalizedTransaction, accountId: string, userId: string) {
  const str = `${tx.date}-${tx.amount}-${tx.description}-${tx.type}-${accountId}-${userId}`;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(req: NextRequest) {
  try {
    const supabase = admin();

    // Auth: require a valid user JWT
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Rate limit: 20 uploads / hour / user
    const rl = rateLimit(`upload-statement:${user.id}`, 20, 60 * 60 * 1000);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterMs);
    }

    const formData = await req.formData();
    const accountId = formData.get("accountId") as string | null;
    const file = formData.get("file") as File | null;

    if (!accountId) return NextResponse.json({ error: "Account ID not provided" }, { status: 400 });
    if (!file) return NextResponse.json({ error: "File not provided" }, { status: 400 });

    const { data: account } = await supabase
      .from("bank_accounts")
      .select("id, user_id, currency")
      .eq("id", accountId)
      .single();

    if (!account || account.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const accountCurrency = account.currency || "NGN";

    const fileName = file.name || "statement.csv";
    const fileType = fileName.toLowerCase().endsWith(".pdf") ? "pdf" : "csv";
    const buffer = await file.arrayBuffer();

    // --- Parse (CSV only for now) ---
    let parsed: NormalizedTransaction[] = [];
    let parsingProfile: Record<string, unknown> = {};

    if (fileType === "csv") {
      const { headers, rows } = parseCsv(new TextDecoder().decode(buffer));
      if (!headers.length || !rows.length) {
        return NextResponse.json({ error: "No transactions found in CSV." }, { status: 422 });
      }
      const adapter = new GenericAdapter();
      const mapping = adapter.mapColumns(headers);
      if (!mapping.date || !mapping.description) {
        return NextResponse.json({ error: "Could not identify date/description columns." }, { status: 422 });
      }
      parsingProfile = { adapter: "generic", mapping };
      parsed = (await Promise.all(rows.map(r => adapter.parseRow(r, mapping))))
        .filter(tx => tx.amount > 0 && tx.description);
    } else {
      // PDF: extract text, then regex-parse transaction lines
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buffer });
      const pdfData = await parser.getText();
      await parser.destroy();
      let pdfText = pdfData.text || "";
      parsed = parsePdfText(pdfText);
      parsingProfile = { adapter: "pdf-generic" };

      // OCR fallback for scanned / image-only PDFs: pdf-parse returns almost
      // no text for these. OCR is SLOW (tesseract.js, seconds per page), so it
      // only runs when embedded text is clearly insufficient (< 200 chars).
      // Page count is capped inside ocrPdfToText to stay within function
      // timeout budgets.
      if (pdfText.trim().length < 200) {
        try {
          const { ocrPdfToText } = await import("@/lib/server/ocr");
          const ocrText = await ocrPdfToText(Buffer.from(buffer), 8);
          if (ocrText.trim().length >= 200) {
            pdfText = ocrText;
            parsed = parsePdfText(ocrText);
            parsingProfile = { adapter: "pdf-ocr" };
          }
        } catch {
          // OCR is best-effort; keep the (likely empty) pdf-parse result.
        }
      }

      // Bank-specific parsers: when the statement identifies a supported bank
      // and a bank parser extracts MORE transactions than the generic parser,
      // prefer it. Bank parsers are best-effort — the generic result is the
      // fallback in every failure mode.
      try {
        const { bankParsers } = await import("@/lib/parsing/banks");
        let bestBank: string | null = null;
        let bestTxs: NormalizedTransaction[] = [];
        for (const bankParser of bankParsers) {
          if (bankParser.compatibilityTest.test(pdfText)) {
            const txs = bankParser.parse(pdfText);
            if (txs.length > bestTxs.length) {
              bestTxs = txs;
              bestBank = bankParser.bankIdentifier;
            }
          }
        }
        if (bestBank && bestTxs.length > parsed.length) {
          parsed = bestTxs;
          parsingProfile = { adapter: `pdf-bank-${bestBank}` };
        }
      } catch {
        // Bank parsers are optional; generic result already in `parsed`.
      }
      if (!parsed.length) {
        return NextResponse.json(
          { error: "No transactions could be extracted from this PDF. Try a CSV export from your bank." },
          { status: 422 }
        );
      }
    }

    if (!parsed.length) {
      return NextResponse.json({ error: "No valid transactions extracted." }, { status: 422 });
    }

    // --- Persist raw file ---
    const uploadId = crypto.randomUUID();
    const storagePath = `${user.id}/${uploadId}/${fileName}`;
    const { error: storageError } = await supabase.storage
      .from("statements")
      .upload(storagePath, buffer, { contentType: file.type || "text/csv", upsert: false });

    const { data: upload, error: uploadError } = await supabase
      .from("uploads")
      .insert({
        id: uploadId,
        user_id: user.id,
        bank_account_id: accountId,
        filename: fileName,
        file_url: storageError ? null : storagePath,
        file_type: fileType,
        status: "processing",
        parsing_profile: parsingProfile,
      })
      .select()
      .single();

    if (uploadError) {
      return NextResponse.json({ error: "Failed to record upload" }, { status: 500 });
    }

    // --- Insert transactions (dedup by fingerprint) ---
    const rowsToInsert = await Promise.all(parsed.map(async tx => ({
      user_id: user.id,
      upload_id: upload.id,
      bank_account_id: accountId,
      date: tx.date,
      description: tx.description,
      amount: tx.amount,
      type: tx.type,
      currency: tx.currency || accountCurrency,
      source: "upload",
      status: "pending_review",
      fingerprint: await fingerprint(tx, accountId, user.id),
      raw_row: tx.raw_row,
    })));

    const { error: txError } = await supabase
      .from("transactions")
      .upsert(rowsToInsert, { onConflict: "user_id,fingerprint", ignoreDuplicates: true });

    if (txError) {
      await supabase.from("uploads").update({ status: "failed", error_details: txError.message }).eq("id", upload.id);
      return NextResponse.json({ error: "Failed to save transactions" }, { status: 500 });
    }

    // --- Run analysis inline (categorize + summarize) ---
    try {
      const engine = new AnalysisEngine(supabase);
      const result = await engine.runAnalysis(upload.id, user.id);
      await supabase.from("uploads").update({ status: "completed" }).eq("id", upload.id);
      return NextResponse.json({ success: true, uploadId: upload.id, count: result.count });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabase.from("uploads").update({ status: "failed", error_details: `Analysis failed: ${msg}` }).eq("id", upload.id);
      return NextResponse.json({ error: "Analysis failed", uploadId: upload.id }, { status: 500 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
