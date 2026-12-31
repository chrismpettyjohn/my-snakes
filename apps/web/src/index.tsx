import Login from './pages/Login';
import '@ex-operato/design-kit/styles.css';
import './styles.css';
import {Toasts} from './lib/toast';
import {acting} from './lib/acting';
import SnakePage from './pages/Snake';
import {trackHistory} from './lib/back';
import Activity from './pages/Activity';
import Settings from './pages/Settings';
import {UserMenu} from './lib/UserMenu';
import Register from './pages/Register';
import {SIGNUP_DISABLED} from './config';
import Dashboard from './pages/Dashboard';
import {LoadError} from './lib/LoadError';
import EditSnake from './pages/EditSnake';
import {CrashGuard} from './lib/CrashGuard';
import {createRoot} from 'react-dom/client';
import Notifications from './pages/Notifications';
import ResetPassword from './pages/ResetPassword';
import ForgotPassword from './pages/ForgotPassword';
import {Redirect, Route, Switch, useLocation} from 'wouter';
import {ActingBanner} from './components/admin/ActingBanner';
import {InstallReminder} from './components/auth/InstallReminder';
import {ensureMe, start, useAuth, useRealtime} from './lib/client';
import {NotificationGate} from './components/auth/NotificationGate';
import {Brand, Container, interceptLinks, Navbar} from '@ex-operato/design-kit';
import {refetchHomes, useHome, useHomesFailed, useHomesLoading} from './lib/home';
import {Fragment, lazy, StrictMode, Suspense, useEffect, type ReactNode} from 'react';

const Admin = lazy(() => import('./pages/admin/Admin'));
const Gate = acting ? Fragment : NotificationGate;

function Links() {
  const [, navigate] = useLocation();
  useEffect(() => interceptLinks(navigate), [navigate]);
  useEffect(() => {
    const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    const onMessage = (e: MessageEvent<{type?: string; url?: string} | null>) => {
      if (e.data?.type === 'navigate' && e.data.url) navigate(e.data.url);
    };
    sw?.addEventListener('message', onMessage);
    return () => sw?.removeEventListener('message', onMessage);
  }, [navigate]);
  return null;
}

function Layout(props: {children: ReactNode}) {
  const [path] = useLocation();
  const token = useAuth(s => s.token);
  const {homeId} = useHome();
  const failed = useHomesFailed();
  const loading = useHomesLoading();
  const reload = () => Promise.all([refetchHomes(), ensureMe()]);
  useRealtime('homes', () => void reload());
  if (!token) return <Redirect to="/login" />;
  return (
    <Gate>
      <ActingBanner />
      <Navbar tone="tinted" brand={<Brand href="/dashboard" mark={<img src="/logo.png" alt="" />} name="MySnakes" />}>
        <UserMenu />
      </Navbar>
      <Container>
        {failed && <LoadError title="Couldn't load your collections" busy={loading} onRetry={reload} />}
        {homeId && (
          <CrashGuard key={path.startsWith('/dashboard') ? '/dashboard' : path}>
            <Fragment key={homeId}>{props.children}</Fragment>
          </CrashGuard>
        )}
      </Container>
    </Gate>
  );
}

const LoginRedirect = () => <Redirect to="/login" replace />;

start();
trackHistory();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Links />
    <Toasts />
    <CrashGuard>
      <Switch>
        <Route path="/reset-password" component={ResetPassword} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={SIGNUP_DISABLED ? LoginRedirect : Register} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/auth/callback">
          <Redirect to="/login" replace />
        </Route>
        <Route path="/admin/*?">
          <Suspense>
            <Admin />
          </Suspense>
        </Route>
        <Route>
          <Layout>
            <Switch>
              <Route path="/dashboard/:collection?/:view?">{p => <Dashboard collection={p.collection} view={p.view} />}</Route>
              <Route path="/activity" component={Activity} />
              <Route path="/snakes/:id">{({id}) => <SnakePage key={id} id={id} />}</Route>
              <Route path="/snakes/:id/edit">{({id}) => <EditSnake key={id} id={id} />}</Route>
              <Route path="/setup">
                <Redirect to="/settings" />
              </Route>
              <Route path="/settings" component={Settings} />
              <Route path="/notifications" component={Notifications} />
              <Route>
                <Redirect to="/dashboard" replace />
              </Route>
            </Switch>
          </Layout>
        </Route>
      </Switch>
      <InstallReminder />
    </CrashGuard>
  </StrictMode>,
);
