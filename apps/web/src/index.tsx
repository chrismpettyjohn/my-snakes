import '@ex-operato/design-kit/styles.css';
import './styles.css';
import Login from './pages/Login';
import {homeId} from './lib/home';
import {me, token} from './lib/api';
import Snakes from './pages/Snakes';
import {render} from 'solid-js/web';
import Settings from './pages/Settings';
import {UserMenu} from './lib/UserMenu';
import {watchVersion} from './lib/version';
import {startRealtime} from './lib/realtime';
import {reconnectDiscord} from './lib/signin';
import {watchUnread} from './lib/notifications';
import AuthCallback from './pages/AuthCallback';
import Notifications from './pages/Notifications';
import {createEffect, Show, type JSX} from 'solid-js';
import {Brand, Container, Navbar} from '@ex-operato/design-kit';
import {Router, Route, Navigate, type RouteSectionProps} from '@solidjs/router';

function Layout(props: RouteSectionProps) {
  createEffect(() => {
    if (me()?.discordAppInstalled === false) reconnectDiscord();
  });
  return (
    <Show when={token()} fallback={<Navigate href="/login" />}>
      <Navbar tone="tinted" brand={<Brand href="/" mark={<img src="/logo.png" alt="" />} name="MySnakes" />}>
        <UserMenu />
      </Navbar>
      <Container>
        <Show when={homeId()} keyed>
          {_id => props.children as JSX.Element}
        </Show>
      </Container>
    </Show>
  );
}

watchVersion();
startRealtime();
watchUnread();

render(
  () => (
    <Router>
      <Route path="/login" component={Login} />
      <Route path="/auth/callback" component={AuthCallback} />
      <Route path="/" component={Layout}>
        <Route path="/" component={Snakes} />
        <Route path="/setup" component={() => <Navigate href="/settings" />} />
        <Route path="/settings" component={Settings} />
        <Route path="/notifications" component={Notifications} />
        <Route path="*" component={() => <Navigate href="/" />} />
      </Route>
    </Router>
  ),
  document.getElementById('root')!,
);
