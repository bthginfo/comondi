/** Host of the website's own public Blob store, read from its token; undefined without one. */
export function publicBlobHost(token = process.env.BLOB_READ_WRITE_TOKEN): string | undefined {
  const store = /^vercel_blob_rw_([a-z\d]+)_/i.exec(token || "")?.[1]?.toLowerCase();
  return store ? `${store}.public.blob.vercel-storage.com` : undefined;
}
