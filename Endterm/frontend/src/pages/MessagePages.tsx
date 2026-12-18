import { Link } from 'react-router'
import { buttonClass } from '../components/Button'
import { usePageTitle } from '../hooks/usePageTitle'

function MessagePage({ code, title, children }: { code: string; title: string; children: string }) {
  usePageTitle(title)
  return (
    <div className="page py-20">
      <p className="text-sm font-medium text-brand-600">{code}</p>
      <h1 className="mt-1 text-2xl">{title}</h1>
      <p className="mt-2 max-w-md text-muted">{children}</p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className={buttonClass()}>
          Go to the homepage
        </Link>
        <Link to="/lockers" className={buttonClass('secondary')}>
          Browse lockers
        </Link>
      </div>
    </div>
  )
}

export const NotFoundPage = () => (
  <MessagePage code="Error 404" title="Page not found">
    This address does not exist, or the record has been deleted.
  </MessagePage>
)

export const ForbiddenPage = () => (
  <MessagePage code="Error 403" title="Access denied">
    Your account does not have permission to open this page.
  </MessagePage>
)
