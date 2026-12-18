import type { MetadataRoute } from 'next';
import { site } from '@/lib/config';
import { industries, publishedServices } from '@/lib/content';
import { articles, sections } from '@/lib/sections';

export default function sitemap():MetadataRoute.Sitemap {
  if(!site.url || !site.indexable) return [];
  const paths=['/','/uslugi','/otrasli',
    ...Object.entries(sections).filter(([,item])=>item.index!==false).map(([key])=>`/${key}`),
    ...publishedServices().map(item=>`/uslugi/${item.slug}`),
    ...industries.map(item=>`/otrasli/${item.slug}`),
    ...articles.map(item=>`/press-center/${item.slug}`)];
  return paths.map(path=>({url:new URL(path,site.url).toString()}));
}
