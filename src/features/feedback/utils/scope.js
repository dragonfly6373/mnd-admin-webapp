// Where a survey lives: in one store (`storeId`) or on the platform. Every survey API function and hook takes the same
// first argument, so the platform is one more value of it. Platform routes are under `/system/feedback/surveys`.

/** The scope value of platform surveys (never a store ID). */
export const PLATFORM_SCOPE = '@platform';

export const isPlatformScope = (scope) => scope === PLATFORM_SCOPE;

/** The client route of the survey list in a scope. */
export const surveysPath = (scope) => (isPlatformScope(scope) ? '/system/feedback/surveys' : '/feedback/surveys');

/** The client route of one survey (or one of its sub-pages) in a scope. */
export const surveyPath = (scope, surveyId, sub = '') => `${surveysPath(scope)}/${encodeURIComponent(surveyId)}${sub ? `/${sub}` : ''}`;

/** Whether a route belongs to the platform survey screens. */
export const isPlatformPath = (pathname) => pathname.startsWith('/system/');
