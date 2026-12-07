import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getConnector, listConnectors } from "@/lib/bank-connectors/registry";

export const runtime = "nodejs";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(req: NextRequest) {
  try {
    const supabase = admin();

    // Auth: same Bearer-token pattern as /api/billing/checkout and /api/upload-statement
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const providerName = String(body?.provider ?? "").toLowerCase();

    if (!providerName) {
      return NextResponse.json(
        {
          error: "Provider required",
          available: listConnectors().map(c => c.provider),
        },
        { status: 400 }
      );
    }

    const connector = getConnector(providerName);
    if (!connector) {
      return NextResponse.json(
        { error: `Unknown provider "${providerName}"`, code: "UNKNOWN_PROVIDER" },
        { status: 400 }
      );
    }

    if (!connector.supportedCountries.includes("NG")) {
      return NextResponse.json(
        { error: `${connector.name} does not support your country` },
        { status: 400 }
      );
    }

    if (!connector.configured()) {
      // Graceful degradation: feature scaffolded but provider keys not set.
      return NextResponse.json(
        {
          error: `${connector.name} integration is not configured yet`,
          code: "BANK_API_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    // TODO: persist a pending connection row (bank_connections table) keyed by
    // reference once the feature is unpaused, then redirect the user.
    const reference = `tw_${user.id}_${Date.now()}`;
    const connectUrl = connector.connectUrl(reference);

    return NextResponse.json({ connectUrl, reference, provider: connector.provider });
  } catch (err) {
    console.error("[bank-connect/initiate]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
