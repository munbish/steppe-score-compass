export function pageHead(title:string,description:string) {
 return {meta:[{title:`${title} | FOOD BIZ SCORE MONGOLIA`},{name:'description',content:description},{property:'og:title',content:`${title} | FOOD BIZ SCORE MONGOLIA`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};
}
