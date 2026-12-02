import 'server-only';
import type {AdminSession} from '@/lib/auth';
import {getDraftConfig,getSettings} from '@/lib/db';
import {offeredMcpScopes,type McpScope} from '@/lib/agents/model';
import {authorizationQuery,MCP_OAUTH_PATHS,type AgentConsentView,type AuthorizationParams} from '@/lib/agents/oauth';
import {presentationStudioEnabledIn} from '@/lib/presentations/enabled';
import {agentAccess,agentOAuth} from './access-store';
import {loopbackRedirect} from './client-metadata';
import {consentProof} from './oauth';

export type AgentConsentPage=
 |{kind:'not-found'}
 |{kind:'bounce';url:string}
 |{kind:'login';url:string}
 |{kind:'redirect';url:string}
 |{kind:'error';message:string;detail?:string}
 |{kind:'consent';view:AgentConsentView};

/**
 * The authorization endpoint (consent page). Order: agent access on and canonical host, then the CMS session, then the
 * client (a Client ID Metadata Document is fetched only for a signed-in user), then the consent.
 * The session cookie is SameSite=Strict, so the browser leaves it out when claude.ai opens this page; a single
 * same-origin hop (meta refresh) brings it along without a second sign-in. Only without a session does the login follow.
 */
export async function agentConsentPage(params:AuthorizationParams&{repeated?:string[]},request:{session:AdminSession|null;host:string|null;fetchSite:string|null;hop?:boolean}):Promise<AgentConsentPage>{
 const [control,settings]=await Promise.all([agentAccess.control(),getSettings()]),origin=new URL(settings.siteUrl).origin;
 if(!control.enabled||request.host&&request.host.toLowerCase()!==new URL(origin).host.toLowerCase())return{kind:'not-found'};
 const {repeated:_repeated,...known}=params;void _repeated;
 const here=MCP_OAUTH_PATHS.authorize+'?'+authorizationQuery(known);
 if(!request.session){
  // One hop at most (ws_hop marks it), so a browser without the expected Sec-Fetch-Site cannot loop.
  if(!request.hop&&request.fetchSite&&request.fetchSite!=='same-origin')return{kind:'bounce',url:here+'&ws_hop=1'};
  return{kind:'login',url:'/admin/login?next='+encodeURIComponent(here)};
 }
 const check=await agentOAuth.validateAuthorization(params,origin);
 if(!check.ok)return check.redirect!==null?{kind:'redirect',url:check.redirect}:{kind:'error',message:check.message,detail:check.detail};
 const config=await getDraftConfig(),offered=offeredMcpScopes(presentationStudioEnabledIn(config));
 const requested:McpScope[]=check.request.scopes.length?check.request.scopes:['cms:read','cms:draft'];
 if(requested.includes('presentations:write'))requested.push('presentations:read');
 const redirect=new URL(check.request.redirectUri),client=check.client;
 return{kind:'consent',view:{
  params:known,proof:consentProof(request.session.id,known),siteName:config.name||'Website',
  client:{name:client.name,metadataHost:client.metadataHost,kind:client.kind},
  redirect:{uri:check.request.redirectUri,host:redirect.host,loopback:loopbackRedirect(check.request.redirectUri)},
  scopes:offered.map(scope=>({scope,checked:scope==='cms:read'||requested.includes(scope),locked:scope==='cms:read'})),
  lifetime:'30',label:(client.name+' ('+(client.metadataHost??redirect.host)+')').slice(0,80),
  canApprove:request.session.role==='owner',
 }};
}
