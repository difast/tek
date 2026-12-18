import type { Metadata } from 'next';
import { site } from './config';
import { photos, type Photo } from './content';

export function seo(title:string,description:string,path:string,photo:Photo='hero',index=true):Metadata {
  const shareTitle=`${title} | Фортрейс`;
  const image=`/media/${photos[photo][0]}.webp`;
  return {
    title,description,
    alternates:site.url?{canonical:path}:undefined,
    robots:{index:site.indexable && index,follow:site.indexable && index},
    openGraph:{type:'website',title:shareTitle,description,locale:'ru_RU',siteName:'Фортрейс',url:site.url?path:undefined,images:site.url?[{url:image,alt:photos[photo][1]}]:undefined},
    twitter:{card:'summary_large_image',title:shareTitle,description,images:site.url?[image]:undefined},
  };
}
