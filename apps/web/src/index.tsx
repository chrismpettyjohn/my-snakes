import '@ex-operato/design-kit/styles.css';
import './styles.css';
import Login from './pages/Login';
import {useAuth} from './lib/api';
import {useHome} from './lib/home';
import Snakes from './pages/Snakes';
import Settings from './pages/Settings';
import {UserMenu} from './lib/UserMenu';
import {watchVersion} from './lib/version';
import {createRoot} from 'react-dom/client';
import {startRealtime} from './lib/realtime';
import {reconnectDiscord} from './lib/signin';
import {watchUnread} from './lib/notifications';
import AuthCallback from './pages/AuthCallback';
import Notifications from './pages/Notifications';
import {Redirect, Route, Switch, useLocation} from 'wouter';
import {Fragment, StrictMode, useEffect, type ReactNode} from 'react';
import {Brand, Container, interceptLinks, Navbar} from '@ex-operato/design-kit';

function Links() {
  const [, navigate] = useLocation();
  useEffect(() => interceptLinks(navigate), [navigate]);
  return null;
}

function Layout(props: {children: ReactNode}) {
  const token = useAuth(s => s.token);
  const discordAppInstalled = useAuth(s => s.me?.discordAppInstalled);
  const {homeId} = useHome();
  useEffect(() => {
    if (discordAppInstalled === false) reconnectDiscord();
  }, [discordAppInstalled]);
  if (!token) return <Redirect to="/login" />;
  return (
    <>
      <Navbar tone="tinted" brand={<Brand href="/" mark={<img src="/logo.png" alt="" />} name="MySnakes" />}>
        <UserMenu />
      </Navbar>
      <Container>{homeId && <Fragment key={homeId}>{props.children}</Fragment>}</Container>
    </>
  );
}

watchVersion();
startRealtime();
watchUnread();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Links />
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/auth/callback" component={AuthCallback} />
      <Route>
        <Layout>
          <Switch>
            <Route path="/" component={Snakes} />
            <Route path="/setup">
              <Redirect to="/settings" />
            </Route>
            <Route path="/settings" component={Settings} />
            <Route path="/notifications" component={Notifications} />
            <Route>
              <Redirect to="/" />
            </Route>
          </Switch>
        </Layout>
      </Route>
    </Switch>
  </StrictMode>,
);
