import { notFound } from "next/navigation";

import { CenterFormStart } from "@/components/center-form-start";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export default async function CenterFormPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[a-zA-Z0-9]{24,128}$/.test(token)) notFound();

  const supabase = createSupabaseServiceClient();
  const { data: center, error } = await supabase
    .from("centers")
    .select("name, phone, public_form_token")
    .eq("public_form_token", token)
    .eq("public_form_status", "active")
    .eq("account_status", "active")
    .maybeSingle();

  if (error || !center) notFound();

  return (
    <CenterFormStart
      center={{
        name: center.name,
        phone: center.phone,
        publicFormToken: center.public_form_token,
      }}
    />
  );
}
