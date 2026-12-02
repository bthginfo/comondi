import { notFound } from 'next/navigation';
import { getDraftConfig } from '@/lib/db';
import { presentationStudioEnabledIn } from '@/lib/presentations/enabled';
import { guestActor } from '@/lib/presentations/guest';
import { getPresentation } from '@/lib/presentations/store';
import { SharedPresentation } from '@/components/presentations/shared-presentation';

/** A presentation opened through a share link (the cookie of /praesentation/zugang): view and present, or edit along. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const config = await getDraftConfig();
  if (!presentationStudioEnabledIn(config)) notFound();
  const { id } = await params;
  const actor = await guestActor(id);
  if (!actor) notFound();
  const { access: _access, ...presentation } = await getPresentation(id, actor).catch(() => notFound());
  return <SharedPresentation presentation={{ ...presentation, access: { restricted: true, members: {} } }} me={actor.person} brand={config.name || 'Website'} />;
}
