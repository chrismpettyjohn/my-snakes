import {useHome} from '../lib/home';
import {logout} from '../lib/client';
import {useDevices} from '../components/setting/useDevices';
import {GoveeSection} from '../components/setting/GoveeSection';
import {BridgeSection} from '../components/setting/BridgeSection';
import {PeopleSection} from '../components/setting/PeopleSection';
import {AccountSection} from '../components/setting/AccountSection';
import {HerpstatSection} from '../components/setting/HerpstatSection';
import {CollectionsSection} from '../components/setting/CollectionsSection';
import {AccordionGroup, Cell, ListSection, PageHead} from '@ex-operato/design-kit';

export default function Settings() {
  const {homeId, current, isOwner} = useHome();
  const devices = useDevices(homeId);
  return (
    <>
      <PageHead title="Settings" sub={current?.name} />

      <AccordionGroup>
        <AccountSection />
        <HerpstatSection devices={devices} />
        {isOwner && <BridgeSection onChange={() => void devices.refetch()} />}
        <GoveeSection devices={devices} />
        <PeopleSection />
        <CollectionsSection />
      </AccordionGroup>

      <ListSection>
        <Cell danger style={{justifyContent: 'center'}} onClick={logout}>
          Sign Out
        </Cell>
      </ListSection>
    </>
  );
}
