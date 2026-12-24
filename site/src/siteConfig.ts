declare const __PORTFOLIO_SITE_URL__: string;

export const portfolioSiteUrl = __PORTFOLIO_SITE_URL__;

export function projectPageUrl(projectId: string) {
  return new URL(`projects/${encodeURIComponent(projectId)}/`, portfolioSiteUrl).toString();
}
