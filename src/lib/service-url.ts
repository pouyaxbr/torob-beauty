// Keep a deployment prefix such as /api/service when relaying to the online backend.
export function serviceUrl(path:string,base:string){return new URL(base.replace(/\/$/,"")+"/"+path.replace(/^\//,""));}
