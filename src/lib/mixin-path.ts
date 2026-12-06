export function mixinPath(path:string){
 if(process.env.NEXT_PUBLIC_SITE_MODE!=='mixin')return path;
 const clean=path.replace(/^\/mixin(?=\/|#|\?|$)/,'');
 return clean.startsWith('#')||clean.startsWith('?')?'/'+clean:clean||'/';
}
