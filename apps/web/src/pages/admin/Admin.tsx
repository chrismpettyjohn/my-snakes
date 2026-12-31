import JobPage from './Job';
import JobsPage from './Jobs';
import UserPage from './User';
import UsersPage from './Users';
import SnakesPage from './Snakes';
import DevicesPage from './Devices';
import CollectionsPage from './Collections';
import {UserMenu} from '../../lib/UserMenu';
import {CrashGuard} from '../../lib/CrashGuard';
import {Redirect, Route, Switch, useLocation} from 'wouter';
import {ensureMe, useAuth, useIsAdmin, useRealtime} from '../../lib/client';
import {Brand, Container, cx, Navbar, Scroller} from '@ex-operato/design-kit';

const SECTIONS = [
  {path: '/admin/users', label: 'Users'},
  {path: '/admin/collections', label: 'Collections'},
  {path: '/admin/snakes', label: 'Snakes'},
  {path: '/admin/devices', label: 'Devices'},
  {path: '/admin/jobs', label: 'Jobs'},
];

export default function Admin() {
  const [path] = useLocation();
  const {token, me} = useAuth();
  const isAdmin = useIsAdmin();
  useRealtime('homes', () => void ensureMe());
  if (!token) return <Redirect to="/login" replace />;
  if (!me) return null;
  if (!isAdmin) return <Redirect to="/dashboard" replace />;
  return (
    <>
      <Navbar tone="tinted" brand={<Brand href="/dashboard" mark={<img src="/logo.png" alt="" />} name="MySnakes" />}>
        <UserMenu />
      </Navbar>
      <Container>
        <nav aria-label="Admin">
          <Scroller className="admin-nav">
            {SECTIONS.map(s => {
              const on = path === s.path || path.startsWith(`${s.path}/`);
              return (
                <a key={s.path} href={s.path} className={cx(on && 'on')} aria-current={on ? 'page' : undefined}>
                  {s.label}
                </a>
              );
            })}
          </Scroller>
        </nav>
        <CrashGuard key={path}>
          <Switch>
            <Route path="/admin/users" component={UsersPage} />
            <Route path="/admin/users/:id">{({id}) => <UserPage key={id} id={id} />}</Route>
            <Route path="/admin/collections" component={CollectionsPage} />
            <Route path="/admin/snakes" component={SnakesPage} />
            <Route path="/admin/devices" component={DevicesPage} />
            <Route path="/admin/jobs" component={JobsPage} />
            <Route path="/admin/jobs/:key">{({key}) => <JobPage key={key} jobKey={key} />}</Route>
            <Route>
              <Redirect to="/admin/users" replace />
            </Route>
          </Switch>
        </CrashGuard>
      </Container>
    </>
  );
}
