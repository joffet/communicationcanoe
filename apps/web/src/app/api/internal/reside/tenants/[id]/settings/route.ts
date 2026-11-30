import { asResideClientUid, createAdminService, createDomainService } from "@communication-canoe/database";
import { resideUpdateTenantSettingsInputSchema } from "@communication-canoe/shared/schemas";
import { verifyResideSecret } from "@/lib/reside/api-secret";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifyResideSecret(request)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const parsed = resideUpdateTenantSettingsInputSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const {
    tenantId,
    defaultResponseWindowMinutes,
    externalSendDelaySeconds,
    conversationStalenessMinutes,
    faqSnippets,
  } = parsed.data;
  if (tenantId !== id) {
    return Response.json({ error: "tenantId does not match the route" }, { status: 400 });
  }

  const admin = createAdminService();
  const tenant = await admin.getTenantByResideClientUid(asResideClientUid(id));
  if (!tenant) {
    return new Response("Unknown tenant", { status: 404 });
  }

  const settings = await createDomainService().updateTenantSettings(tenant.id, {
    ...(defaultResponseWindowMinutes !== undefined && {
      defaultResponseWindowMinutes: defaultResponseWindowMinutes,
    }),
    ...(externalSendDelaySeconds !== undefined && { externalSendDelaySeconds: externalSendDelaySeconds }),
    ...(conversationStalenessMinutes !== undefined && {
      conversationStalenessMinutes: conversationStalenessMinutes,
    }),
    ...(faqSnippets !== undefined && { faqSnippets: faqSnippets }),
  });

  const faqRaw = settings.faqSnippets;
  const responseFaqSnippets = Array.isArray(faqRaw)
    ? (faqRaw as Array<{ q?: string; a?: string }>).map((f) => ({ q: f.q ?? "", a: f.a ?? "" }))
    : [];

  return Response.json({
    settings: {
      defaultResponseWindowMinutes: settings.defaultResponseWindowMinutes,
      externalSendDelaySeconds: settings.externalSendDelaySeconds,
      conversationStalenessMinutes: settings.conversationStalenessMinutes,
      faqSnippets: responseFaqSnippets,
    },
  });
}
