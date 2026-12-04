import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AnalysisEngine } from "@/lib/server/analysis-engine";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { uploadId } = await req.json();
    if (!uploadId) {
      return NextResponse.json({ error: "uploadId is required" }, { status: 400 });
    }

    const { data: upload } = await supabase
      .from("uploads")
      .select("id, user_id")
      .eq("id", uploadId)
      .single();

    if (!upload || upload.user_id !== user.id) {
      return NextResponse.json({ error: "Upload not found" }, { status: 404 });
    }

    const engine = new AnalysisEngine(supabase);
    const result = await engine.runAnalysis(uploadId, user.id);
    await supabase.from("uploads").update({ status: "completed" }).eq("id", uploadId);

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
