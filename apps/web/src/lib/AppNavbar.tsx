import {UserMenu} from './UserMenu';
import {Brand, Navbar} from '@ex-operato/design-kit';

export const AppNavbar = () => (
  <Navbar tone="tinted" brand={<Brand href="/dashboard" mark={<img src="/logo.png" alt="" />} name="MySnakes" />}>
    <UserMenu />
  </Navbar>
);
