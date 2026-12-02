import Login from './pages/Login';
import {homeId} from './lib/home';
import {me, token} from './lib/api';
import Snakes from './pages/Snakes';
import './styles.css';
import {render} from 'solid-js/web';
import Settings from './pages/Settings';
import {UserMenu} from './lib/UserMenu';
import {watchVersion} from './lib/version';
import {reconnectDiscord} from './lib/signin';
import {watchUnread} from './lib/notifications';
import AuthCallback from './pages/AuthCallback';
import Notifications from './pages/Notifications';
import {createEffect, Show, type JSX} from 'solid-js';
import {Router, Route, A, Navigate, type RouteSectionProps} from '@solidjs/router';

function Layout(props: RouteSectionProps) {
  createEffect(() => {
    if (me()?.discordAppInstalled === false) reconnectDiscord();
  });
  return (
    <Show when={token()} fallback={<Navigate href="/login" />}>
      <header class="navbar">
        <div class="navbar-inner">
          <A href="/" class="brand">
            <span class="brand-badge">
              <img class="brand-mark" src="/logo.png" alt="" />
            </span>
            MySnakes
          </A>
          <UserMenu />
        </div>
      </header>
      <main>
        <Show when={homeId()} keyed>
          {_id => props.children as JSX.Element}
        </Show>
      </main>
    </Show>
  );
}

watchVersion();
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
