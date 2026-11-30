const german=(message,values)=>message.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]??""));
const clean=value=>String(value??"").trim().replace(/\s+/g," ");

/** Lengths that usually appear in full in search results. The visual review warns outside them. */
export const SEARCH_SNIPPET_LIMITS=Object.freeze({title:Object.freeze({min:15,max:65}),description:Object.freeze({min:70,max:165})});

/**
 * @typedef {{slug?:string,seo?:{title?:string,description?:string,noindex?:boolean}}} SnippetPage
 * @typedef {{field:"title"|"description",kind:"missing"|"short"|"long"|"duplicate",length?:number,other?:string}} SnippetIssue
 */
/**
 * Notes on one page's own search-result title and description: missing, too short or too long, or the same
 * text on another indexable page. Pages excluded with noindex get no notes.
 * @param {SnippetPage} page
 * @param {readonly SnippetPage[]} [others]
 * @returns {{noindex:boolean,issues:SnippetIssue[]}}
 */
export function searchSnippetCheck(page,others=[]) {
 if(page?.seo?.noindex)return {noindex:true,issues:[]};
 /** @type {SnippetIssue[]} */
 const issues=[];
 for(const field of ["title","description"]){
  const text=clean(page?.seo?.[field]),{min,max}=SEARCH_SNIPPET_LIMITS[field];
  if(!text){issues.push({field,kind:"missing"});continue;}
  if(text.length<min)issues.push({field,kind:"short",length:text.length});
  else if(text.length>max)issues.push({field,kind:"long",length:text.length});
  const key=text.toLocaleLowerCase();
  const other=others.find(candidate=>candidate!==page&&!candidate?.seo?.noindex&&clean(candidate?.seo?.[field]).toLocaleLowerCase()===key);
  if(other)issues.push({field,kind:"duplicate",other:"/"+String(other.slug??"").replace(/^\/+|\/+$/g,"")});
 }
 const rank={missing:0,long:1,short:1,duplicate:2};
 issues.sort((a,b)=>rank[a.kind]-rank[b.kind]);
 return {noindex:false,issues};
}

/** Editorial hints for published content. This does not make a claim about indexation. */
export function searchReadinessIssues(content,t=german) {
 if(!content)return [];
 const posts=content.config?.blog?.enabled?(content.posts??[]).filter(post=>post.status==="published"):[];
 const titleOwners=new Map(),descriptionOwners=new Map(),issues=[];
 for(const page of [...(content.pages??[]),...posts]){
  if(page.seo?.noindex)continue;
  const routePart=value=>String(value??"").replace(/^\/+|\/+$/g,"");
  const path=posts.includes(page)?"/"+[content.config.blog.slug,page.slug].map(routePart).filter(Boolean).join("/"):"/"+routePart(page.slug);
  const title=clean(page.seo?.title),description=clean(page.seo?.description);
  const values={page:clean(page.title)||path,path};
  if(!title)issues.push(t("„{page}“ ({path}): Einen eigenen Suchergebnis-Titel ergänzen.",values));
  if(!description)issues.push(t("„{page}“ ({path}): Eine eigene Meta-Beschreibung ergänzen.",values));
  for(const [text,seen,message] of [
   [title,titleOwners,"„{page}“ ({path}): Der Suchergebnis-Titel wird auch für {other} verwendet."],
   [description,descriptionOwners,"„{page}“ ({path}): Die Meta-Beschreibung wird auch für {other} verwendet."],
  ]){
   if(!text)continue;
   const key=text.toLocaleLowerCase(),owner=seen.get(key);
   if(owner)issues.push(t(message,{...values,other:owner}));
   else seen.set(key,path);
  }
 }
 return issues;
}
