// Next Imports
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Third-party Imports
import Negotiator from 'negotiator'
import { withAuth } from 'next-auth/middleware'
import { match as matchLocale } from '@formatjs/intl-localematcher'
import type { NextRequestWithAuth } from 'next-auth/middleware'

// Config Imports
import { i18n } from '@configs/i18n'

// Util Imports
import { getLocalizedUrl, isUrlMissingLocale } from '@/utils/i18n'
import { ensurePrefix, withoutSuffix } from '@/utils/string'

// Constants
// const HOME_PAGE_URL = '/dashboards/crm'
const HOME_PAGE_URL = '/dashboard'

const getLocale = (request: NextRequest): string | undefined => {
  // Try to get locale from URL
  const urlLocale = i18n.locales.find(locale => request.nextUrl.pathname.startsWith(`/${locale}`))


  if (urlLocale) return urlLocale

  // Negotiator expects plain object so we need to transform headers
  const negotiatorHeaders: Record<string, string> = {}

  request.headers.forEach((value, key) => (negotiatorHeaders[key] = value))

  // @ts-ignore locales are readonly
  const locales: string[] = i18n.locales

  // Use negotiator and intl-localematcher to get best locale
  const languages = new Negotiator({ headers: negotiatorHeaders }).languages(locales)

  const locale = matchLocale(languages, locales, i18n.defaultLocale)

  return locale
}

const localizedRedirect = (url: string, locale: string | undefined, request: NextRequestWithAuth) => {
  let _url = url

  const isLocaleMissing = isUrlMissingLocale(_url)

  if (isLocaleMissing) {
    // e.g. incoming request is /products
    // The new URL is now /en/products
    _url = getLocalizedUrl(_url, locale ?? i18n.defaultLocale)
  }

  let _basePath = process.env.BASEPATH ?? ''

  _basePath = _basePath.replace('demo-1', request.headers.get('X-server-header') ?? 'demo-1')

  _url = ensurePrefix(_url, `${_basePath ?? ''}`)

  const redirectUrl = new URL(_url, request.url).toString()

  return NextResponse.redirect(redirectUrl)
}

// Function to check if user exists in the database
const checkUserExists = async (userId: string, isSSC?: boolean, isStudent?: boolean): Promise<boolean> => {

  try {
    const response = await fetch(`${process.env.API_URL}/check-user/${userId}`, {
      method: "POST",
      body: JSON.stringify({isSSC, isStudent})
    });

    const data = await response.json();

    return data.exists;

  } catch (error) {

    console.error("Error checking user existence:", error);

    return false;

  }
};


const handleUserLogout = (response: NextResponse) => {

  // Clear cookies manually (both HTTP and HTTPS variants)
  const cookies = [
    'next-auth.session-token',
    'next-auth.csrf-token',
    '__Secure-next-auth.session-token',
    '__Host-next-auth.csrf-token',
  ];

  cookies.forEach(cookie => {
    response.cookies.set(cookie, '', { maxAge: -1, path: '/' });
  });

  return response;
};

