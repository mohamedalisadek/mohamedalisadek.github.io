import { getCollection } from 'astro:content';
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

// GitHub Pages serves these static thumbnails. Full-size figures stay in the case studies.
export const getStaticPaths = (async () => {
  const projects = await getCollection('projects');
  return projects.flatMap(({ id, data }) => {
    const image = data.coverImage;
    if (!image?.startsWith('/images/snapshots/') || !image.endsWith('.webp')) return [];
    return [256, 512].map(width => ({
      params: { size: `${id}-${width}` },
      props: { image, width },
    }));
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const bytes = await sharp(`public${props.image}`)
    .resize({ width: props.width, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp' } });
};
