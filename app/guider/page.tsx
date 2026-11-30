import { articleIndexMetadata, renderArticleIndex, type ArticleSearchParams } from '@/components/ArticleIndex'
export const generateMetadata = articleIndexMetadata
export default async function Page({ searchParams }: { searchParams: Promise<ArticleSearchParams> }) { return renderArticleIndex('guider', searchParams) }