export default withAuth(
  async function middleware(request: NextRequestWithAuth) {

    // Get locale from request headers
    const locale = getLocale(request)

    const pathname = request.nextUrl.pathname

    // If the user is logged in, `token` will be an object containing the user's details
    const token = request.nextauth.token

    // Check if the user is logged in
    const isUserLoggedIn = !!token

    const user_type = token?.user_type


    // Guest routes (Routes that can be accessed by guest users who are not logged in)
    const guestRoutes = ['login', 'register', 'forgot-password']

    // Shared routes (Routes that can be accessed by both guest and logged in users)
    const sharedRoutes = ['shared-route', 'privacy-policy', 'terms']


    const splittedPathname=pathname.split("/")

    const dynamicID = splittedPathname[3];
    const agencyId = dynamicID

    // Super admin routes
    const superAdminPaths = ['/super-admin', '/agency/list', `/agency/${agencyId}`, '/agency/create'];

    // Training Partner routes
    const trainingPartnerPaths = ['/training-partner', '/tc'];

    // Assessor routes
    const assessorPaths = ['/assessor', '/assessor/*'];

    // Training Center routes
    const trainingCenterPaths = ['/training-center'];

    // Student routes
    const studentPaths = ['/student-dashboard', '/capture', '/exams', '/examination', '/feedback'];

    // SSC routes
    const sscPaths = ['/ssc-dashboard'];

    // monitoring team routes
    const monitoringTeamPaths = ['/monitoring-team/*'];

    // accounts routes
    const accountsPaths = ['/accounts/*'];

    // Private routes (All routes except guest and shared routes that can only be accessed by logged in users)
    const privateRoute = ![...guestRoutes, ...sharedRoutes].some(route => pathname.endsWith(route))
    const sharedRoute = sharedRoutes.some(route => pathname.endsWith(route))

    if (pathname.startsWith('/cibil-report')) {
      return NextResponse.next()
    }

    if (pathname.startsWith('/front-pages/')) {
      return NextResponse.next()
    }

    if (sharedRoute) {
      return isUrlMissingLocale(pathname) ? localizedRedirect(pathname, locale, request) : NextResponse.next()
    }

    // If the user is not logged in and is trying to access a private route, redirect to the login page
    if (!isUserLoggedIn && privateRoute) {
      let redirectUrl = '/login'

      if (!(pathname === '/' || pathname === `/${locale}`)) {
        const searchParamsStr = new URLSearchParams({ redirectTo: withoutSuffix(pathname, '/') }).toString()

        redirectUrl += `?${searchParamsStr}`
      }

      return localizedRedirect(redirectUrl, locale, request)
    }

    if(isUserLoggedIn) {
      const userId = token.id?.toString();
      const isSSC = token.is_ssc;
      const isStudent = token.is_student;

      // console.log("login in user details from token in middleware.ts:", token);

      const userExist = await checkUserExists(userId || '0', isSSC, isStudent);

      if(!userExist){

        const redirectUrl = '/login'

        const response = handleUserLogout(localizedRedirect(redirectUrl, locale, request))

        return response;
      }
    }

    // if(isUserLoggedIn && user_type === 'A') {
    //   // console.log(user_type);
    //   return localizedRedirect(HOME_PAGE_URL+"/none", locale, request)
    // }

    // If the user is logged in and is trying to access a guest route, redirect to the root page
    const isRequestedRouteIsGuestRoute = guestRoutes.some(route => pathname.endsWith(route))

    if (isUserLoggedIn && isRequestedRouteIsGuestRoute) {

      return localizedRedirect(HOME_PAGE_URL, locale, request)
    }

    // If the user is logged in and is trying to access root page, redirect to the home page
    if (pathname === '/' || pathname === `/${locale}`) {

      return localizedRedirect(HOME_PAGE_URL, locale, request)
    }

    const isStudent = token?.is_student;

    if(isStudent && !studentPaths.some(path => pathname.includes(`${locale}${path}`))){
      // const studentImage = localStorage.getItem("studentImage");
      // if(studentImage){
        // console.log("middleware session:",session);

        return localizedRedirect('/student-dashboard', locale, request);

        // }else{
      //   return localizedRedirect('/capture', locale, request);
      // }
    }

    if(!isStudent && studentPaths.some(path => pathname.includes(`${locale}${path}/`))){
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    const isSSC = token?.is_ssc;

    if(isSSC && !sscPaths.some(path => pathname.includes(`${locale}${path}`))){
      // const studentImage = localStorage.getItem("studentImage");
      // if(studentImage){
        // console.log("middleware session:",session);

        return localizedRedirect('/ssc-dashboard', locale, request);

        // }else{
      //   return localizedRedirect('/capture', locale, request);
      // }
    }

    if(!isSSC && sscPaths.some(path => pathname.includes(`${locale}${path}`))){
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    if (user_type === 'SA' && !superAdminPaths.some(path => pathname.includes(`${locale}${path}`)) ) {

      return localizedRedirect('/super-admin', locale, request);
    }

    if(user_type === 'U' && Number(token?.role_id) === 1 && !assessorPaths.some(path => pathname.includes(`${locale}${path}`)) ) {
      return localizedRedirect('/assessor', locale, request);
    }

    if(user_type === 'U' && Number(token?.role_id) === 2 && !trainingPartnerPaths.some(path => pathname.includes(`${locale}${path}`)) ) {
      return localizedRedirect('/training-partner', locale, request);
    }

    if(user_type === 'TC' && !trainingCenterPaths.some(path => pathname.includes(`${locale}${path}`)) ) {
      return localizedRedirect('/training-center', locale, request);
    }

    if(user_type !== 'TC' && trainingCenterPaths.some(path => pathname.includes(`${locale}${path}`)) ) {
      return localizedRedirect(HOME_PAGE_URL, locale, request);
    }

    // console.log('redirected to monitoring team 1', !monitoringTeamPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)), pathname );
    if(user_type === 'U' && Number(token?.role_id) === 3 && !monitoringTeamPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)) ) {
      // console.log('redirected to monitoring team 2', !monitoringTeamPaths.some(path => !pathname.startsWith(path.replace('*', ''))), pathname );
      return localizedRedirect('/monitoring-team/dashboard', locale, request);
    }

    // console.log('redirected to monitoring team 1', !monitoringTeamPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)), pathname );
    if(user_type === 'U' && Number(token?.role_id) === 4 && !accountsPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)) ) {
      // console.log('redirected to monitoring team 2', !monitoringTeamPaths.some(path => !pathname.startsWith(path.replace('*', ''))), pathname );
      return localizedRedirect('/accounts/dashboard', locale, request);
    }

    if(user_type !== 'U' && Number(token?.role_id) !== 1 && assessorPaths.some(path => pathname.includes(`${locale}${path}`))) {
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    if(user_type !== 'U' && Number(token?.role_id) !== 2 && trainingPartnerPaths.some(path => pathname.includes(`${locale}${path}`))) {
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    if(user_type !== 'U' && Number(token?.role_id) !== 3 && monitoringTeamPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)) ) {
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    if(user_type !== 'U' && Number(token?.role_id) !== 4 && accountsPaths.some(path => new RegExp(`^/${locale}${path.replace('*', '.*')}$`).test(pathname)) ) {
      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    if(user_type !== 'SA' && superAdminPaths.some(path => pathname.includes(`${locale}${path}`)) ){
      console.log('redirected')

      return localizedRedirect(HOME_PAGE_URL,locale,request)
    }

    // if(user_type !== 'AG' && privateRoute){
    //   return localizedRedirect('/shared-route', locale, request);
    // }

    // If pathname already contains a locale, return next() else redirect with localized URL
    return isUrlMissingLocale(pathname) ? localizedRedirect(pathname, locale, request) : NextResponse.next()
  },
  {
    callbacks: {
      authorized: () => {

        // This is a work-around for handling redirect on auth pages.
        // We return true here so that the middleware function above
        // is always called.

        return true
      }
    }
  }
)

// Matcher Config
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - all items inside the public folder
     *    - images (public images)
     *    - next.svg (Next.js logo)
     *    - vercel.svg (Vercel logo)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.+?/hook-examples|.+?/menu-examples|images|storage|uploads|sample_students_excel_updated.xlsx|next.svg|vercel.svg).*)'
  ]
}
