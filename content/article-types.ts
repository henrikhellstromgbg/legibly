export type ArticleLocale='sv'|'en'
export type ArticleCategory='writing'|'colour'|'accessibility'
export type Source={id:string;title:string;url:string}
export type ArticleBlock={type:'paragraph';text:string;sources?:string[]}|{type:'heading';id:string;text:string}|{type:'code';code:string;caption?:string}|{type:'list';items:string[];ordered?:boolean}|{type:'table';headers:string[];rows:string[][];caption?:string}|{type:'example';id:string}|{type:'note';text:string;sources?:string[]}
export type Article={id:string;locale:ArticleLocale;slug:string;title:string;description:string;category:ArticleCategory;state:'draft'|'published';publishedAt:string|null;updatedAt:string|null;sourceCheckedAt:string|null;author?:{name:string;url?:string};reviewer?:{name:string;description:string};translationId:string;relatedTools:string[];relatedArticles:string[];sources:Source[];blocks:ArticleBlock[];verification:'pending'|'verified'}
