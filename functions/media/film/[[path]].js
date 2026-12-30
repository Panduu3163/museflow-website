// Cloudflare Pages answers every request for a video with the whole file, so the browser
// cannot skip through it, and Safari may refuse to play it. This adds byte ranges.
export async function onRequestGet({ request, next }) {
  const response = await next();
  if (response.status !== 200 || !new URL(request.url).pathname.endsWith('.mp4')) return response;

  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const wanted = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  if (!wanted || (!wanted[1] && !wanted[2])) return new Response(response.body, { status: 200, headers });

  // the files are under Pages' 25 MiB limit, so holding one in memory is fine
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const first = wanted[1] ? Number(wanted[1]) : Math.max(0, size - Number(wanted[2]));
  const last = wanted[1] && wanted[2] ? Math.min(Number(wanted[2]), size - 1) : size - 1;
  if (first > last) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });

  headers.set('Content-Range', `bytes ${first}-${last}/${size}`);
  headers.set('Content-Length', String(last - first + 1));
  return new Response(body.slice(first, last + 1), { status: 206, headers });
}
