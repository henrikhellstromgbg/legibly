import { metadataForArticle, renderArticlePage, type ArticleRouteProps } from '@/components/ArticlePage'
export async function generateMetadata(props: ArticleRouteProps) { return metadataForArticle(props, 'guides') }
export default async function Page(props: ArticleRouteProps) { return renderArticlePage(props, 'guides') }
